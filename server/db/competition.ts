import { and, asc, desc, eq, gte, inArray, isNull, lt, ne, notExists, or, sql, type SQLWrapper } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { cfopAccounts, cfopCompetitionMembers, cfopCompetitionMessages, cfopCompetitionModerationLogs, cfopCompetitionResults, cfopCompetitionRooms, cfopCompetitionRounds, cfopRankedTickets } from "../../drizzle/schema";
import type { TimerEventId } from "../../shared/timerEvents";
import { requireDb } from "./core";
import { lockRankedGuard } from "./rankedGuard";
import { competitionMemberSelect, competitionMessageSelect, competitionResultSelect, competitionRoomMembershipSelect, finishedCompetitionResultSelect } from "./selectors";
import { rematchRoomName } from "../../shared/roomRematch";

// Fenced ranked rooms are intentionally not playable through casual endpoints.
function casualRoom(roomId: SQLWrapper | number) {
  return sql`not exists (select 1 from ${cfopRankedTickets} where ${cfopRankedTickets.roomId} = ${roomId})`;
}
type CompetitionTx = Parameters<Parameters<Awaited<ReturnType<typeof requireDb>>["transaction"]>[0]>[0];

/** DB-only conflict for an already promoted active ranked player. Pending
 * queue/consent does not prevent ordinary casual membership; later rank
 * eligibility must re-check it. Call only after rank guard acquisition.
 * Public ranked is disabled; future router must map this conflict explicitly.
 */
export class ActiveRankedPlayerRoomError extends Error {
  constructor() { super("Active ranked player room"); this.name = "ActiveRankedPlayerRoomError"; }
}
async function assertNoActiveRankedPlayers(tx: CompetitionTx, accountIds: readonly number[]) {
  if (!accountIds.length) return;
  const ids = [...new Set(accountIds)];
  const [ticket] = await tx.select({ id: cfopRankedTickets.id }).from(cfopRankedTickets)
    .innerJoin(cfopCompetitionRooms, eq(cfopRankedTickets.roomId, cfopCompetitionRooms.id))
    .where(and(ne(cfopCompetitionRooms.status, "finished"), or(inArray(cfopRankedTickets.accountA, ids), inArray(cfopRankedTickets.accountB, ids))))
    .limit(1);
  if (ticket) throw new ActiveRankedPlayerRoomError();
}

export async function createCompetitionRoom(values: { code: string; name: string; hostAccountId: number; maxPlayers: number; format: "best_of_3" | "ao5" | "ao12" | "free"; eventId: TimerEventId; multiBlindCubes: number }) {
  const db = await requireDb();
  return db.transaction(async tx => {
    // Guard FIRST, never from an existing room/account lock. Host membership
    // and room creation commit together; rank cannot observe the gap.
    await lockRankedGuard(tx);
    await assertNoActiveRankedPlayers(tx, [values.hostAccountId]);
    await tx.insert(cfopCompetitionRooms).values(values);
    const room = (await tx.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.code, values.code)).limit(1))[0];
    if (!room) throw new Error("Room creation did not return a row");
    await tx.insert(cfopCompetitionMembers).values({ roomId: room.id, accountId: values.hostAccountId });
    return room;
  }, { isolationLevel: "read committed" });
}

export async function createCompetitionRematch(sourceRoomId: number, code: string) {
  const db = await requireDb();
  return db.transaction(async tx => {
    await lockRankedGuard(tx);
    const [source] = await tx.select().from(cfopCompetitionRooms)
      .where(and(eq(cfopCompetitionRooms.id, sourceRoomId), casualRoom(cfopCompetitionRooms.id))).for("update");
    if (!source) throw new Error("Source room not found");
    const members = await tx.select({ accountId: cfopCompetitionMembers.accountId, role: cfopCompetitionMembers.role, removedAt: cfopCompetitionMembers.removedAt })
      .from(cfopCompetitionMembers).where(eq(cfopCompetitionMembers.roomId, sourceRoomId)).for("update");
    // Keep existing rematch roster behavior; reject whole copy rather than
    // silently omit any ranked player. Spectators/moderators are not players.
    const kept = members.filter(member => !member.removedAt);
    await assertNoActiveRankedPlayers(tx, kept.filter(member => member.role === "player").map(member => member.accountId));
    await tx.insert(cfopCompetitionRooms).values({ code, name: rematchRoomName(source.name), hostAccountId: source.hostAccountId, maxPlayers: source.maxPlayers, format: source.format, eventId: source.eventId, multiBlindCubes: source.multiBlindCubes });
    const room = (await tx.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.code, code)).limit(1))[0];
    if (!room) throw new Error("Rematch creation did not return a row");
    if (kept.length) await tx.insert(cfopCompetitionMembers).values(kept.map(member => ({ roomId: room.id, accountId: member.accountId, role: member.role })));
    return room;
  }, { isolationLevel: "read committed" });
}

export async function findCompetitionRoomByCode(code: string) { const db = await requireDb(); return (await db.select().from(cfopCompetitionRooms).where(and(eq(cfopCompetitionRooms.code, code), casualRoom(cfopCompetitionRooms.id))).limit(1))[0] ?? null; }
export async function findCompetitionMember(roomId: number, accountId: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionMembers).where(and(eq(cfopCompetitionMembers.roomId, roomId), eq(cfopCompetitionMembers.accountId, accountId))).limit(1))[0] ?? null; }
export type CompetitionJoinOutcome = "joined" | "member" | "full" | "started" | "finished";

/**
 * Vào phòng với giới hạn theo vai trò: người thi tính theo `maxPlayers`, khán giả theo `maxSpectators`,
 * không bên nào chiếm chỗ của bên kia. Khoá dòng phòng để hai người cùng vào không vượt giới hạn.
 */
export async function joinCompetitionRoom(roomId: number, accountId: number, role: "player" | "spectator", maxSpectators: number): Promise<CompetitionJoinOutcome> {
  const db = await requireDb();
  return db.transaction(async tx => {
    if (role === "player") await lockRankedGuard(tx);
    const [room] = await tx.select({ status: cfopCompetitionRooms.status, format: cfopCompetitionRooms.format, maxPlayers: cfopCompetitionRooms.maxPlayers })
      .from(cfopCompetitionRooms).where(and(eq(cfopCompetitionRooms.id, roomId), casualRoom(cfopCompetitionRooms.id))).for("update");
    if (!room) return "finished";
    const members = await tx.select({ accountId: cfopCompetitionMembers.accountId, role: cfopCompetitionMembers.role, removedAt: cfopCompetitionMembers.removedAt })
      .from(cfopCompetitionMembers).where(eq(cfopCompetitionMembers.roomId, roomId));
    if (members.some(member => member.accountId === accountId)) return "member";
    if (role === "player") {
      // Multiplayer vào được bất cứ lúc nào cho tới khi phòng kết thúc.
      if (room.format === "free" && room.status === "finished") return "finished";
      if (room.format !== "free" && room.status !== "waiting") return "started";
    }
    const taken = members.filter(member => !member.removedAt && member.role === role).length;
    if (taken >= (role === "player" ? room.maxPlayers : maxSpectators)) return "full";
    if (role === "player") await assertNoActiveRankedPlayers(tx, [accountId]);
    await tx.insert(cfopCompetitionMembers).values({ roomId, accountId, role });
    return "joined";
  }, { isolationLevel: "read committed" });
}
export async function leaveCompetitionRoom(roomId: number, accountId: number) { const db = await requireDb(); await db.delete(cfopCompetitionMembers).where(and(eq(cfopCompetitionMembers.roomId, roomId), eq(cfopCompetitionMembers.accountId, accountId), casualRoom(cfopCompetitionMembers.roomId))); }
export async function markCompetitionSpectatorRemoved(roomId: number, accountId: number) { const db = await requireDb(); await db.update(cfopCompetitionMembers).set({ removedAt: new Date(), lastSeen: new Date() }).where(and(eq(cfopCompetitionMembers.roomId, roomId), eq(cfopCompetitionMembers.accountId, accountId), casualRoom(cfopCompetitionMembers.roomId))); }
export async function createCompetitionModerationLog(values: { roomId: number; actorAccountId: number; targetAccountId: number; reason: string }) { const db = await requireDb(); await db.insert(cfopCompetitionModerationLogs).values(values); }
export async function findLatestCompetitionModerationLog(roomId: number, targetAccountId: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionModerationLogs).where(and(eq(cfopCompetitionModerationLogs.roomId, roomId), eq(cfopCompetitionModerationLogs.targetAccountId, targetAccountId), eq(cfopCompetitionModerationLogs.action, "remove_spectator"))).orderBy(desc(cfopCompetitionModerationLogs.createdAt)).limit(1))[0] ?? null; }

export async function listCompetitionModerationLogs(roomId: number, limit = 50) {
  const db = await requireDb();
  const actor = alias(cfopAccounts, "competition_moderation_actor"); const target = alias(cfopAccounts, "competition_moderation_target");
  const rows = await db.select({ id: cfopCompetitionModerationLogs.id, action: cfopCompetitionModerationLogs.action, reason: cfopCompetitionModerationLogs.reason, createdAt: cfopCompetitionModerationLogs.createdAt, actorAccountId: cfopCompetitionModerationLogs.actorAccountId, actorDisplayName: actor.displayName, targetAccountId: cfopCompetitionModerationLogs.targetAccountId, targetDisplayName: target.displayName }).from(cfopCompetitionModerationLogs).innerJoin(actor, eq(cfopCompetitionModerationLogs.actorAccountId, actor.id)).innerJoin(target, eq(cfopCompetitionModerationLogs.targetAccountId, target.id)).where(eq(cfopCompetitionModerationLogs.roomId, roomId)).orderBy(desc(cfopCompetitionModerationLogs.createdAt)).limit(limit);
  return rows.reverse();
}

export async function touchCompetitionMember(roomId: number, accountId: number) { const db = await requireDb(); await db.update(cfopCompetitionMembers).set({ lastSeen: new Date() }).where(and(eq(cfopCompetitionMembers.roomId, roomId), eq(cfopCompetitionMembers.accountId, accountId), casualRoom(cfopCompetitionMembers.roomId))); }
export async function updateCompetitionMemberRole(roomId: number, accountId: number, role: "player" | "spectator" | "moderator") {
  const db = await requireDb();
  const condition = and(eq(cfopCompetitionMembers.roomId, roomId), eq(cfopCompetitionMembers.accountId, accountId), casualRoom(cfopCompetitionMembers.roomId));
  if (role !== "player") {
    await db.update(cfopCompetitionMembers).set({ role, lastSeen: new Date() }).where(condition);
    return findCompetitionMember(roomId, accountId);
  }
  return db.transaction(async tx => {
    await lockRankedGuard(tx);
    const [room] = await tx.select({ status: cfopCompetitionRooms.status }).from(cfopCompetitionRooms)
      .where(and(eq(cfopCompetitionRooms.id, roomId), casualRoom(cfopCompetitionRooms.id))).for("update");
    if (!room) return null;
    const [member] = await tx.select().from(cfopCompetitionMembers).where(condition).for("update");
    if (!member) return null;
    if (room.status !== "finished" && !member.removedAt && member.role !== "player") await assertNoActiveRankedPlayers(tx, [accountId]);
    await tx.update(cfopCompetitionMembers).set({ role, lastSeen: new Date() }).where(condition);
    return (await tx.select().from(cfopCompetitionMembers).where(condition).limit(1))[0] ?? null;
  }, { isolationLevel: "read committed" });
}
export async function listCompetitionRoomsForAccount(accountId: number) { const db = await requireDb(); return db.select(competitionRoomMembershipSelect).from(cfopCompetitionMembers).innerJoin(cfopCompetitionRooms, eq(cfopCompetitionMembers.roomId, cfopCompetitionRooms.id)).where(and(eq(cfopCompetitionMembers.accountId, accountId), isNull(cfopCompetitionMembers.removedAt), casualRoom(cfopCompetitionRooms.id))).orderBy(desc(cfopCompetitionRooms.updatedAt)); }
export async function listFinishedCompetitionRoomsForAccount(accountId: number) { const db = await requireDb(); return db.select(competitionRoomMembershipSelect).from(cfopCompetitionMembers).innerJoin(cfopCompetitionRooms, eq(cfopCompetitionMembers.roomId, cfopCompetitionRooms.id)).where(and(eq(cfopCompetitionMembers.accountId, accountId), isNull(cfopCompetitionMembers.removedAt), casualRoom(cfopCompetitionRooms.id), eq(cfopCompetitionRooms.status, "finished"))).orderBy(desc(cfopCompetitionRooms.updatedAt)); }
export async function listCompetitionMembers(roomId: number) { const db = await requireDb(); return db.select(competitionMemberSelect).from(cfopCompetitionMembers).innerJoin(cfopAccounts, eq(cfopCompetitionMembers.accountId, cfopAccounts.id)).where(and(eq(cfopCompetitionMembers.roomId, roomId), isNull(cfopCompetitionMembers.removedAt))).orderBy(asc(cfopCompetitionMembers.joinedAt)); }
export async function listCompetitionMembersForRooms(roomIds: number[]) {
  if (roomIds.length === 0) return [];
  const db = await requireDb(); return db.select({ ...competitionMemberSelect, roomId: cfopCompetitionMembers.roomId }).from(cfopCompetitionMembers).innerJoin(cfopAccounts, eq(cfopCompetitionMembers.accountId, cfopAccounts.id)).where(and(inArray(cfopCompetitionMembers.roomId, roomIds), isNull(cfopCompetitionMembers.removedAt))).orderBy(asc(cfopCompetitionMembers.joinedAt));
}
export async function deleteCompetitionRoom(roomId: number) { const db = await requireDb(); await db.delete(cfopCompetitionRooms).where(and(eq(cfopCompetitionRooms.id, roomId), casualRoom(cfopCompetitionRooms.id))); }
export async function getCompetitionActiveRound(roomId: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionRounds).where(and(eq(cfopCompetitionRounds.roomId, roomId), eq(cfopCompetitionRounds.status, "active"))).orderBy(desc(cfopCompetitionRounds.sequence)).limit(1))[0] ?? null; }

export async function getCompetitionRound(roomId: number, sequence: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionRounds).where(and(eq(cfopCompetitionRounds.roomId, roomId), eq(cfopCompetitionRounds.sequence, sequence))).limit(1))[0] ?? null; }

export async function startCompetitionRound(roomId: number, sequence: number, scramble: string, scrambleBundle?: string[]) {
  const db = await requireDb();
  return db.transaction(async tx => {
    // Khoá phòng trước, và kiểm tra lại sequence sau thời gian tạo scramble.
    const [room] = await tx.select({ status: cfopCompetitionRooms.status, currentRound: cfopCompetitionRooms.currentRound })
      .from(cfopCompetitionRooms).where(and(eq(cfopCompetitionRooms.id, roomId), casualRoom(cfopCompetitionRooms.id))).for("update");
    if (!room || room.status === "finished" || room.currentRound + 1 !== sequence) return null;
    const now = new Date();
    await tx.update(cfopCompetitionRounds).set({ status: "finished", completedAt: now })
      .where(and(eq(cfopCompetitionRounds.roomId, roomId), eq(cfopCompetitionRounds.status, "active")));
    await tx.insert(cfopCompetitionRounds).values({ roomId, sequence, scramble, scrambleBundle: scrambleBundle?.length ? scrambleBundle : null });
    const [round] = await tx.select().from(cfopCompetitionRounds)
      .where(and(eq(cfopCompetitionRounds.roomId, roomId), eq(cfopCompetitionRounds.sequence, sequence))).limit(1);
    if (!round) throw new Error("Round creation did not return a row");
    await tx.update(cfopCompetitionRooms).set({ status: "active", currentRound: sequence, updatedAt: now })
      .where(eq(cfopCompetitionRooms.id, roomId));
    return round;
  });
}
export async function finishCompetitionRound(roundId: number) { const db = await requireDb(); await db.update(cfopCompetitionRounds).set({ status: "finished", completedAt: new Date() }).where(and(eq(cfopCompetitionRounds.id, roundId), casualRoom(cfopCompetitionRounds.roomId))); }
export async function finishCompetitionRoom(roomId: number) { const db = await requireDb(); await db.update(cfopCompetitionRooms).set({ status: "finished", updatedAt: new Date() }).where(and(eq(cfopCompetitionRooms.id, roomId), casualRoom(cfopCompetitionRooms.id))); }
export async function findCompetitionResult(roundId: number, accountId: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionResults).where(and(eq(cfopCompetitionResults.roundId, roundId), eq(cfopCompetitionResults.accountId, accountId))).limit(1))[0] ?? null; }
export async function submitCompetitionResult(values: { roundId: number; accountId: number; elapsedMs: number; inspectionMs: number; penalty: "none" | "+2" | "DNF"; multiBlindAttempted?: number; multiBlindSolved?: number; multiBlindScore?: number; flags?: string }) { const db = await requireDb(); const [round] = await db.select({ id: cfopCompetitionRounds.id }).from(cfopCompetitionRounds).where(and(eq(cfopCompetitionRounds.id, values.roundId), casualRoom(cfopCompetitionRounds.roomId))).limit(1); if (!round) throw new Error("Casual round not found"); await db.insert(cfopCompetitionResults).values(values); return findCompetitionResult(values.roundId, values.accountId); }

export async function listCompetitionResults(roomId: number) {
  const db = await requireDb(); return db.select(competitionResultSelect).from(cfopCompetitionResults).innerJoin(cfopCompetitionRounds, eq(cfopCompetitionResults.roundId, cfopCompetitionRounds.id)).innerJoin(cfopAccounts, eq(cfopCompetitionResults.accountId, cfopAccounts.id)).where(eq(cfopCompetitionRounds.roomId, roomId)).orderBy(asc(cfopCompetitionRounds.sequence), asc(cfopCompetitionResults.submittedAt));
}

export async function listCompetitionResultsForRooms(roomIds: number[]) {
  if (roomIds.length === 0) return [];
  const db = await requireDb(); return db.select({ ...competitionResultSelect, roomId: cfopCompetitionRooms.id }).from(cfopCompetitionResults).innerJoin(cfopCompetitionRounds, eq(cfopCompetitionResults.roundId, cfopCompetitionRounds.id)).innerJoin(cfopCompetitionRooms, eq(cfopCompetitionRounds.roomId, cfopCompetitionRooms.id)).innerJoin(cfopAccounts, eq(cfopCompetitionResults.accountId, cfopAccounts.id)).where(inArray(cfopCompetitionRooms.id, roomIds)).orderBy(asc(cfopCompetitionRounds.sequence), asc(cfopCompetitionResults.submittedAt));
}
export async function listFinishedCompetitionResultsBetween(startAt: Date, endAt: Date, eventId?: string | null) {
  const db = await requireDb(); const filters = [casualRoom(cfopCompetitionRooms.id), eq(cfopCompetitionRooms.status, "finished"), gte(cfopCompetitionRooms.updatedAt, startAt), lt(cfopCompetitionRooms.updatedAt, endAt)]; if (eventId) filters.push(eq(cfopCompetitionRooms.eventId, eventId));
  return db.select(finishedCompetitionResultSelect).from(cfopCompetitionResults).innerJoin(cfopCompetitionRounds, eq(cfopCompetitionResults.roundId, cfopCompetitionRounds.id)).innerJoin(cfopCompetitionRooms, eq(cfopCompetitionRounds.roomId, cfopCompetitionRooms.id)).innerJoin(cfopAccounts, eq(cfopCompetitionResults.accountId, cfopAccounts.id)).where(and(...filters)).orderBy(desc(cfopCompetitionRooms.updatedAt), asc(cfopCompetitionRounds.sequence), asc(cfopCompetitionResults.submittedAt));
}
export async function createCompetitionMessage(values: { roomId: number; accountId: number; content: string }) { const db = await requireDb(); await db.insert(cfopCompetitionMessages).values(values); }
export async function findCompetitionMessage(id: number) { const db = await requireDb(); const [row] = await db.select().from(cfopCompetitionMessages).where(eq(cfopCompetitionMessages.id, id)).limit(1); return row ?? null; }
export async function listCompetitionMessages(roomId: number, limit = 60) { const db = await requireDb(); const rows = await db.select(competitionMessageSelect).from(cfopCompetitionMessages).innerJoin(cfopAccounts, eq(cfopCompetitionMessages.accountId, cfopAccounts.id)).where(and(eq(cfopCompetitionMessages.roomId, roomId), isNull(cfopCompetitionMessages.hiddenAt))).orderBy(desc(cfopCompetitionMessages.createdAt)).limit(limit); return rows.reverse(); }

/** Chuyển quyền chủ phòng sang người khác (Multiplayer: chủ phòng được phép rời đi). */
export async function setCompetitionRoomHost(roomId: number, accountId: number) { const db = await requireDb(); await db.update(cfopCompetitionRooms).set({ hostAccountId: accountId }).where(and(eq(cfopCompetitionRooms.id, roomId), casualRoom(cfopCompetitionRooms.id))); }

/**
 * Kết thúc các phòng Multiplayer mà không còn ai ở trong: không thành viên nào (chưa bị loại) có nhịp tim
 * từ `cutoff` trở lại đây. Trả về id các phòng vừa kết thúc.
 */
export async function finishAbandonedFreeRooms(cutoff: Date): Promise<number[]> {
  const db = await requireDb();
  const stale = await db.select({ id: cfopCompetitionRooms.id }).from(cfopCompetitionRooms).where(and(
    eq(cfopCompetitionRooms.format, "free"),
    casualRoom(cfopCompetitionRooms.id),
    ne(cfopCompetitionRooms.status, "finished"),
    notExists(db.select({ one: sql`1` }).from(cfopCompetitionMembers).where(and(eq(cfopCompetitionMembers.roomId, cfopCompetitionRooms.id), isNull(cfopCompetitionMembers.removedAt), gte(cfopCompetitionMembers.lastSeen, cutoff)))),
  )).limit(200);
  const ids = stale.map((row) => row.id);
  if (!ids.length) return [];
  await db.update(cfopCompetitionRounds).set({ status: "finished", completedAt: new Date() }).where(and(inArray(cfopCompetitionRounds.roomId, ids), eq(cfopCompetitionRounds.status, "active")));
  await db.update(cfopCompetitionRooms).set({ status: "finished", updatedAt: new Date() }).where(inArray(cfopCompetitionRooms.id, ids));
  return ids;
}
