import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, ne, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { cfopAccounts, cfopCompetitionGuests, cfopCompetitionMembers, cfopCompetitionMessages, cfopCompetitionModerationLogs, cfopCompetitionResults, cfopCompetitionRooms, cfopCompetitionRounds } from "../../drizzle/schema";
import type { TimerEventId } from "../../shared/timerEvents";
import { requireDb } from "./core";
import { competitionMemberSelect, competitionMessageSelect, competitionResultSelect, competitionRoomMembershipSelect, finishedCompetitionResultSelect } from "./selectors";
import { rematchRoomName } from "../../shared/roomRematch";
import { sameNickname } from "../../shared/roomGuest";

/**
 * Người trong phòng được gọi bằng một số: dương là tài khoản, âm là khách
 * (`-id` trong `cfop_competition_guests`). Hai hàm dưới đổi số đó sang đúng cột.
 */
type ParticipantTable = typeof cfopCompetitionMembers | typeof cfopCompetitionResults;
const isParticipant = (table: ParticipantTable, participantId: number) =>
  participantId > 0 ? eq(table.accountId, participantId) : eq(table.guestId, -participantId);
const participantColumns = (participantId: number) =>
  participantId > 0 ? { accountId: participantId } : { guestId: -participantId };

export async function createCompetitionRoom(values: { code: string; name: string; hostAccountId: number; maxPlayers: number; format: "best_of_3" | "ao5" | "ao12" | "free"; eventId: TimerEventId; multiBlindCubes: number }) {
  const db = await requireDb();
  await db.insert(cfopCompetitionRooms).values(values);
  const room = (await db.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.code, values.code)).limit(1))[0];
  if (!room) throw new Error("Room creation did not return a row");
  await db.insert(cfopCompetitionMembers).values({ roomId: room.id, accountId: values.hostAccountId });
  return room;
}

export async function createCompetitionRematch(sourceRoomId: number, code: string) {
  const db = await requireDb();
  const source = (await db.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.id, sourceRoomId)).limit(1))[0];
  if (!source) throw new Error("Source room not found");
  const members = await db.select({ accountId: cfopCompetitionMembers.accountId, role: cfopCompetitionMembers.role, removedAt: cfopCompetitionMembers.removedAt }).from(cfopCompetitionMembers).where(eq(cfopCompetitionMembers.roomId, sourceRoomId));
  await db.insert(cfopCompetitionRooms).values({ code, name: rematchRoomName(source.name), hostAccountId: source.hostAccountId, maxPlayers: source.maxPlayers, format: source.format, eventId: source.eventId, multiBlindCubes: source.multiBlindCubes });
  const room = (await db.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.code, code)).limit(1))[0];
  if (!room) throw new Error("Rematch creation did not return a row");
  // Người đã bị loại khỏi phòng cũ không được đưa sang phòng đấu lại.
  const kept = members.filter((member) => !member.removedAt && member.accountId !== null);
  if (kept.length) await db.insert(cfopCompetitionMembers).values(kept.map((member) => ({ roomId: room.id, accountId: member.accountId, role: member.role })));
  return room;
}

export async function findCompetitionRoomByCode(code: string) { const db = await requireDb(); return (await db.select().from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.code, code)).limit(1))[0] ?? null; }
export async function findCompetitionMember(roomId: number, participantId: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionMembers).where(and(eq(cfopCompetitionMembers.roomId, roomId), isParticipant(cfopCompetitionMembers, participantId))).limit(1))[0] ?? null; }
export type CompetitionJoinOutcome = "joined" | "member" | "full" | "started" | "finished";

/**
 * Vào phòng với giới hạn theo vai trò: người thi tính theo `maxPlayers`, khán giả theo `maxSpectators`,
 * không bên nào chiếm chỗ của bên kia. Khoá dòng phòng để hai người cùng vào không vượt giới hạn.
 */
export async function joinCompetitionRoom(roomId: number, accountId: number, role: "player" | "spectator", maxSpectators: number): Promise<CompetitionJoinOutcome> {
  const db = await requireDb();
  return db.transaction(async tx => {
    const [room] = await tx.select({ status: cfopCompetitionRooms.status, format: cfopCompetitionRooms.format, maxPlayers: cfopCompetitionRooms.maxPlayers })
      .from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.id, roomId)).for("update");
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
    await tx.insert(cfopCompetitionMembers).values({ roomId, accountId, role });
    return "joined";
  });
}
export async function leaveCompetitionRoom(roomId: number, participantId: number) { const db = await requireDb(); await db.delete(cfopCompetitionMembers).where(and(eq(cfopCompetitionMembers.roomId, roomId), isParticipant(cfopCompetitionMembers, participantId))); }
export async function markCompetitionMemberRemoved(roomId: number, participantId: number) { const db = await requireDb(); await db.update(cfopCompetitionMembers).set({ removedAt: new Date(), lastSeen: new Date() }).where(and(eq(cfopCompetitionMembers.roomId, roomId), isParticipant(cfopCompetitionMembers, participantId))); }
export async function createCompetitionModerationLog(values: { roomId: number; actorAccountId: number; targetAccountId: number; reason: string }) { const db = await requireDb(); await db.insert(cfopCompetitionModerationLogs).values(values); }
export async function findLatestCompetitionModerationLog(roomId: number, targetAccountId: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionModerationLogs).where(and(eq(cfopCompetitionModerationLogs.roomId, roomId), eq(cfopCompetitionModerationLogs.targetAccountId, targetAccountId), eq(cfopCompetitionModerationLogs.action, "remove_spectator"))).orderBy(desc(cfopCompetitionModerationLogs.createdAt)).limit(1))[0] ?? null; }

export async function listCompetitionModerationLogs(roomId: number, limit = 50) {
  const db = await requireDb();
  const actor = alias(cfopAccounts, "competition_moderation_actor"); const target = alias(cfopAccounts, "competition_moderation_target");
  const rows = await db.select({ id: cfopCompetitionModerationLogs.id, action: cfopCompetitionModerationLogs.action, reason: cfopCompetitionModerationLogs.reason, createdAt: cfopCompetitionModerationLogs.createdAt, actorAccountId: cfopCompetitionModerationLogs.actorAccountId, actorDisplayName: actor.displayName, targetAccountId: cfopCompetitionModerationLogs.targetAccountId, targetDisplayName: target.displayName }).from(cfopCompetitionModerationLogs).innerJoin(actor, eq(cfopCompetitionModerationLogs.actorAccountId, actor.id)).innerJoin(target, eq(cfopCompetitionModerationLogs.targetAccountId, target.id)).where(eq(cfopCompetitionModerationLogs.roomId, roomId)).orderBy(desc(cfopCompetitionModerationLogs.createdAt)).limit(limit);
  return rows.reverse();
}

export async function touchCompetitionMember(roomId: number, participantId: number) { const db = await requireDb(); await db.update(cfopCompetitionMembers).set({ lastSeen: new Date() }).where(and(eq(cfopCompetitionMembers.roomId, roomId), isParticipant(cfopCompetitionMembers, participantId))); }
export async function updateCompetitionMemberRole(roomId: number, accountId: number, role: "player" | "spectator" | "moderator") { const db = await requireDb(); await db.update(cfopCompetitionMembers).set({ role, lastSeen: new Date() }).where(and(eq(cfopCompetitionMembers.roomId, roomId), eq(cfopCompetitionMembers.accountId, accountId))); return findCompetitionMember(roomId, accountId); }
export async function listCompetitionRoomsForAccount(accountId: number) { const db = await requireDb(); return db.select(competitionRoomMembershipSelect).from(cfopCompetitionMembers).innerJoin(cfopCompetitionRooms, eq(cfopCompetitionMembers.roomId, cfopCompetitionRooms.id)).where(and(eq(cfopCompetitionMembers.accountId, accountId), isNull(cfopCompetitionMembers.removedAt))).orderBy(desc(cfopCompetitionRooms.updatedAt)); }
export async function listFinishedCompetitionRoomsForAccount(accountId: number) { const db = await requireDb(); return db.select(competitionRoomMembershipSelect).from(cfopCompetitionMembers).innerJoin(cfopCompetitionRooms, eq(cfopCompetitionMembers.roomId, cfopCompetitionRooms.id)).where(and(eq(cfopCompetitionMembers.accountId, accountId), isNull(cfopCompetitionMembers.removedAt), eq(cfopCompetitionRooms.status, "finished"))).orderBy(desc(cfopCompetitionRooms.updatedAt)); }
export async function listCompetitionMembers(roomId: number) { const db = await requireDb(); return db.select(competitionMemberSelect).from(cfopCompetitionMembers).leftJoin(cfopAccounts, eq(cfopCompetitionMembers.accountId, cfopAccounts.id)).leftJoin(cfopCompetitionGuests, eq(cfopCompetitionMembers.guestId, cfopCompetitionGuests.id)).where(and(eq(cfopCompetitionMembers.roomId, roomId), isNull(cfopCompetitionMembers.removedAt))).orderBy(asc(cfopCompetitionMembers.joinedAt)); }
export async function listCompetitionMembersForRooms(roomIds: number[]) {
  if (roomIds.length === 0) return [];
  const db = await requireDb(); return db.select({ ...competitionMemberSelect, roomId: cfopCompetitionMembers.roomId }).from(cfopCompetitionMembers).leftJoin(cfopAccounts, eq(cfopCompetitionMembers.accountId, cfopAccounts.id)).leftJoin(cfopCompetitionGuests, eq(cfopCompetitionMembers.guestId, cfopCompetitionGuests.id)).where(and(inArray(cfopCompetitionMembers.roomId, roomIds), isNull(cfopCompetitionMembers.removedAt))).orderBy(asc(cfopCompetitionMembers.joinedAt));
}
export async function deleteCompetitionRoom(roomId: number) { const db = await requireDb(); await db.delete(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.id, roomId)); }
export async function getCompetitionActiveRound(roomId: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionRounds).where(and(eq(cfopCompetitionRounds.roomId, roomId), eq(cfopCompetitionRounds.status, "active"))).orderBy(desc(cfopCompetitionRounds.sequence)).limit(1))[0] ?? null; }

export async function getCompetitionRound(roomId: number, sequence: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionRounds).where(and(eq(cfopCompetitionRounds.roomId, roomId), eq(cfopCompetitionRounds.sequence, sequence))).limit(1))[0] ?? null; }

export async function startCompetitionRound(roomId: number, sequence: number, scramble: string, scrambleBundle?: string[]) {
  const db = await requireDb();
  return db.transaction(async tx => {
    // Khoá phòng trước, và kiểm tra lại sequence sau thời gian tạo scramble.
    const [room] = await tx.select({ status: cfopCompetitionRooms.status, currentRound: cfopCompetitionRooms.currentRound })
      .from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.id, roomId)).for("update");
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
export async function finishCompetitionRound(roundId: number) { const db = await requireDb(); await db.update(cfopCompetitionRounds).set({ status: "finished", completedAt: new Date() }).where(eq(cfopCompetitionRounds.id, roundId)); }
export async function finishCompetitionRoom(roomId: number) { const db = await requireDb(); await db.update(cfopCompetitionRooms).set({ status: "finished", updatedAt: new Date() }).where(eq(cfopCompetitionRooms.id, roomId)); }
export async function findCompetitionResult(roundId: number, participantId: number) { const db = await requireDb(); return (await db.select().from(cfopCompetitionResults).where(and(eq(cfopCompetitionResults.roundId, roundId), isParticipant(cfopCompetitionResults, participantId))).limit(1))[0] ?? null; }
export async function submitCompetitionResult(values: { roundId: number; accountId: number; elapsedMs: number; inspectionMs: number; penalty: "none" | "+2" | "DNF"; multiBlindAttempted?: number; multiBlindSolved?: number; multiBlindScore?: number; flags?: string }) { const db = await requireDb(); const { accountId, ...rest } = values; await db.insert(cfopCompetitionResults).values({ ...rest, ...participantColumns(accountId) }); return findCompetitionResult(values.roundId, accountId); }

export async function listCompetitionResults(roomId: number) {
  const db = await requireDb(); return db.select(competitionResultSelect).from(cfopCompetitionResults).innerJoin(cfopCompetitionRounds, eq(cfopCompetitionResults.roundId, cfopCompetitionRounds.id)).leftJoin(cfopAccounts, eq(cfopCompetitionResults.accountId, cfopAccounts.id)).leftJoin(cfopCompetitionGuests, eq(cfopCompetitionResults.guestId, cfopCompetitionGuests.id)).where(eq(cfopCompetitionRounds.roomId, roomId)).orderBy(asc(cfopCompetitionRounds.sequence), asc(cfopCompetitionResults.submittedAt));
}

export async function listCompetitionResultsForRooms(roomIds: number[]) {
  if (roomIds.length === 0) return [];
  const db = await requireDb(); return db.select({ ...competitionResultSelect, roomId: cfopCompetitionRooms.id }).from(cfopCompetitionResults).innerJoin(cfopCompetitionRounds, eq(cfopCompetitionResults.roundId, cfopCompetitionRounds.id)).innerJoin(cfopCompetitionRooms, eq(cfopCompetitionRounds.roomId, cfopCompetitionRooms.id)).leftJoin(cfopAccounts, eq(cfopCompetitionResults.accountId, cfopAccounts.id)).leftJoin(cfopCompetitionGuests, eq(cfopCompetitionResults.guestId, cfopCompetitionGuests.id)).where(inArray(cfopCompetitionRooms.id, roomIds)).orderBy(asc(cfopCompetitionRounds.sequence), asc(cfopCompetitionResults.submittedAt));
}
export async function listFinishedCompetitionResultsBetween(startAt: Date, endAt: Date, eventId?: string | null) {
  const db = await requireDb(); const filters = [isNotNull(cfopCompetitionResults.accountId), eq(cfopCompetitionRooms.status, "finished"), gte(cfopCompetitionRooms.updatedAt, startAt), lt(cfopCompetitionRooms.updatedAt, endAt)]; if (eventId) filters.push(eq(cfopCompetitionRooms.eventId, eventId));
  return db.select(finishedCompetitionResultSelect).from(cfopCompetitionResults).innerJoin(cfopCompetitionRounds, eq(cfopCompetitionResults.roundId, cfopCompetitionRounds.id)).innerJoin(cfopCompetitionRooms, eq(cfopCompetitionRounds.roomId, cfopCompetitionRooms.id)).innerJoin(cfopAccounts, eq(cfopCompetitionResults.accountId, cfopAccounts.id)).where(and(...filters)).orderBy(desc(cfopCompetitionRooms.updatedAt), asc(cfopCompetitionRounds.sequence), asc(cfopCompetitionResults.submittedAt));
}
export async function createCompetitionMessage(values: { roomId: number; accountId: number; content: string }) { const db = await requireDb(); const { accountId, ...rest } = values; await db.insert(cfopCompetitionMessages).values({ ...rest, ...participantColumns(accountId) }); }
export async function findCompetitionMessage(id: number) { const db = await requireDb(); const [row] = await db.select().from(cfopCompetitionMessages).where(eq(cfopCompetitionMessages.id, id)).limit(1); return row ?? null; }
export async function listCompetitionMessages(roomId: number, limit = 60) { const db = await requireDb(); const rows = await db.select(competitionMessageSelect).from(cfopCompetitionMessages).leftJoin(cfopAccounts, eq(cfopCompetitionMessages.accountId, cfopAccounts.id)).leftJoin(cfopCompetitionGuests, eq(cfopCompetitionMessages.guestId, cfopCompetitionGuests.id)).where(and(eq(cfopCompetitionMessages.roomId, roomId), isNull(cfopCompetitionMessages.hiddenAt))).orderBy(desc(cfopCompetitionMessages.createdAt)).limit(limit); return rows.reverse(); }

/** Chuyển quyền chủ phòng sang người khác (Multiplayer: chủ phòng được phép rời đi). */
export async function setCompetitionRoomHost(roomId: number, accountId: number) { const db = await requireDb(); await db.update(cfopCompetitionRooms).set({ hostAccountId: accountId }).where(eq(cfopCompetitionRooms.id, roomId)); }

/**
 * Kết thúc các phòng Multiplayer mà không còn ai ở trong: không thành viên nào (chưa bị loại) có nhịp tim
 * từ `cutoff` trở lại đây. Trả về id các phòng vừa kết thúc.
 */
export async function finishAbandonedFreeRooms(cutoff: Date): Promise<number[]> {
  const db = await requireDb();
  const stale = await db.select({ id: cfopCompetitionRooms.id }).from(cfopCompetitionRooms).where(and(
    eq(cfopCompetitionRooms.format, "free"),
    ne(cfopCompetitionRooms.status, "finished"),
    notExists(db.select({ one: sql`1` }).from(cfopCompetitionMembers).where(and(eq(cfopCompetitionMembers.roomId, cfopCompetitionRooms.id), isNull(cfopCompetitionMembers.removedAt), gte(cfopCompetitionMembers.lastSeen, cutoff)))),
  )).limit(200);
  const ids = stale.map((row) => row.id);
  if (!ids.length) return [];
  await db.update(cfopCompetitionRounds).set({ status: "finished", completedAt: new Date() }).where(and(inArray(cfopCompetitionRounds.roomId, ids), eq(cfopCompetitionRounds.status, "active")));
  await db.update(cfopCompetitionRooms).set({ status: "finished", updatedAt: new Date() }).where(inArray(cfopCompetitionRooms.id, ids));
  return ids;
}

export async function setCompetitionRoomAllowGuests(roomId: number, allowGuests: boolean) { const db = await requireDb(); await db.update(cfopCompetitionRooms).set({ allowGuests }).where(eq(cfopCompetitionRooms.id, roomId)); }

export async function findCompetitionGuest(roomId: number, tokenHash: string) { const db = await requireDb(); return (await db.select().from(cfopCompetitionGuests).where(and(eq(cfopCompetitionGuests.roomId, roomId), eq(cfopCompetitionGuests.tokenHash, tokenHash))).limit(1))[0] ?? null; }

export type CompetitionGuestJoinOutcome = "joined" | "member" | "removed" | "full" | "closed" | "account" | "finished" | "name_taken";

/** Chặn một phòng bị nhồi khách: mỗi mã giữ chỗ mới là một dòng, kể cả khi khách đã rời đi. */
export const MAX_GUESTS_PER_ROOM = 200;

/** Khách vào phòng Multiplayer. Khoá dòng phòng như `joinCompetitionRoom` để không vượt số người. */
export async function joinCompetitionRoomAsGuest(roomId: number, tokenHash: string, nickname: string): Promise<CompetitionGuestJoinOutcome> {
  const db = await requireDb();
  return db.transaction(async tx => {
    const [room] = await tx.select({ status: cfopCompetitionRooms.status, format: cfopCompetitionRooms.format, maxPlayers: cfopCompetitionRooms.maxPlayers, allowGuests: cfopCompetitionRooms.allowGuests })
      .from(cfopCompetitionRooms).where(eq(cfopCompetitionRooms.id, roomId)).for("update");
    if (!room) return "finished";
    if (room.format !== "free") return "account";
    if (room.status === "finished") return "finished";
    const members = await tx.select({ guestId: cfopCompetitionMembers.guestId, role: cfopCompetitionMembers.role, removedAt: cfopCompetitionMembers.removedAt, accountName: cfopAccounts.displayName, guestName: cfopCompetitionGuests.nickname })
      .from(cfopCompetitionMembers)
      .leftJoin(cfopAccounts, eq(cfopCompetitionMembers.accountId, cfopAccounts.id))
      .leftJoin(cfopCompetitionGuests, eq(cfopCompetitionMembers.guestId, cfopCompetitionGuests.id))
      .where(eq(cfopCompetitionMembers.roomId, roomId));
    const guests = await tx.select({ id: cfopCompetitionGuests.id, tokenHash: cfopCompetitionGuests.tokenHash })
      .from(cfopCompetitionGuests).where(eq(cfopCompetitionGuests.roomId, roomId));
    const known = guests.find(guest => guest.tokenHash === tokenHash);
    const mine = known ? members.find(member => member.guestId === known.id) : undefined;
    if (mine) return mine.removedAt ? "removed" : "member";
    if (!room.allowGuests) return "closed";
    const present = members.filter(member => !member.removedAt);
    if (present.filter(member => member.role === "player").length >= room.maxPlayers) return "full";
    if (present.some(member => sameNickname(member.accountName ?? member.guestName ?? "", nickname))) return "name_taken";
    let guestId = known?.id;
    if (guestId === undefined) {
      if (guests.length >= MAX_GUESTS_PER_ROOM) return "full";
      const [inserted] = await tx.insert(cfopCompetitionGuests).values({ roomId, tokenHash, nickname }).$returningId();
      guestId = inserted!.id;
    } else {
      await tx.update(cfopCompetitionGuests).set({ nickname }).where(eq(cfopCompetitionGuests.id, guestId));
    }
    await tx.insert(cfopCompetitionMembers).values({ roomId, guestId, role: "player" });
    return "joined";
  });
}

/**
 * Xoá khách cũ hơn `cutoff` ở những phòng từ đó tới nay không còn ai. Thành viên, kết quả và tin nhắn
 * của họ xoá theo (ON DELETE CASCADE).
 */
export async function deleteStaleCompetitionGuests(cutoff: Date) {
  const db = await requireDb();
  await db.delete(cfopCompetitionGuests).where(and(
    lt(cfopCompetitionGuests.createdAt, cutoff),
    notExists(db.select({ one: sql`1` }).from(cfopCompetitionMembers).where(and(eq(cfopCompetitionMembers.roomId, cfopCompetitionGuests.roomId), gte(cfopCompetitionMembers.lastSeen, cutoff)))),
  ));
}
