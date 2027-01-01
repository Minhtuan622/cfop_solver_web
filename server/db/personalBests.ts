import { unpackJson } from "./packed";
import { and, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import {
  cfopAccountCloudStates,
  cfopAccounts,
  cfopCompetitionMembers,
  cfopCompetitionRooms,
  cfopPersonalBestSyncs,
  cfopPersonalBests,
  cfopRoomInvites,
} from "../../drizzle/schema";
import type { BestMark, EventBests, LeaderboardEventId, StoredBests } from "../../shared/personalBests";
import { requireDb } from "./core";
import { effectiveAvatarUrl } from "./accountSelectors";

function sourceIds(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string").slice(0, 12) : [];
}

function mark(ms: number | null, ids: unknown): BestMark | null {
  return ms === null ? null : { ms, sourceIds: sourceIds(ids) };
}

export async function getStoredBests(accountId: number): Promise<StoredBests> {
  const db = await requireDb();
  const rows = await db.select().from(cfopPersonalBests).where(eq(cfopPersonalBests.accountId, accountId));
  return new Map(rows.map(row => [row.eventId as LeaderboardEventId, { single: mark(row.singleMs, row.singleSourceIds), average: mark(row.averageMs, row.averageSourceIds) }]));
}

/** Ghi lại toàn bộ kỷ lục của một tài khoản và đánh dấu revision cloud state đã tính. */
export async function replaceStoredBests(accountId: number, bests: StoredBests, revision: number) {
  const db = await requireDb();
  await db.transaction(async tx => {
    await tx.delete(cfopPersonalBests).where(eq(cfopPersonalBests.accountId, accountId));
    const rows = [...bests].map(([eventId, value]: [LeaderboardEventId, EventBests]) => ({
      accountId,
      eventId,
      singleMs: value.single?.ms ?? null,
      singleSourceIds: value.single?.sourceIds ?? null,
      averageMs: value.average?.ms ?? null,
      averageSourceIds: value.average?.sourceIds ?? null,
    }));
    if (rows.length) await tx.insert(cfopPersonalBests).values(rows);
    await tx.insert(cfopPersonalBestSyncs).values({ accountId, revision }).onDuplicateKeyUpdate({ set: { revision } });
  });
}

/** Những tài khoản (trong danh sách) có lịch sử đồng bộ mới hơn lần tính kỷ lục gần nhất. */
export async function accountsWithStaleBests(accountIds: readonly number[], limit: number) {
  if (accountIds.length === 0) return [];
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopAccountCloudStates.accountId, revision: cfopAccountCloudStates.version, payload: cfopAccountCloudStates.payload })
    .from(cfopAccountCloudStates)
    .leftJoin(cfopPersonalBestSyncs, eq(cfopPersonalBestSyncs.accountId, cfopAccountCloudStates.accountId))
    .where(and(
      inArray(cfopAccountCloudStates.accountId, [...accountIds]),
      or(isNull(cfopPersonalBestSyncs.revision), ne(cfopPersonalBestSyncs.revision, cfopAccountCloudStates.version)),
    ))
    .limit(limit);
  return Promise.all(rows.map(async row => ({ ...row, payload: await unpackJson(row.payload) })));
}

/** Kỷ lục một nội dung của những người trong danh sách; người ẩn hoạt động ("nobody") không hiện, trừ chính mình. */
export async function listBestsFor(viewerId: number, accountIds: readonly number[], eventId: LeaderboardEventId) {
  if (accountIds.length === 0) return [];
  const db = await requireDb();
  return db.select({ accountId: cfopPersonalBests.accountId, singleMs: cfopPersonalBests.singleMs, averageMs: cfopPersonalBests.averageMs })
    .from(cfopPersonalBests)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopPersonalBests.accountId))
    .where(and(
      inArray(cfopPersonalBests.accountId, [...accountIds]),
      eq(cfopPersonalBests.eventId, eventId),
      or(eq(cfopAccounts.id, viewerId), ne(cfopAccounts.activityVisibility, "nobody")),
    ));
}

/** Lời mời vào phòng còn hiệu lực trong chừng này thời gian. */
export const ROOM_INVITE_TTL_MS = 24 * 60 * 60 * 1000;

export async function saveRoomInvite(roomId: number, fromAccountId: number, toAccountId: number) {
  const db = await requireDb();
  await db.insert(cfopRoomInvites).values({ roomId, fromAccountId, toAccountId })
    .onDuplicateKeyUpdate({ set: { fromAccountId, createdAt: sql`now()`, dismissedAt: null } });
}

export async function dismissRoomInvite(inviteId: number, toAccountId: number) {
  const db = await requireDb();
  const [result] = await db.update(cfopRoomInvites).set({ dismissedAt: new Date() })
    .where(and(eq(cfopRoomInvites.id, inviteId), eq(cfopRoomInvites.toAccountId, toAccountId)));
  return result.affectedRows > 0;
}

/** Lời mời đang chờ: chưa bỏ qua, chưa quá hạn, phòng chưa kết thúc và mình chưa ở trong phòng. */
export async function listRoomInvites(toAccountId: number, now = Date.now()) {
  const db = await requireDb();
  return db.select({
    id: cfopRoomInvites.id,
    createdAt: cfopRoomInvites.createdAt,
    room: {
      code: cfopCompetitionRooms.code,
      name: cfopCompetitionRooms.name,
      eventId: cfopCompetitionRooms.eventId,
      format: cfopCompetitionRooms.format,
      status: cfopCompetitionRooms.status,
    },
    from: {
      id: cfopAccounts.id,
      displayName: cfopAccounts.displayName,
      avatarUrl: effectiveAvatarUrl,
      wcaId: cfopAccounts.wcaId,
      isPrivate: cfopAccounts.isPrivate,
    },
  })
    .from(cfopRoomInvites)
    .innerJoin(cfopCompetitionRooms, eq(cfopCompetitionRooms.id, cfopRoomInvites.roomId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopRoomInvites.fromAccountId))
    .where(and(
      eq(cfopRoomInvites.toAccountId, toAccountId),
      isNull(cfopRoomInvites.dismissedAt),
      gt(cfopRoomInvites.createdAt, new Date(now - ROOM_INVITE_TTL_MS)),
      ne(cfopCompetitionRooms.status, "finished"),
      sql`not exists (select 1 from ${cfopCompetitionMembers} where ${cfopCompetitionMembers.roomId} = ${cfopRoomInvites.roomId} and ${cfopCompetitionMembers.accountId} = ${toAccountId} and ${cfopCompetitionMembers.removedAt} is null)`,
    ))
    .orderBy(desc(cfopRoomInvites.createdAt))
    .limit(20);
}

/** Ai trong danh sách đã ở trong phòng (còn là thành viên). */
export async function roomMemberIds(roomId: number, accountIds: readonly number[]) {
  if (accountIds.length === 0) return new Set<number>();
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopCompetitionMembers.accountId }).from(cfopCompetitionMembers)
    .where(and(eq(cfopCompetitionMembers.roomId, roomId), inArray(cfopCompetitionMembers.accountId, [...accountIds]), isNull(cfopCompetitionMembers.removedAt)));
  return new Set(rows.flatMap(row => row.accountId === null ? [] : [row.accountId]));
}
