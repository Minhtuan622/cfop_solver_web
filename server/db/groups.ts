import { and, asc, desc, eq, inArray, like, sql } from "drizzle-orm";
import { cfopAccounts, cfopGroupInvites, cfopGroupMembers, cfopGroups } from "../../drizzle/schema";
import { asGroupRole, asJoinPolicy, type GroupJoinPolicy, type GroupRole } from "../../shared/groups";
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
 * hoặc bị mình chặn không hiện.
 */
export async function searchGroups(query: string, viewerId: number | null, limit = 20) {
  const db = await requireDb();
  const rows = await db.select(groupSelect).from(cfopGroups)
    .where(and(
      query ? containsText(cfopGroups.name, query) ?? like(cfopGroups.name, `${escapeLike(query)}%`) : undefined,
      viewerId !== null ? sql`not ${blockedEitherWay(viewerId, sql`${cfopGroups.ownerId}`)}` : undefined,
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
