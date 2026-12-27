import { and, desc, eq, inArray, isNull, ne, notInArray, or, sql } from "drizzle-orm";
import {
  cfopAccounts,
  cfopGroupMembers,
  cfopGroups,
  cfopSocialBlocks,
  cfopSocialFollows,
  cfopSocialFriendRequests,
  cfopSocialFriendships,
  cfopSuggestionDismissals,
  cfopWcaCompetitionLinks,
  cfopWcaCompetitionSyncs,
} from "../../drizzle/schema";
import { WCA_COMPETITION_LINK_LIMIT } from "../../shared/suggestions";
import { requireDb } from "./core";
import { socialPersonSelect, type SocialPerson } from "./social";

export type WcaCompetitionLink = { competitionId: string; name: string; startDate: string };

export async function findWcaCompetitionSync(accountId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopWcaCompetitionSyncs).where(eq(cfopWcaCompetitionSyncs.accountId, accountId)).limit(1))[0] ?? null;
}

/** Thay danh sách giải WCA của một tài khoản bằng danh sách vừa đọc từ WCA. */
export async function saveWcaCompetitionLinks(accountId: number, wcaId: string, links: readonly WcaCompetitionLink[], now = Date.now()) {
  const db = await requireDb();
  const rows = [...new Map(links.map(link => [link.competitionId, link])).values()]
    .slice(0, WCA_COMPETITION_LINK_LIMIT)
    .map(link => ({ accountId, competitionId: link.competitionId.slice(0, 48), name: link.name.slice(0, 128), startDate: link.startDate.slice(0, 10) }));
  await db.transaction(async tx => {
    // The HTTP response may be from a link that was removed or changed while
    // WCA was fetching it. Serialize with account identity updates before
    // deleting or replacing anything; never recreate a revoked snapshot.
    const [account] = await tx.select({ wcaId: cfopAccounts.wcaId, lockedAt: cfopAccounts.lockedAt })
      .from(cfopAccounts).where(eq(cfopAccounts.id, accountId)).for("update");
    if (!account || account.wcaId !== wcaId || account.lockedAt !== null) return;
    await tx.delete(cfopWcaCompetitionLinks).where(eq(cfopWcaCompetitionLinks.accountId, accountId));
    if (rows.length > 0) await tx.insert(cfopWcaCompetitionLinks).values(rows);
    await tx.insert(cfopWcaCompetitionSyncs).values({ accountId, wcaId, syncedAt: now }).onDuplicateKeyUpdate({ set: { wcaId, syncedAt: now } });
  });
}

/** Tài khoản bỏ liên kết WCA thì xoá luôn danh sách giải đã chép. */
export async function clearWcaCompetitionLinks(accountId: number) {
  const db = await requireDb();
  await db.transaction(async tx => {
    const [account] = await tx.select({ wcaId: cfopAccounts.wcaId })
      .from(cfopAccounts).where(eq(cfopAccounts.id, accountId)).for("update");
    if (!account) return; // account deletion cascades to both tables
    const [sync] = await tx.select({ wcaId: cfopWcaCompetitionSyncs.wcaId })
      .from(cfopWcaCompetitionSyncs).where(eq(cfopWcaCompetitionSyncs.accountId, accountId));
    // A delayed unlink cleanup must not erase a fresh copy for a relinked ID.
    if (account.wcaId && sync?.wcaId === account.wcaId) return;
    await tx.delete(cfopWcaCompetitionLinks).where(eq(cfopWcaCompetitionLinks.accountId, accountId));
    await tx.delete(cfopWcaCompetitionSyncs).where(eq(cfopWcaCompetitionSyncs.accountId, accountId));
  });
}

export async function dismissSuggestion(accountId: number, targetId: number) {
  const db = await requireDb();
  await db.insert(cfopSuggestionDismissals).values({ accountId, targetId }).onDuplicateKeyUpdate({ set: { targetId } });
}

/** Những người không nên gợi ý: bạn, đang chờ lời mời, đang theo dõi, chặn nhau hay đã bấm Ẩn. */
export async function suggestionExclusions(accountId: number) {
  const db = await requireDb();
  const [friends, sent, received, following, blocks, dismissed] = await Promise.all([
    db.select({ id: cfopSocialFriendships.friendId }).from(cfopSocialFriendships).where(eq(cfopSocialFriendships.accountId, accountId)),
    db.select({ id: cfopSocialFriendRequests.toId }).from(cfopSocialFriendRequests).where(eq(cfopSocialFriendRequests.fromId, accountId)),
    db.select({ id: cfopSocialFriendRequests.fromId }).from(cfopSocialFriendRequests).where(eq(cfopSocialFriendRequests.toId, accountId)),
    db.select({ id: cfopSocialFollows.followeeId }).from(cfopSocialFollows).where(eq(cfopSocialFollows.followerId, accountId)),
    db.select({ blocker: cfopSocialBlocks.blockerId, blocked: cfopSocialBlocks.blockedId }).from(cfopSocialBlocks)
      .where(or(eq(cfopSocialBlocks.blockerId, accountId), eq(cfopSocialBlocks.blockedId, accountId))),
    db.select({ id: cfopSuggestionDismissals.targetId }).from(cfopSuggestionDismissals).where(eq(cfopSuggestionDismissals.accountId, accountId)),
  ]);
  const ids = new Set<number>([accountId]);
  for (const list of [friends, sent, received, following, dismissed]) for (const row of list) ids.add(row.id);
  for (const row of blocks) ids.add(row.blocker === accountId ? row.blocked : row.blocker);
  return ids;
}

/** Người đã thi (hay đăng ký) cùng giải WCA, mỗi người kèm các giải chung, giải mới nhất trước. */
export async function sharedCompetitionCandidates(accountId: number, limit = 3000) {
  const db = await requireDb();
  // Check the viewer's snapshot as well as the candidate's. Legacy rows from
  // an old link cannot become a matching input during a relink or cleanup.
  const mine = db.select({ id: cfopWcaCompetitionLinks.competitionId }).from(cfopWcaCompetitionLinks)
    .innerJoin(cfopWcaCompetitionSyncs, eq(cfopWcaCompetitionSyncs.accountId, cfopWcaCompetitionLinks.accountId))
    .innerJoin(cfopAccounts, and(eq(cfopAccounts.id, cfopWcaCompetitionLinks.accountId), eq(cfopAccounts.wcaId, cfopWcaCompetitionSyncs.wcaId)))
    .where(and(eq(cfopWcaCompetitionLinks.accountId, accountId), isNull(cfopAccounts.lockedAt)));
  const rows = await db.select({
    accountId: cfopWcaCompetitionLinks.accountId,
    competitionId: cfopWcaCompetitionLinks.competitionId,
    name: cfopWcaCompetitionLinks.name,
    startDate: cfopWcaCompetitionLinks.startDate,
  }).from(cfopWcaCompetitionLinks)
    // Chỉ tính danh sách chép từ đúng WCA ID tài khoản đang liên kết: đổi hay bỏ liên kết thì danh sách cũ không còn tác dụng.
    .innerJoin(cfopWcaCompetitionSyncs, eq(cfopWcaCompetitionSyncs.accountId, cfopWcaCompetitionLinks.accountId))
    .innerJoin(cfopAccounts, and(eq(cfopAccounts.id, cfopWcaCompetitionLinks.accountId), eq(cfopAccounts.wcaId, cfopWcaCompetitionSyncs.wcaId)))
    .where(and(inArray(cfopWcaCompetitionLinks.competitionId, mine), ne(cfopWcaCompetitionLinks.accountId, accountId), isNull(cfopAccounts.lockedAt)))
    .orderBy(desc(cfopWcaCompetitionLinks.startDate))
    .limit(limit);
  const byAccount = new Map<number, WcaCompetitionLink[]>();
  for (const row of rows) {
    const list = byAccount.get(row.accountId) ?? [];
    list.push({ competitionId: row.competitionId, name: row.name, startDate: row.startDate });
    byAccount.set(row.accountId, list);
  }
  return byAccount;
}

/** Người cùng ở trong một nhóm với mình, kèm tên các nhóm chung. */
export async function sharedGroupCandidates(accountId: number, limit = 3000) {
  const db = await requireDb();
  const mine = db.select({ id: cfopGroupMembers.groupId }).from(cfopGroupMembers).where(eq(cfopGroupMembers.accountId, accountId));
  const rows = await db.select({ accountId: cfopGroupMembers.accountId, groupId: cfopGroups.id, name: cfopGroups.name })
    .from(cfopGroupMembers)
    .innerJoin(cfopGroups, eq(cfopGroups.id, cfopGroupMembers.groupId))
    .where(and(inArray(cfopGroupMembers.groupId, mine), ne(cfopGroupMembers.accountId, accountId)))
    .orderBy(desc(cfopGroupMembers.joinedAt))
    .limit(limit);
  const byAccount = new Map<number, { groupId: number; name: string }[]>();
  for (const row of rows) {
    const list = byAccount.get(row.accountId) ?? [];
    list.push({ groupId: row.groupId, name: row.name });
    byAccount.set(row.accountId, list);
  }
  return byAccount;
}

/** Người cùng tỉnh, ai đăng nhập gần đây trước. */
export async function sameProvinceCandidates(accountId: number, province: string, exclude: ReadonlySet<number>, limit = 200) {
  if (!province) return [];
  const db = await requireDb();
  const skip = [...exclude].slice(0, 2000);
  const rows = await db.select({ id: cfopAccounts.id }).from(cfopAccounts)
    .where(and(
      eq(cfopAccounts.province, province),
      eq(cfopAccounts.isPrivate, false),
      isNull(cfopAccounts.lockedAt),
      ne(cfopAccounts.id, accountId),
      skip.length > 0 ? notInArray(cfopAccounts.id, skip) : sql`true`,
    ))
    .orderBy(desc(cfopAccounts.lastSignedIn))
    .limit(limit);
  return rows.map(row => row.id);
}

/** Hồ sơ công khai (tên, ảnh, tỉnh) của những người được gợi ý; tài khoản riêng tư bị bỏ ra. */
export async function suggestionPeople(ids: readonly number[]): Promise<(SocialPerson & { province: string })[]> {
  if (ids.length === 0) return [];
  const db = await requireDb();
  return db.select({ ...socialPersonSelect, province: cfopAccounts.province }).from(cfopAccounts)
    .where(and(inArray(cfopAccounts.id, [...ids]), eq(cfopAccounts.isPrivate, false), isNull(cfopAccounts.lockedAt)));
}
