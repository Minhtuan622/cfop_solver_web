import { and, asc, desc, eq, gt, gte, inArray, isNull, like, lte, sql } from "drizzle-orm";
import { cfopAccounts, cfopAlertSubscriptions, cfopGroupEventRsvps, cfopGroupEvents, cfopGroupInvites, cfopGroupMembers, cfopGroups } from "../../drizzle/schema";
import { asGroupRole, asJoinPolicy, canManageGroup, type GroupJoinPolicy, type GroupRole } from "../../shared/groups";
import { requireDb } from "./core";
import { recountGroupMembers } from "./counters";
import { blockedEitherWay } from "./feed";
import { containsText, socialPersonSelect, type SocialPerson } from "./social";

/** Lời mời vào nhóm hết hạn sau chừng này. */
export const GROUP_INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
/** Số dòng tối đa mỗi danh sách nhóm hay thành viên. */
export const GROUP_LIST_LIMIT = 200;

export type GroupSummary = {
  id: number;
  name: string;
  description: string;
  joinPolicy: GroupJoinPolicy;
  ownerId: number;
  memberCount: number;
  createdAt: Date;
};

const groupSelect = {
  id: cfopGroups.id,
  name: cfopGroups.name,
  description: cfopGroups.description,
  joinPolicy: cfopGroups.joinPolicy,
  ownerId: cfopGroups.ownerId,
  memberCount: cfopGroups.memberCount,
  createdAt: cfopGroups.createdAt,
};

function toSummary(row: { id: number; name: string; description: string; joinPolicy: string; ownerId: number; memberCount: number | string; createdAt: Date }): GroupSummary {
  return { ...row, joinPolicy: asJoinPolicy(row.joinPolicy), memberCount: Number(row.memberCount) };
}

export async function createGroup(values: { ownerId: number; name: string; description: string; joinPolicy: GroupJoinPolicy }) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const [result] = await tx.insert(cfopGroups).values({ ...values, memberCount: 1 });
    const id = Number(result.insertId);
    await tx.insert(cfopGroupMembers).values({ groupId: id, accountId: values.ownerId, role: "owner" });
    return id;
  });
}

export async function findGroup(groupId: number): Promise<GroupSummary | null> {
  const db = await requireDb();
  const row = (await db.select(groupSelect).from(cfopGroups).where(eq(cfopGroups.id, groupId)).limit(1))[0];
  return row ? toSummary(row) : null;
}

export async function updateGroup(groupId: number, values: { name: string; description: string; joinPolicy: GroupJoinPolicy }) {
  const db = await requireDb();
  await db.update(cfopGroups).set(values).where(eq(cfopGroups.id, groupId));
}

export async function deleteGroup(groupId: number) {
  const db = await requireDb();
  await db.delete(cfopGroups).where(eq(cfopGroups.id, groupId));
}

export async function countOwnedGroups(accountId: number) {
  const db = await requireDb();
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopGroups).where(eq(cfopGroups.ownerId, accountId));
  return Number(rows[0]?.n ?? 0);
}

export async function countJoinedGroups(accountId: number) {
  const db = await requireDb();
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopGroupMembers).where(eq(cfopGroupMembers.accountId, accountId));
  return Number(rows[0]?.n ?? 0);
}

/** Vai trò của một người trong nhóm, hoặc null khi không ở trong nhóm. */
export async function groupRole(groupId: number, accountId: number): Promise<GroupRole | null> {
  const db = await requireDb();
  const row = (await db.select({ role: cfopGroupMembers.role }).from(cfopGroupMembers)
    .where(and(eq(cfopGroupMembers.groupId, groupId), eq(cfopGroupMembers.accountId, accountId))).limit(1))[0];
  return row ? asGroupRole(row.role) : null;
}

/** Nhóm mình đang ở, nhóm vào gần nhất trước. */
export async function listMyGroups(accountId: number) {
  const db = await requireDb();
  const rows = await db.select({ ...groupSelect, role: cfopGroupMembers.role })
    .from(cfopGroupMembers)
    .innerJoin(cfopGroups, eq(cfopGroups.id, cfopGroupMembers.groupId))
    .where(eq(cfopGroupMembers.accountId, accountId))
    .orderBy(desc(cfopGroupMembers.joinedAt))
    .limit(GROUP_LIST_LIMIT);
  return rows.map(row => ({ ...toSummary(row), role: asGroupRole(row.role) }));
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, match => `\\${match}`);
}

/**
 * Tìm nhóm theo chữ trong tên (index FULLTEXT ngram, gõ 1 ký tự thì tìm theo đầu tên); không gõ gì thì ra nhóm đông người nhất. Nhóm của người chặn mình
 * hoặc bị mình chặn không hiện. Khám phá nhóm có thể bỏ các nhóm mình đã tham gia trước giới hạn kết quả.
 */
export async function searchGroups(query: string, viewerId: number | null, limit = 20, excludeJoined = false) {
  const db = await requireDb();
  const rows = await db.select(groupSelect).from(cfopGroups)
    .where(and(
      query ? containsText(cfopGroups.name, query) ?? like(cfopGroups.name, `${escapeLike(query)}%`) : undefined,
      viewerId !== null ? sql`not ${blockedEitherWay(viewerId, sql`${cfopGroups.ownerId}`)}` : undefined,
      viewerId !== null && excludeJoined ? sql`not exists (select 1 from ${cfopGroupMembers} where ${cfopGroupMembers.groupId} = ${cfopGroups.id} and ${cfopGroupMembers.accountId} = ${viewerId})` : undefined,
    ))
    .orderBy(desc(cfopGroups.memberCount), desc(cfopGroups.id))
    .limit(limit);
  return rows.map(toSummary);
}

export type GroupMemberRow = { person: SocialPerson; role: GroupRole; joinedAt: Date };

const ROLE_ORDER = sql`case ${cfopGroupMembers.role} when 'owner' then 0 when 'admin' then 1 else 2 end`;

/** Thành viên: chủ nhóm, quản trị viên rồi tới thành viên; bỏ người chặn hoặc bị người xem chặn. */
export async function listGroupMembers(groupId: number, viewerId: number | null): Promise<GroupMemberRow[]> {
  const db = await requireDb();
  const rows = await db.select({ person: socialPersonSelect, role: cfopGroupMembers.role, joinedAt: cfopGroupMembers.joinedAt })
    .from(cfopGroupMembers)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopGroupMembers.accountId))
    .where(and(
      eq(cfopGroupMembers.groupId, groupId),
      viewerId !== null ? sql`(${cfopAccounts.id} = ${viewerId} or not ${blockedEitherWay(viewerId, cfopAccounts.id)})` : undefined,
    ))
    .orderBy(ROLE_ORDER, asc(cfopGroupMembers.joinedAt))
    .limit(GROUP_LIST_LIMIT);
  return rows.map(row => ({ ...row, role: asGroupRole(row.role) }));
}

/** Id mọi thành viên, cho bảng xếp hạng nhóm. */
export async function groupMemberIds(groupId: number) {
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopGroupMembers.accountId }).from(cfopGroupMembers)
    .where(eq(cfopGroupMembers.groupId, groupId)).limit(1000);
  return rows.map(row => row.accountId);
}

/** Ai trong danh sách đã ở trong nhóm. */
export async function groupMembersAmong(groupId: number, accountIds: readonly number[]) {
  if (!accountIds.length) return new Set<number>();
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopGroupMembers.accountId }).from(cfopGroupMembers)
    .where(and(eq(cfopGroupMembers.groupId, groupId), inArray(cfopGroupMembers.accountId, [...accountIds])));
  return new Set(rows.map(row => row.accountId));
}

/** Thêm thành viên và xoá lời mời đang chờ của người đó. */
export async function addGroupMember(groupId: number, accountId: number) {
  const db = await requireDb();
  await db.transaction(async tx => {
    await tx.insert(cfopGroupMembers).values({ groupId, accountId, role: "member" }).onDuplicateKeyUpdate({ set: { groupId } });
    await tx.delete(cfopGroupInvites).where(and(eq(cfopGroupInvites.groupId, groupId), eq(cfopGroupInvites.toAccountId, accountId)));
  });
  await recountGroupMembers([groupId]);
}

export async function removeGroupMember(groupId: number, accountId: number) {
  const db = await requireDb();
  await db.delete(cfopGroupMembers).where(and(eq(cfopGroupMembers.groupId, groupId), eq(cfopGroupMembers.accountId, accountId)));
  await recountGroupMembers([groupId]);
}

export async function setGroupMemberRole(groupId: number, accountId: number, role: "admin" | "member") {
  const db = await requireDb();
  await db.update(cfopGroupMembers).set({ role })
    .where(and(eq(cfopGroupMembers.groupId, groupId), eq(cfopGroupMembers.accountId, accountId)));
}

/** Chuyển quyền chủ nhóm: chủ cũ thành quản trị viên. */
export async function transferGroupOwnership(groupId: number, fromAccountId: number, toAccountId: number) {
  const db = await requireDb();
  await db.transaction(async tx => {
    await tx.update(cfopGroupMembers).set({ role: "admin" })
      .where(and(eq(cfopGroupMembers.groupId, groupId), eq(cfopGroupMembers.accountId, fromAccountId)));
    await tx.update(cfopGroupMembers).set({ role: "owner" })
      .where(and(eq(cfopGroupMembers.groupId, groupId), eq(cfopGroupMembers.accountId, toAccountId)));
    await tx.update(cfopGroups).set({ ownerId: toAccountId }).where(eq(cfopGroups.id, groupId));
  });
}

export async function saveGroupInvite(groupId: number, fromAccountId: number, toAccountId: number) {
  const db = await requireDb();
  await db.insert(cfopGroupInvites).values({ groupId, fromAccountId, toAccountId })
    .onDuplicateKeyUpdate({ set: { fromAccountId, createdAt: new Date() } });
}

/** Lời mời còn hạn của một người vào một nhóm. */
export async function findGroupInvite(groupId: number, toAccountId: number) {
  const db = await requireDb();
  const row = (await db.select().from(cfopGroupInvites)
    .where(and(
      eq(cfopGroupInvites.groupId, groupId),
      eq(cfopGroupInvites.toAccountId, toAccountId),
      sql`${cfopGroupInvites.createdAt} > ${new Date(Date.now() - GROUP_INVITE_TTL_MS)}`,
    )).limit(1))[0];
  return row ?? null;
}

/** Xoá lời mời của chính người được mời; trả về false khi không có. */
export async function dismissGroupInvite(inviteId: number, toAccountId: number) {
  const db = await requireDb();
  const [result] = await db.delete(cfopGroupInvites).where(and(eq(cfopGroupInvites.id, inviteId), eq(cfopGroupInvites.toAccountId, toAccountId)));
  return Number((result as { affectedRows?: number }).affectedRows ?? 0) > 0;
}

/** Lời mời vào nhóm đang chờ mình: còn hạn, chưa vào nhóm, người mời không chặn hay bị mình chặn. */
export async function listGroupInvites(toAccountId: number) {
  const db = await requireDb();
  const rows = await db.select({
    id: cfopGroupInvites.id,
    createdAt: cfopGroupInvites.createdAt,
    group: groupSelect,
    from: socialPersonSelect,
  })
    .from(cfopGroupInvites)
    .innerJoin(cfopGroups, eq(cfopGroups.id, cfopGroupInvites.groupId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopGroupInvites.fromAccountId))
    .where(and(
      eq(cfopGroupInvites.toAccountId, toAccountId),
      sql`${cfopGroupInvites.createdAt} > ${new Date(Date.now() - GROUP_INVITE_TTL_MS)}`,
      sql`not exists (select 1 from ${cfopGroupMembers} where ${cfopGroupMembers.groupId} = ${cfopGroupInvites.groupId} and ${cfopGroupMembers.accountId} = ${toAccountId})`,
      sql`not ${blockedEitherWay(toAccountId, cfopAccounts.id)}`,
    ))
    .orderBy(desc(cfopGroupInvites.createdAt))
    .limit(20);
  return rows.map(row => ({ ...row, group: toSummary(row.group) }));
}

/** Buổi tập còn xem được: bắt đầu từ GROUP_EVENT_GRACE_MS trước tới mãi sau. */
export const GROUP_EVENT_GRACE_MS = 3 * 60 * 60 * 1000;
/** Số buổi tập sắp tới tối đa một nhóm được hẹn cùng lúc. */
export const GROUP_EVENTS_UPCOMING_MAX = 20;

export type GroupEventRow = {
  id: number;
  groupId: number;
  title: string;
  place: string;
  startsAt: Date;
  goingCount: number;
  creator: { id: number; displayName: string };
  going: boolean;
};

/** Buổi tập sắp tới của nhóm, gần nhất trước; đọc theo index (groupId, startsAt). */
export async function listUpcomingGroupEvents(groupId: number, viewerId: number | null, now = new Date()): Promise<GroupEventRow[]> {
  const db = await requireDb();
  const rows = await db.select({
    id: cfopGroupEvents.id,
    groupId: cfopGroupEvents.groupId,
    title: cfopGroupEvents.title,
    place: cfopGroupEvents.place,
    startsAt: cfopGroupEvents.startsAt,
    goingCount: cfopGroupEvents.goingCount,
    creator: { id: cfopAccounts.id, displayName: cfopAccounts.displayName },
  })
    .from(cfopGroupEvents)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopGroupEvents.creatorId))
    .where(and(eq(cfopGroupEvents.groupId, groupId), gte(cfopGroupEvents.startsAt, new Date(now.getTime() - GROUP_EVENT_GRACE_MS))))
    // A recently started session may remain visible during the grace period,
    // but it must not displace an accepted upcoming session at the quota.
    .orderBy(sql`case when ${gte(cfopGroupEvents.startsAt, now)} then 0 else 1 end`, asc(cfopGroupEvents.startsAt), asc(cfopGroupEvents.id))
    .limit(GROUP_EVENTS_UPCOMING_MAX);
  rows.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.id - b.id);
  const going = new Set<number>();
  if (viewerId !== null && rows.length) {
    const mine = await db.select({ eventId: cfopGroupEventRsvps.eventId }).from(cfopGroupEventRsvps)
      .where(and(eq(cfopGroupEventRsvps.accountId, viewerId), inArray(cfopGroupEventRsvps.eventId, rows.map(row => row.id))));
    for (const row of mine) going.add(row.eventId);
  }
  return rows.map(row => ({ ...row, goingCount: Math.max(0, row.goingCount), going: going.has(row.id) }));
}

export async function countUpcomingGroupEvents(groupId: number, now = new Date()) {
  const db = await requireDb();
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(cfopGroupEvents)
    .where(and(eq(cfopGroupEvents.groupId, groupId), gte(cfopGroupEvents.startsAt, now)));
  return Number(row?.n ?? 0);
}

export async function insertGroupEvent(values: { groupId: number; creatorId: number; title: string; place: string; startsAt: Date; remindedAt?: Date | null }) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const [result] = await tx.insert(cfopGroupEvents).values({ ...values, goingCount: 1 });
    const id = Number(result.insertId);
    // Người hẹn tự tham gia buổi của mình.
    await tx.insert(cfopGroupEventRsvps).values({ eventId: id, accountId: values.creatorId });
    return id;
  });
}

export async function findGroupEvent(eventId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopGroupEvents).where(eq(cfopGroupEvents.id, eventId)).limit(1))[0] ?? null;
}

type GroupEventActor = { groupId: number; accountId: number };
type GroupEventWriteStatus = "ok" | "forbidden" | "gone";
type GroupEventTx = Parameters<Parameters<Awaited<ReturnType<typeof requireDb>>["transaction"]>[0]>[0];

/** Lock the exact event first (the existing update/delete resource), then
 * its actor's membership. Removal/demotion must acquire that same membership
 * row before committing. No group-parent lock: ownership transfer updates
 * member rows before the parent group. A failed/deadlocked transaction must
 * roll back without sending any notification. */
async function lockGroupEventAuthority(tx: GroupEventTx, eventId: number, actor: GroupEventActor): Promise<GroupEventWriteStatus> {
  const [event] = await tx.select({ creatorId: cfopGroupEvents.creatorId }).from(cfopGroupEvents)
    .where(and(eq(cfopGroupEvents.id, eventId), eq(cfopGroupEvents.groupId, actor.groupId))).for("update");
  if (!event) return "gone";
  const [member] = await tx.select({ role: cfopGroupMembers.role }).from(cfopGroupMembers)
    .where(and(eq(cfopGroupMembers.groupId, actor.groupId), eq(cfopGroupMembers.accountId, actor.accountId))).for("update");
  if (!member || (event.creatorId !== actor.accountId && !canManageGroup(asGroupRole(member.role)))) return "forbidden";
  return "ok";
}

export async function deleteGroupEvent(eventId: number, actor: GroupEventActor): Promise<GroupEventWriteStatus> {
  const db = await requireDb();
  return db.transaction(async tx => {
    const authority = await lockGroupEventAuthority(tx, eventId, actor);
    if (authority !== "ok") return authority;
    await tx.delete(cfopGroupEvents).where(and(eq(cfopGroupEvents.id, eventId), eq(cfopGroupEvents.groupId, actor.groupId)));
    return "ok";
  });
}

/** Tham gia hay thôi tham gia; bộ đếm chỉ đổi khi trạng thái đổi thật. Trả về số người tham gia mới. */
export async function setGroupEventRsvp(eventId: number, accountId: number, going: boolean) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const where = and(eq(cfopGroupEventRsvps.eventId, eventId), eq(cfopGroupEventRsvps.accountId, accountId));
    const had = (await tx.select({ eventId: cfopGroupEventRsvps.eventId }).from(cfopGroupEventRsvps).where(where).for("update").limit(1)).length > 0;
    if (had !== going) {
      if (going) await tx.insert(cfopGroupEventRsvps).values({ eventId, accountId }).onDuplicateKeyUpdate({ set: { eventId } });
      else await tx.delete(cfopGroupEventRsvps).where(where);
      await tx.update(cfopGroupEvents)
        .set({ goingCount: going ? sql`${cfopGroupEvents.goingCount} + 1` : sql`greatest(${cfopGroupEvents.goingCount} - 1, 0)` })
        .where(eq(cfopGroupEvents.id, eventId));
    }
    const [row] = await tx.select({ goingCount: cfopGroupEvents.goingCount }).from(cfopGroupEvents).where(eq(cfopGroupEvents.id, eventId)).limit(1);
    return Math.max(0, row?.goingCount ?? 0);
  });
}

/** Một trang id thành viên nhóm, tăng dần sau afterId, để gửi thông báo cho nhóm đông theo từng phần. */
export async function groupMemberIdsAfter(groupId: number, afterId: number, limit: number) {
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopGroupMembers.accountId }).from(cfopGroupMembers)
    .where(and(eq(cfopGroupMembers.groupId, groupId), gt(cfopGroupMembers.accountId, afterId)))
    .orderBy(asc(cfopGroupMembers.accountId))
    .limit(limit);
  return rows.map(row => row.accountId);
}

/** Một trang id người tham gia buổi tập còn là thành viên nhóm, tăng dần sau afterId. */
export async function groupEventRsvpIdsAfter(eventId: number, afterId: number, limit: number) {
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopGroupEventRsvps.accountId }).from(cfopGroupEventRsvps)
    .innerJoin(cfopGroupEvents, eq(cfopGroupEvents.id, cfopGroupEventRsvps.eventId))
    .innerJoin(cfopGroupMembers, and(eq(cfopGroupMembers.groupId, cfopGroupEvents.groupId), eq(cfopGroupMembers.accountId, cfopGroupEventRsvps.accountId)))
    .where(and(eq(cfopGroupEventRsvps.eventId, eventId), gt(cfopGroupEventRsvps.accountId, afterId)))
    .orderBy(asc(cfopGroupEventRsvps.accountId))
    .limit(limit);
  return rows.map(row => row.accountId);
}

/** Recheck the live audience before writing or pushing an event notice.
 * The event (not caller-provided group metadata) determines membership.
 * Updates/reminders additionally require a current RSVP. */
export async function groupEventNotificationRecipients(eventId: number, accountIds: readonly number[], requireRsvp: boolean, subscriptionId?: number) {
  if (!accountIds.length) return new Set<number>();
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopGroupMembers.accountId }).from(cfopGroupEvents)
    .innerJoin(cfopGroupMembers, eq(cfopGroupMembers.groupId, cfopGroupEvents.groupId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopGroupMembers.accountId))
    .where(and(
      eq(cfopGroupEvents.id, eventId),
      inArray(cfopGroupMembers.accountId, [...accountIds]),
      isNull(cfopAccounts.lockedAt),
      requireRsvp ? sql`exists (select 1 from ${cfopGroupEventRsvps} where ${cfopGroupEventRsvps.eventId} = ${cfopGroupEvents.id} and ${cfopGroupEventRsvps.accountId} = ${cfopGroupMembers.accountId})` : undefined,
      subscriptionId === undefined ? undefined : sql`exists (select 1 from ${cfopAlertSubscriptions} where ${cfopAlertSubscriptions.id} = ${subscriptionId} and ${cfopAlertSubscriptions.accountId} = ${cfopGroupMembers.accountId})`,
    ));
  return new Set(rows.map(row => row.accountId));
}

/**
 * Giữ lấy những buổi tập sắp bắt đầu (trong vòng aheadMs) mà chưa nhắc. Mỗi buổi chỉ một máy chủ giữ được:
 * lệnh cập nhật có điều kiện remindedAt còn trống, nên chạy song song cũng không nhắc hai lần.
 */
export async function claimDueGroupEvents(now: Date, aheadMs: number, limit: number) {
  const db = await requireDb();
  const due = await db.select({
    id: cfopGroupEvents.id,
    groupId: cfopGroupEvents.groupId,
    creatorId: cfopGroupEvents.creatorId,
    title: cfopGroupEvents.title,
    place: cfopGroupEvents.place,
    startsAt: cfopGroupEvents.startsAt,
  }).from(cfopGroupEvents)
    .where(and(isNull(cfopGroupEvents.remindedAt), gt(cfopGroupEvents.startsAt, now), lte(cfopGroupEvents.startsAt, new Date(now.getTime() + aheadMs))))
    .orderBy(asc(cfopGroupEvents.startsAt))
    .limit(limit);
  const claimed: typeof due = [];
  for (const event of due) {
    // Claim only the exact schedule/payload selected above. Rescheduling
    // resets remindedAt; a concurrent title/place edit can also invalidate
    // the snapshot. Compare case-sensitive text bytes despite DB collation.
    const [result] = await db.update(cfopGroupEvents).set({ remindedAt: now })
      .where(and(
        eq(cfopGroupEvents.id, event.id),
        isNull(cfopGroupEvents.remindedAt),
        eq(cfopGroupEvents.startsAt, event.startsAt),
        sql`CAST(${cfopGroupEvents.title} AS BINARY) = CAST(${event.title} AS BINARY)`,
        sql`CAST(${cfopGroupEvents.place} AS BINARY) = CAST(${event.place} AS BINARY)`,
      ));
    if (Number((result as { affectedRows?: number }).affectedRows ?? 0) === 1) claimed.push(event);
  }
  return claimed;
}

export const GROUP_EVENT_GOING_LIST_MAX = 100;

/** Người tham gia một buổi tập, ai bấm trước đứng trước; bỏ tài khoản bị khoá và người chặn nhau với người xem. */
export async function listGroupEventGoing(eventId: number, viewerId: number | null, limit = GROUP_EVENT_GOING_LIST_MAX): Promise<SocialPerson[]> {
  const db = await requireDb();
  return db.select(socialPersonSelect).from(cfopGroupEventRsvps)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopGroupEventRsvps.accountId))
    .where(and(
      eq(cfopGroupEventRsvps.eventId, eventId),
      isNull(cfopAccounts.lockedAt),
      viewerId !== null ? sql`not ${blockedEitherWay(viewerId, cfopAccounts.id)}` : undefined,
    ))
    .orderBy(asc(cfopGroupEventRsvps.createdAt), asc(cfopGroupEventRsvps.accountId))
    .limit(limit);
}

export async function updateGroupEvent(eventId: number, actor: GroupEventActor, values: { title: string; place: string; startsAt: Date; remindedAt: Date | null }): Promise<GroupEventWriteStatus> {
  const db = await requireDb();
  return db.transaction(async tx => {
    const authority = await lockGroupEventAuthority(tx, eventId, actor);
    if (authority !== "ok") return authority;
    await tx.update(cfopGroupEvents).set(values).where(and(eq(cfopGroupEvents.id, eventId), eq(cfopGroupEvents.groupId, actor.groupId)));
    return "ok";
  });
}

/** Những nhóm mà cả hai người cùng ở, nhóm đông trước, kèm tổng số nhóm chung. */
export async function sharedGroups(viewerId: number, otherId: number, limit = 3) {
  const db = await requireDb();
  const theirs = db.select({ groupId: cfopGroupMembers.groupId }).from(cfopGroupMembers).where(eq(cfopGroupMembers.accountId, otherId));
  const where = and(eq(cfopGroupMembers.accountId, viewerId), inArray(cfopGroupMembers.groupId, theirs));
  const [groups, [total]] = await Promise.all([
    db.select({ id: cfopGroups.id, name: cfopGroups.name }).from(cfopGroupMembers)
      .innerJoin(cfopGroups, eq(cfopGroups.id, cfopGroupMembers.groupId))
      .where(where)
      .orderBy(desc(cfopGroups.memberCount), asc(cfopGroups.id))
      .limit(limit),
    db.select({ n: sql<number>`count(*)` }).from(cfopGroupMembers).where(where),
  ]);
  return { count: Number(total?.n ?? 0), groups };
}
