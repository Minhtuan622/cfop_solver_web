import { and, desc, eq, gte, inArray, isNull, like, or, sql, type SQL } from "drizzle-orm";
import type { AnyMySqlColumn } from "drizzle-orm/mysql-core";
import { cfopAccounts, cfopSocialBlocks, cfopSocialFollows, cfopSocialFriendRequests, cfopSocialFriendships, cfopSocialReports } from "../../drizzle/schema";
import { requireDb } from "./core";
import { lockRankedGuard } from "./rankedGuard";
import { effectiveAvatarUrl } from "./accountSelectors";
import { sessionAccountCache } from "./account";

/** Mỗi danh sách (bạn bè, đang theo dõi, lời mời…) trả tối đa chừng này người. */
export const SOCIAL_LIST_LIMIT = 500;

export type MessagePolicy = "everyone" | "friends" | "nobody";
export type ActivityVisibility = "everyone" | "friends" | "nobody";

export type SocialPrivacy = {
  province: string;
  isPrivate: boolean;
  messagePolicy: MessagePolicy;
  activityVisibility: ActivityVisibility;
  autoPostAchievements: boolean;
};

/** Những gì hiện được về một người trong danh sách: không có email hay thông tin riêng. */
export const socialPersonSelect = {
  id: cfopAccounts.id,
  displayName: cfopAccounts.displayName,
  avatarUrl: effectiveAvatarUrl,
  wcaId: cfopAccounts.wcaId,
  isPrivate: cfopAccounts.isPrivate,
};

export type SocialPerson = {
  id: number;
  displayName: string;
  avatarUrl: string;
  wcaId: string | null;
  isPrivate: boolean;
};

export type SocialRelation = {
  following: boolean;
  followPending: boolean;
  followsYou: boolean;
  friend: boolean;
  requestSent: boolean;
  requestReceived: boolean;
  blockedByMe: boolean;
  blockedByThem: boolean;
};

export const NO_RELATION: SocialRelation = {
  following: false,
  followPending: false,
  followsYou: false,
  friend: false,
  requestSent: false,
  requestReceived: false,
  blockedByMe: false,
  blockedByThem: false,
};

function asPolicy<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export async function findSocialAccount(id: number) {
  const db = await requireDb();
  const row = (await db.select({
    ...socialPersonSelect,
    bio: cfopAccounts.bio,
    province: cfopAccounts.province,
    messagePolicy: cfopAccounts.messagePolicy,
    activityVisibility: cfopAccounts.activityVisibility,
    autoPostAchievements: cfopAccounts.autoPostAchievements,
    createdAt: cfopAccounts.createdAt,
  }).from(cfopAccounts).where(and(eq(cfopAccounts.id, id), isNull(cfopAccounts.lockedAt))).limit(1))[0];
  if (!row) return null;
  return {
    ...row,
    messagePolicy: asPolicy<MessagePolicy>(row.messagePolicy, ["everyone", "friends", "nobody"], "friends"),
    activityVisibility: asPolicy<ActivityVisibility>(row.activityVisibility, ["everyone", "friends", "nobody"], "everyone"),
  };
}

export async function getSocialPrivacy(accountId: number): Promise<SocialPrivacy | null> {
  const account = await findSocialAccount(accountId);
  if (!account) return null;
  return {
    province: account.province,
    isPrivate: account.isPrivate,
    messagePolicy: account.messagePolicy,
    activityVisibility: account.activityVisibility,
    autoPostAchievements: account.autoPostAchievements,
  };
}

/** Bản app cũ chưa gửi autoPostAchievements: bỏ trống thì giữ nguyên giá trị đang có. */
export async function updateSocialPrivacy(accountId: number, patch: Omit<SocialPrivacy, "autoPostAchievements"> & { autoPostAchievements?: boolean }) {
  const db = await requireDb();
  await db.update(cfopAccounts).set({ ...patch, updatedAt: new Date() }).where(eq(cfopAccounts.id, accountId));
  sessionAccountCache.invalidateAccount(accountId);
  // Chuyển sang công khai thì không còn gì để duyệt: mọi yêu cầu theo dõi đang chờ được nhận luôn.
  if (!patch.isPrivate) {
    await db.update(cfopSocialFollows).set({ pending: false })
      .where(and(eq(cfopSocialFollows.followeeId, accountId), eq(cfopSocialFollows.pending, true)));
  }
  return getSocialPrivacy(accountId);
}

/** Quan hệ của một người xem với nhiều người cùng lúc (4 truy vấn cho cả danh sách thay vì 4 truy vấn mỗi người). */
export async function relationsWith(viewerId: number, targetIds: readonly number[]): Promise<Map<number, SocialRelation>> {
  const ids = Array.from(new Set(targetIds.filter(id => id !== viewerId)));
  const relations = new Map<number, SocialRelation>();
  for (const id of ids) relations.set(id, { ...NO_RELATION });
  if (ids.length === 0) return relations;
  const db = await requireDb();
  const [follows, friendships, requests, blocks] = await Promise.all([
    db.select().from(cfopSocialFollows).where(or(
      and(eq(cfopSocialFollows.followerId, viewerId), inArray(cfopSocialFollows.followeeId, ids)),
      and(inArray(cfopSocialFollows.followerId, ids), eq(cfopSocialFollows.followeeId, viewerId)),
    )),
    db.select({ friendId: cfopSocialFriendships.friendId }).from(cfopSocialFriendships)
      .where(and(eq(cfopSocialFriendships.accountId, viewerId), inArray(cfopSocialFriendships.friendId, ids))),
    db.select().from(cfopSocialFriendRequests).where(or(
      and(eq(cfopSocialFriendRequests.fromId, viewerId), inArray(cfopSocialFriendRequests.toId, ids)),
      and(inArray(cfopSocialFriendRequests.fromId, ids), eq(cfopSocialFriendRequests.toId, viewerId)),
    )),
    db.select().from(cfopSocialBlocks).where(or(
      and(eq(cfopSocialBlocks.blockerId, viewerId), inArray(cfopSocialBlocks.blockedId, ids)),
      and(inArray(cfopSocialBlocks.blockerId, ids), eq(cfopSocialBlocks.blockedId, viewerId)),
    )),
  ]);
  for (const row of follows) {
    if (row.followerId === viewerId) {
      const relation = relations.get(row.followeeId);
      if (relation) {
        relation.following = !row.pending;
        relation.followPending = row.pending;
      }
    } else {
      const relation = relations.get(row.followerId);
      if (relation && !row.pending) relation.followsYou = true;
    }
  }
  for (const row of friendships) {
    const relation = relations.get(row.friendId);
    if (relation) relation.friend = true;
  }
  for (const row of requests) {
    if (row.fromId === viewerId) {
      const relation = relations.get(row.toId);
      if (relation) relation.requestSent = true;
    } else {
      const relation = relations.get(row.fromId);
      if (relation) relation.requestReceived = true;
    }
  }
  for (const row of blocks) {
    if (row.blockerId === viewerId) {
      const relation = relations.get(row.blockedId);
      if (relation) relation.blockedByMe = true;
    } else {
      const relation = relations.get(row.blockerId);
      if (relation) relation.blockedByThem = true;
    }
  }
  return relations;
}

export async function relationBetween(viewerId: number, targetId: number): Promise<SocialRelation> {
  if (viewerId === targetId) return NO_RELATION;
  const db = await requireDb();
  const [follows, friendship, requests, blocks] = await Promise.all([
    db.select().from(cfopSocialFollows).where(or(
      and(eq(cfopSocialFollows.followerId, viewerId), eq(cfopSocialFollows.followeeId, targetId)),
      and(eq(cfopSocialFollows.followerId, targetId), eq(cfopSocialFollows.followeeId, viewerId)),
    )),
    db.select({ friendId: cfopSocialFriendships.friendId }).from(cfopSocialFriendships)
      .where(and(eq(cfopSocialFriendships.accountId, viewerId), eq(cfopSocialFriendships.friendId, targetId))).limit(1),
    db.select().from(cfopSocialFriendRequests).where(or(
      and(eq(cfopSocialFriendRequests.fromId, viewerId), eq(cfopSocialFriendRequests.toId, targetId)),
      and(eq(cfopSocialFriendRequests.fromId, targetId), eq(cfopSocialFriendRequests.toId, viewerId)),
    )),
    db.select().from(cfopSocialBlocks).where(or(
      and(eq(cfopSocialBlocks.blockerId, viewerId), eq(cfopSocialBlocks.blockedId, targetId)),
      and(eq(cfopSocialBlocks.blockerId, targetId), eq(cfopSocialBlocks.blockedId, viewerId)),
    )),
  ]);
  const mine = follows.find(row => row.followerId === viewerId);
  const theirs = follows.find(row => row.followerId === targetId);
  return {
    following: Boolean(mine && !mine.pending),
    followPending: Boolean(mine?.pending),
    followsYou: Boolean(theirs && !theirs.pending),
    friend: friendship.length > 0,
    requestSent: requests.some(row => row.fromId === viewerId),
    requestReceived: requests.some(row => row.fromId === targetId),
    blockedByMe: blocks.some(row => row.blockerId === viewerId),
    blockedByThem: blocks.some(row => row.blockerId === targetId),
  };
}

export async function isBlockedEitherWay(a: number, b: number) {
  const db = await requireDb();
  const rows = await db.select({ blockerId: cfopSocialBlocks.blockerId }).from(cfopSocialBlocks).where(or(
    and(eq(cfopSocialBlocks.blockerId, a), eq(cfopSocialBlocks.blockedId, b)),
    and(eq(cfopSocialBlocks.blockerId, b), eq(cfopSocialBlocks.blockedId, a)),
  )).limit(1);
  return rows.length > 0;
}

export async function socialCounts(accountId: number) {
  const db = await requireDb();
  const [followers, following, friends] = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(cfopSocialFollows)
      .where(and(eq(cfopSocialFollows.followeeId, accountId), eq(cfopSocialFollows.pending, false))),
    db.select({ n: sql<number>`count(*)` }).from(cfopSocialFollows)
      .where(and(eq(cfopSocialFollows.followerId, accountId), eq(cfopSocialFollows.pending, false))),
    db.select({ n: sql<number>`count(*)` }).from(cfopSocialFriendships).where(eq(cfopSocialFriendships.accountId, accountId)),
  ]);
  return {
    followers: Number(followers[0]?.n ?? 0),
    following: Number(following[0]?.n ?? 0),
    friends: Number(friends[0]?.n ?? 0),
  };
}

/** Chuỗi người dùng gõ vào LIKE: thoát % và _ để chúng là chữ thường. */
export function likePattern(query: string) {
  return `%${query.replace(/[\\%_]/g, char => `\\${char}`)}%`;
}

export function prefixPattern(query: string) {
  return `${query.replace(/[\\%_]/g, char => `\\${char}`)}%`;
}

/**
 * Cụm từ cho MATCH ... AGAINST (IN BOOLEAN MODE) trên index FULLTEXT ngram: bọc trong ngoặc kép để tìm
 * đúng cả cụm chữ liền nhau. Index ngram cắt chữ thành từng cặp 2 ký tự, nên dưới 2 ký tự (không kể
 * khoảng trắng) thì không tìm được bằng index, trả null để bên gọi chỉ tìm theo đầu tên.
 */
export function fulltextPhrase(query: string) {
  const text = query.replace(/"/g, " ").replace(/\s+/g, " ").trim();
  if (text.replace(/\s/g, "").length < 2) return null;
  return `"${text}"`;
}

/** Điều kiện chữ nằm ở đâu đó trong cột, đi theo index FULLTEXT ngram thay vì LIKE '%...%' quét cả bảng. */
export function containsText(column: AnyMySqlColumn, query: string): SQL | null {
  const phrase = fulltextPhrase(query);
  return phrase ? sql`match(${column}) against (${phrase} in boolean mode)` : null;
}

/**
 * Tìm người theo tên hoặc WCA ID. Lần đầu tìm theo đầu tên (đi theo index displayName), chỉ khi chưa đủ
 * kết quả mới tìm chữ nằm giữa tên qua index FULLTEXT ngram, nên không lượt tìm nào phải quét cả bảng tài khoản.
 */
export async function searchSocialAccounts(query: string, viewerId: number | null, limit = 20) {
  const db = await requireDb();
  const text = query.trim();
  const wcaId = text.toUpperCase();
  // Tài khoản bị khoá không hiện khi tìm.
  const base = [isNull(cfopAccounts.lockedAt)];
  if (viewerId !== null) {
    base.push(sql`${cfopAccounts.id} <> ${viewerId}`);
    // Ai chặn mình hoặc bị mình chặn thì không hiện trong kết quả.
    base.push(sql`NOT EXISTS (SELECT 1 FROM ${cfopSocialBlocks} WHERE (${cfopSocialBlocks.blockerId} = ${viewerId} AND ${cfopSocialBlocks.blockedId} = ${cfopAccounts.id}) OR (${cfopSocialBlocks.blockerId} = ${cfopAccounts.id} AND ${cfopSocialBlocks.blockedId} = ${viewerId}))`);
  }
  const run = (match: SQL | undefined, max: number) => db.select(socialPersonSelect).from(cfopAccounts)
    .where(and(match, ...base)).orderBy(cfopAccounts.displayName).limit(max);
  const byPrefix = /^\d{4}[A-Z]{4}\d{2}$/.test(wcaId)
    ? or(eq(cfopAccounts.wcaId, wcaId), like(cfopAccounts.displayName, prefixPattern(text)))
    : like(cfopAccounts.displayName, prefixPattern(text));
  const first = await run(byPrefix, limit);
  if (first.length >= limit || !text) return first;
  const seen = new Set(first.map(row => row.id));
  const contains = containsText(cfopAccounts.displayName, text);
  if (!contains) return first;
  const more = await run(and(contains, sql`${cfopAccounts.displayName} not like ${prefixPattern(text)}`), limit - first.length);
  return [...first, ...more.filter(row => !seen.has(row.id))];
}

export async function findFollow(followerId: number, followeeId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopSocialFollows)
    .where(and(eq(cfopSocialFollows.followerId, followerId), eq(cfopSocialFollows.followeeId, followeeId))).limit(1))[0] ?? null;
}

export async function saveFollow(followerId: number, followeeId: number, pending: boolean) {
  const db = await requireDb();
  const existing = await findFollow(followerId, followeeId);
  if (existing) {
    // Đã theo dõi thật thì giữ nguyên, không đưa về trạng thái chờ duyệt.
    if (existing.pending && !pending) await db.update(cfopSocialFollows).set({ pending: false })
      .where(and(eq(cfopSocialFollows.followerId, followerId), eq(cfopSocialFollows.followeeId, followeeId)));
    return;
  }
  await db.insert(cfopSocialFollows).values({ followerId, followeeId, pending });
}

export async function deleteFollow(followerId: number, followeeId: number) {
  const db = await requireDb();
  await db.delete(cfopSocialFollows)
    .where(and(eq(cfopSocialFollows.followerId, followerId), eq(cfopSocialFollows.followeeId, followeeId)));
}

export async function approveFollow(followerId: number, followeeId: number) {
  const db = await requireDb();
  await db.update(cfopSocialFollows).set({ pending: false })
    .where(and(eq(cfopSocialFollows.followerId, followerId), eq(cfopSocialFollows.followeeId, followeeId)));
}

export async function findFriendRequest(fromId: number, toId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopSocialFriendRequests)
    .where(and(eq(cfopSocialFriendRequests.fromId, fromId), eq(cfopSocialFriendRequests.toId, toId))).limit(1))[0] ?? null;
}

export async function countOutgoingFriendRequests(fromId: number) {
  const db = await requireDb();
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopSocialFriendRequests).where(eq(cfopSocialFriendRequests.fromId, fromId));
  return Number(rows[0]?.n ?? 0);
}

export async function createFriendRequest(fromId: number, toId: number) {
  const db = await requireDb();
  if (await findFriendRequest(fromId, toId)) return;
  await db.insert(cfopSocialFriendRequests).values({ fromId, toId });
}

export async function deleteFriendRequest(fromId: number, toId: number) {
  const db = await requireDb();
  await db.delete(cfopSocialFriendRequests)
    .where(and(eq(cfopSocialFriendRequests.fromId, fromId), eq(cfopSocialFriendRequests.toId, toId)));
}

export async function areFriends(a: number, b: number) {
  const db = await requireDb();
  const rows = await db.select({ friendId: cfopSocialFriendships.friendId }).from(cfopSocialFriendships)
    .where(and(eq(cfopSocialFriendships.accountId, a), eq(cfopSocialFriendships.friendId, b))).limit(1);
  return rows.length > 0;
}

/** Hai người thành bạn: xóa mọi lời mời giữa hai người, thêm hai dòng bạn bè, và theo dõi chờ duyệt (nếu có) được nhận luôn. */
export async function createFriendship(a: number, b: number) {
  const db = await requireDb();
  await db.transaction(async tx => {
    await tx.delete(cfopSocialFriendRequests).where(or(
      and(eq(cfopSocialFriendRequests.fromId, a), eq(cfopSocialFriendRequests.toId, b)),
      and(eq(cfopSocialFriendRequests.fromId, b), eq(cfopSocialFriendRequests.toId, a)),
    ));
    await tx.insert(cfopSocialFriendships).values([{ accountId: a, friendId: b }, { accountId: b, friendId: a }])
      .onDuplicateKeyUpdate({ set: { friendId: sql`friendId` } });
    await tx.update(cfopSocialFollows).set({ pending: false }).where(or(
      and(eq(cfopSocialFollows.followerId, a), eq(cfopSocialFollows.followeeId, b)),
      and(eq(cfopSocialFollows.followerId, b), eq(cfopSocialFollows.followeeId, a)),
    ));
  });
}

export async function deleteFriendship(a: number, b: number) {
  const db = await requireDb();
  await db.delete(cfopSocialFriendships).where(or(
    and(eq(cfopSocialFriendships.accountId, a), eq(cfopSocialFriendships.friendId, b)),
    and(eq(cfopSocialFriendships.accountId, b), eq(cfopSocialFriendships.friendId, a)),
  ));
}

/** Chặn: cắt mọi quan hệ giữa hai người (theo dõi, bạn bè, lời mời) rồi ghi lại việc chặn. */
export async function blockAccount(blockerId: number, blockedId: number) {
  const db = await requireDb();
  await db.transaction(async tx => {
    // First lock: serialize privacy changes with ranked eligibility/promotion.
    // Existing edge-delete/insert ordering remains unchanged; no added
    // account/room locks or rating provider call. Never reject a privacy block
    // because a ranked hold or ticket exists.
    await lockRankedGuard(tx);
    await tx.delete(cfopSocialFollows).where(or(
      and(eq(cfopSocialFollows.followerId, blockerId), eq(cfopSocialFollows.followeeId, blockedId)),
      and(eq(cfopSocialFollows.followerId, blockedId), eq(cfopSocialFollows.followeeId, blockerId)),
    ));
    await tx.delete(cfopSocialFriendships).where(or(
      and(eq(cfopSocialFriendships.accountId, blockerId), eq(cfopSocialFriendships.friendId, blockedId)),
      and(eq(cfopSocialFriendships.accountId, blockedId), eq(cfopSocialFriendships.friendId, blockerId)),
    ));
    await tx.delete(cfopSocialFriendRequests).where(or(
      and(eq(cfopSocialFriendRequests.fromId, blockerId), eq(cfopSocialFriendRequests.toId, blockedId)),
      and(eq(cfopSocialFriendRequests.fromId, blockedId), eq(cfopSocialFriendRequests.toId, blockerId)),
    ));
    await tx.insert(cfopSocialBlocks).values({ blockerId, blockedId })
      .onDuplicateKeyUpdate({ set: { blockedId: sql`blockedId` } });
  });
}

export async function unblockAccount(blockerId: number, blockedId: number) {
  const db = await requireDb();
  await db.transaction(async tx => {
    await lockRankedGuard(tx);
    await tx.delete(cfopSocialBlocks)
      .where(and(eq(cfopSocialBlocks.blockerId, blockerId), eq(cfopSocialBlocks.blockedId, blockedId)));
  });
}

export async function listBlockedAccounts(blockerId: number): Promise<SocialPerson[]> {
  const db = await requireDb();
  return db.select(socialPersonSelect).from(cfopSocialBlocks)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialBlocks.blockedId))
    .where(eq(cfopSocialBlocks.blockerId, blockerId))
    .orderBy(desc(cfopSocialBlocks.createdAt)).limit(SOCIAL_LIST_LIMIT);
}

/** Id bạn bè (tối đa `limit`), dùng để lọc bảng xếp hạng theo bạn bè mà không kéo cả hồ sơ. */
export async function listFriendIds(accountId: number, limit = 1_000): Promise<number[]> {
  const db = await requireDb();
  const rows = await db.select({ friendId: cfopSocialFriendships.friendId }).from(cfopSocialFriendships)
    .where(eq(cfopSocialFriendships.accountId, accountId)).limit(limit);
  return rows.map(row => row.friendId);
}

export async function listFriends(accountId: number): Promise<SocialPerson[]> {
  const db = await requireDb();
  return db.select(socialPersonSelect).from(cfopSocialFriendships)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFriendships.friendId))
    .where(eq(cfopSocialFriendships.accountId, accountId))
    .orderBy(cfopAccounts.displayName).limit(SOCIAL_LIST_LIMIT);
}

export async function listFollowing(accountId: number): Promise<SocialPerson[]> {
  const db = await requireDb();
  return db.select(socialPersonSelect).from(cfopSocialFollows)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFollows.followeeId))
    .where(and(eq(cfopSocialFollows.followerId, accountId), eq(cfopSocialFollows.pending, false)))
    .orderBy(cfopAccounts.displayName).limit(SOCIAL_LIST_LIMIT);
}

export async function listFollowers(accountId: number): Promise<SocialPerson[]> {
  const db = await requireDb();
  return db.select(socialPersonSelect).from(cfopSocialFollows)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFollows.followerId))
    .where(and(eq(cfopSocialFollows.followeeId, accountId), eq(cfopSocialFollows.pending, false)))
    .orderBy(cfopAccounts.displayName).limit(SOCIAL_LIST_LIMIT);
}

export async function listPendingFollowRequests(accountId: number): Promise<SocialPerson[]> {
  const db = await requireDb();
  return db.select(socialPersonSelect).from(cfopSocialFollows)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFollows.followerId))
    .where(and(eq(cfopSocialFollows.followeeId, accountId), eq(cfopSocialFollows.pending, true)))
    .orderBy(desc(cfopSocialFollows.createdAt)).limit(SOCIAL_LIST_LIMIT);
}

export async function listIncomingFriendRequests(accountId: number): Promise<SocialPerson[]> {
  const db = await requireDb();
  return db.select(socialPersonSelect).from(cfopSocialFriendRequests)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFriendRequests.fromId))
    .where(eq(cfopSocialFriendRequests.toId, accountId))
    .orderBy(desc(cfopSocialFriendRequests.createdAt)).limit(SOCIAL_LIST_LIMIT);
}

export async function listOutgoingFriendRequests(accountId: number): Promise<SocialPerson[]> {
  const db = await requireDb();
  return db.select(socialPersonSelect).from(cfopSocialFriendRequests)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFriendRequests.toId))
    .where(eq(cfopSocialFriendRequests.fromId, accountId))
    .orderBy(desc(cfopSocialFriendRequests.createdAt)).limit(SOCIAL_LIST_LIMIT);
}

/** Số người mà `accountId` và từng người trong `others` cùng là bạn. */
export async function mutualFriendCounts(accountId: number, others: number[]) {
  if (others.length === 0) return new Map<number, number>();
  const db = await requireDb();
  const mine = db.select({ friendId: cfopSocialFriendships.friendId }).from(cfopSocialFriendships)
    .where(eq(cfopSocialFriendships.accountId, accountId));
  const rows = await db.select({ accountId: cfopSocialFriendships.accountId, n: sql<number>`count(*)` })
    .from(cfopSocialFriendships)
    .where(and(inArray(cfopSocialFriendships.accountId, others), inArray(cfopSocialFriendships.friendId, mine)))
    .groupBy(cfopSocialFriendships.accountId);
  return new Map(rows.map(row => [row.accountId, Number(row.n)]));
}

export type ReportTargetType = "account" | "post" | "comment" | "group" | "message" | "algorithm" | "roomMessage";

export async function findOpenReport(reporterId: number, targetType: ReportTargetType, targetId: number) {
  const db = await requireDb();
  return (await db.select({ id: cfopSocialReports.id }).from(cfopSocialReports).where(and(
    eq(cfopSocialReports.reporterId, reporterId),
    eq(cfopSocialReports.targetType, targetType),
    eq(cfopSocialReports.targetId, targetId),
    eq(cfopSocialReports.status, "open"),
  )).limit(1))[0] ?? null;
}

export async function countReportsSince(reporterId: number, since: Date) {
  const db = await requireDb();
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopSocialReports)
    .where(and(eq(cfopSocialReports.reporterId, reporterId), gte(cfopSocialReports.createdAt, since)));
  return Number(rows[0]?.n ?? 0);
}

export async function createReport(values: { reporterId: number; targetType: ReportTargetType; targetId: number; reason: string; details: string }) {
  const db = await requireDb();
  await db.insert(cfopSocialReports).values(values);
}

/** Vài người bạn chung giữa hai người (bỏ tài khoản bị khoá), cho trang cá nhân; đếm tổng bằng mutualFriendCounts. */
export async function mutualFriendsPreview(viewerId: number, otherId: number, limit = 3): Promise<SocialPerson[]> {
  const db = await requireDb();
  const theirs = db.select({ friendId: cfopSocialFriendships.friendId }).from(cfopSocialFriendships)
    .where(eq(cfopSocialFriendships.accountId, otherId));
  return db.select(socialPersonSelect).from(cfopSocialFriendships)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFriendships.friendId))
    .where(and(eq(cfopSocialFriendships.accountId, viewerId), inArray(cfopSocialFriendships.friendId, theirs), isNull(cfopAccounts.lockedAt)))
    .orderBy(desc(cfopSocialFriendships.createdAt))
    .limit(limit);
}
