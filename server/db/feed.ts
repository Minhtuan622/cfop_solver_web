import { wcaDiscussionId } from "../../shared/wcaDiscussion";
import { and, desc, eq, gte, inArray, isNotNull, isNull, like, lt, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import type { SubqueryWithSelection } from "drizzle-orm/mysql-core";
import {
  cfopAccounts,
  cfopFeedCommentLikes,
  cfopFeedComments,
  cfopFeedHiddenPosts,
  cfopFeedLikes,
  cfopFeedPollOptions,
  cfopFeedPollVotes,
  cfopFeedPostImages,
  cfopFeedPostTags,
  cfopFeedPosts,
  cfopFeedSaves,
  cfopGroupMembers,
  cfopGroups,
  cfopSocialBlocks,
  cfopSocialFollows,
  cfopSocialFriendships,
} from "../../drizzle/schema";
import type { FeedMention, FeedReaction, FeedReactionCounts, FeedSolveDetails } from "../../shared/feed";
import { isFeedReaction, parseFeedAchievement, parseFeedMentions } from "../../shared/feed";
import { requireDb } from "./core";
import { effectiveAvatarUrl } from "./accountSelectors";
import { likePattern, prefixPattern } from "./social";
import { recountPostComments } from "./counters";

/** Số bài mỗi trang bảng tin. */
export const FEED_PAGE_SIZE = 20;
/** Số bình luận mỗi lần tải. */
export const COMMENT_PAGE_SIZE = 30;

export type FeedPostKind = "pb" | "competition" | "streak" | "solve" | "text" | "share";
export type FeedScope =
  | { kind: "home"; viewerId: number }
  | { kind: "explore"; viewerId: number | null }
  | { kind: "account"; viewerId: number | null; accountId: number }
  | { kind: "group"; viewerId: number | null; groupId: number }
  /** Bài mình đã lưu, ở trang cá nhân hay trong nhóm. */
  | { kind: "saved"; viewerId: number }
  /** Bài có một hashtag, ở trang cá nhân hay trong nhóm mình đọc được. */
  | { kind: "tag"; viewerId: number | null; tag: string }
  /** Một bài, để mở riêng bằng đường dẫn. */
  | { kind: "post"; viewerId: number | null; postId: number }
  /** Nhiều bài theo id (bài gốc của các bài chia sẻ lại), mỗi bài theo quyền xem của người xem. */
  | { kind: "posts"; viewerId: number | null; postIds: readonly number[] }
  /** Bài có chữ cần tìm trong lời nhắn, chỉ trong SEARCH_SCAN_POSTS bài mới nhất (floorId là id nhỏ nhất được xét). */
  | { kind: "search"; viewerId: number | null; query: string; floorId: number };

const authorSelect = {
  id: cfopAccounts.id,
  displayName: cfopAccounts.displayName,
  avatarUrl: effectiveAvatarUrl,
  wcaId: cfopAccounts.wcaId,
  isPrivate: cfopAccounts.isPrivate,
};

export function blockedEitherWay(viewerId: number, authorColumn: SQL | AnyColumn) {
  return sql`exists (select 1 from ${cfopSocialBlocks} where (${cfopSocialBlocks.blockerId} = ${viewerId} and ${cfopSocialBlocks.blockedId} = ${authorColumn}) or (${cfopSocialBlocks.blockerId} = ${authorColumn} and ${cfopSocialBlocks.blockedId} = ${viewerId}))`;
}

function isFriend(viewerId: number) {
  return sql`exists (select 1 from ${cfopSocialFriendships} where ${cfopSocialFriendships.accountId} = ${viewerId} and ${cfopSocialFriendships.friendId} = ${cfopAccounts.id})`;
}

function isApprovedFollower(viewerId: number) {
  return sql`exists (select 1 from ${cfopSocialFollows} where ${cfopSocialFollows.followerId} = ${viewerId} and ${cfopSocialFollows.followeeId} = ${cfopAccounts.id} and ${cfopSocialFollows.pending} = false)`;
}

/**
 * Người xem có thấy hoạt động của tác giả không (cfop_accounts phải có trong câu truy vấn):
 * "nobody" chỉ chính mình; "friends" chỉ bạn bè; "everyone" thì ai cũng thấy, trừ tài khoản riêng tư
 * chỉ cho bạn bè và người theo dõi đã duyệt. Chặn một trong hai chiều thì không thấy gì.
 */
export function activityVisibleTo(viewerId: number | null): SQL {
  const publicActivity = and(eq(cfopAccounts.activityVisibility, "everyone"), eq(cfopAccounts.isPrivate, false))!;
  if (viewerId === null) return publicActivity;
  return or(
    eq(cfopAccounts.id, viewerId),
    and(
      sql`not ${blockedEitherWay(viewerId, cfopAccounts.id)}`,
      or(
        publicActivity,
        and(eq(cfopAccounts.activityVisibility, "everyone"), or(isFriend(viewerId), isApprovedFollower(viewerId))),
        and(eq(cfopAccounts.activityVisibility, "friends"), isFriend(viewerId)),
      ),
    ),
  )!;
}

/**
 * Bài trong nhóm: người chặn nhau không thấy bài của nhau; nhóm mở thì ai cũng đọc được,
 * nhóm cần lời mời thì chỉ thành viên. Bài trong nhóm không theo quyền xem hoạt động của từng người
 * vì người đăng đã chọn đăng vào nhóm.
 */
function groupPostVisibleTo(viewerId: number | null): SQL {
  const open = eq(cfopGroups.joinPolicy, "open");
  if (viewerId === null) return open;
  const member = sql`exists (select 1 from ${cfopGroupMembers} where ${cfopGroupMembers.groupId} = ${cfopFeedPosts.groupId} and ${cfopGroupMembers.accountId} = ${viewerId})`;
  return and(sql`not ${blockedEitherWay(viewerId, cfopAccounts.id)}`, or(open, member))!;
}

/** Tối đa số người lấy bài cho bảng tin của một người (mình, bạn bè và người mình theo dõi). */
export const HOME_AUTHOR_LIMIT = 5000;

/**
 * Id những người có bài hiện ở bảng tin của người xem: chính mình, bạn bè và người mình theo dõi đã duyệt.
 * Đọc theo khóa chính của hai bảng quan hệ rồi lọc bài bằng accountId IN (...), để MySQL đi theo index
 * (accountId, id) thay vì chạy hai câu exists cho từng bài khi quét ngược cả bảng bài.
 */
export async function homeFeedAuthorIds(viewerId: number) {
  const db = await requireDb();
  const [friends, following] = await Promise.all([
    db.select({ id: cfopSocialFriendships.friendId }).from(cfopSocialFriendships)
      .where(eq(cfopSocialFriendships.accountId, viewerId)).limit(HOME_AUTHOR_LIMIT),
    db.select({ id: cfopSocialFollows.followeeId }).from(cfopSocialFollows)
      .where(and(eq(cfopSocialFollows.followerId, viewerId), eq(cfopSocialFollows.pending, false))).limit(HOME_AUTHOR_LIMIT),
  ]);
  return [...new Set([viewerId, ...friends.map(row => row.id), ...following.map(row => row.id)])].slice(0, HOME_AUTHOR_LIMIT);
}

/** Tối đa số nhóm lấy bài cho bảng tin của một người. */
export const HOME_GROUP_LIMIT = 500;

/** Id các nhóm người xem đang ở, để bài trong nhóm cũng hiện ở bảng tin của họ (đọc theo index accountId của bảng thành viên). */
export async function homeFeedGroupIds(viewerId: number) {
  const db = await requireDb();
  const rows = await db.select({ id: cfopGroupMembers.groupId }).from(cfopGroupMembers)
    .where(eq(cfopGroupMembers.accountId, viewerId)).limit(HOME_GROUP_LIMIT);
  return rows.map(row => row.id);
}

type HomeSources = { authors: readonly number[]; groups: readonly number[] };

/** Bài mở được ở bất cứ đâu: bài trang cá nhân theo quyền xem hoạt động, bài trong nhóm theo quyền đọc nhóm. */
function anyPostVisibleTo(viewerId: number | null): SQL {
  return or(
    and(isNull(cfopFeedPosts.groupId), activityVisibleTo(viewerId)),
    and(isNotNull(cfopFeedPosts.groupId), groupPostVisibleTo(viewerId)),
  )!;
}

function scopeVisibility(scope: FeedScope): SQL {
  if (scope.kind === "group") return groupPostVisibleTo(scope.viewerId);
  if (scope.kind === "saved" || scope.kind === "tag" || scope.kind === "post" || scope.kind === "posts" || scope.kind === "search" || scope.kind === "home")
    return anyPostVisibleTo(scope.viewerId);
  return activityVisibleTo(scope.viewerId);
}

/** Bài người xem đã ẩn không hiện ở các bảng tin, nhưng vẫn mở được bằng đường dẫn và ở mục Đã lưu. */
function notHiddenBy(scope: FeedScope): SQL | undefined {
  if (scope.viewerId === null || scope.kind === "saved" || scope.kind === "post" || scope.kind === "posts") return undefined;
  return sql`not exists (select 1 from ${cfopFeedHiddenPosts} where ${cfopFeedHiddenPosts.accountId} = ${scope.viewerId} and ${cfopFeedHiddenPosts.postId} = ${cfopFeedPosts.id})`;
}

function scopeFilter(scope: FeedScope, home: HomeSources): SQL {
  if (scope.kind === "group") return eq(cfopFeedPosts.groupId, scope.groupId);
  if (scope.kind === "post") return eq(cfopFeedPosts.id, scope.postId);
  if (scope.kind === "posts") return scope.postIds.length ? inArray(cfopFeedPosts.id, [...scope.postIds]) : sql`false`;
  if (scope.kind === "search")
    return and(gte(cfopFeedPosts.id, scope.floorId), like(cfopFeedPosts.text, likePattern(scope.query)))!;
  if (scope.kind === "saved")
    return sql`${cfopFeedPosts.id} in (select ${cfopFeedSaves.postId} from ${cfopFeedSaves} where ${cfopFeedSaves.accountId} = ${scope.viewerId})`;
  if (scope.kind === "tag")
    return sql`${cfopFeedPosts.id} in (select ${cfopFeedPostTags.postId} from ${cfopFeedPostTags} where ${cfopFeedPostTags.tag} = ${scope.tag}${wcaDiscussionId(scope.tag) ? sql` and CAST(${cfopFeedPostTags.tag} AS BINARY) = CAST(${scope.tag} AS BINARY)` : sql``})`;
  // Bài trong nhóm hiện ở bảng tin của nhóm, và ở bảng tin của người đang ở trong nhóm đó.
  const personal = isNull(cfopFeedPosts.groupId);
  if (scope.kind === "account") return and(personal, eq(cfopFeedPosts.accountId, scope.accountId))!;
  if (scope.kind === "explore") return and(personal, eq(cfopAccounts.activityVisibility, "everyone"), eq(cfopAccounts.isPrivate, false))!;
  // Bảng tin: bài của mình, của bạn bè và của người mình theo dõi, cùng bài trong các nhóm mình đang ở.
  const people = and(personal, inArray(cfopFeedPosts.accountId, [...home.authors]))!;
  return home.groups.length ? or(people, inArray(cfopFeedPosts.groupId, [...home.groups]))! : people;
}

export type FeedImageRow = { id: number; token: string; width: number; height: number };

export type FeedPostRow = {
  id: number;
  kind: string;
  /** Nhóm của bài; null là bài trên trang cá nhân. */
  groupId: number | null;
  /** Tên nhóm của bài, để bảng tin ghi bài đăng trong nhóm nào. */
  group: { id: number; name: string } | null;
  details: unknown;
  text: string;
  createdAt: Date;
  editedAt: Date | null;
  images: FeedImageRow[];
  author: { id: number; displayName: string; avatarUrl: string; wcaId: string | null; isPrivate: boolean };
  reactions: FeedReactionCounts;
  commentCount: number;
  myReaction: FeedReaction | null;
  poll: FeedPollRow | null;
  /** Người xem đã lưu bài này. */
  saved: boolean;
  /** Người được nhắc tên trong lời nhắn. */
  mentions: FeedMention[];
  /** Số bình luận có lần giải cùng scramble; chỉ đếm ở bài lần giải. */
  solveReplies: number;
};

export type FeedPollRow = {
  options: { id: number; label: string; votes: number }[];
  totalVotes: number;
  myOptionId: number | null;
};

/** Điều kiện chung của một bảng tin: bài còn hiện, đúng phạm vi và người xem được thấy. */
async function feedWhere(scope: FeedScope) {
  const [authors, groups] = scope.kind === "home"
    ? await Promise.all([homeFeedAuthorIds(scope.viewerId), homeFeedGroupIds(scope.viewerId)])
    : [[], []];
  return [
    isNull(cfopFeedPosts.hiddenAt),
    isNull(cfopAccounts.lockedAt),
    scopeFilter(scope, { authors, groups }),
    scopeVisibility(scope),
    notHiddenBy(scope),
  ];
}

/** Id bài mới nhất của một bảng tin, để trang đang mở biết có bài mới mà không phải tải lại cả trang bài. */
export async function findNewestFeedPostId(scope: FeedScope) {
  const db = await requireDb();
  const row = (await db.select({ id: cfopFeedPosts.id }).from(cfopFeedPosts)
    .innerJoin(cfopAccounts, eq(cfopFeedPosts.accountId, cfopAccounts.id))
    .leftJoin(cfopGroups, eq(cfopGroups.id, cfopFeedPosts.groupId))
    .where(and(...await feedWhere(scope)))
    .orderBy(desc(cfopFeedPosts.id))
    .limit(1))[0];
  return row?.id ?? null;
}

export async function listFeedPosts(scope: FeedScope, cursor: number | null, limit = FEED_PAGE_SIZE): Promise<FeedPostRow[]> {
  const db = await requireDb();
  const viewerId = scope.viewerId;
  const rows = await db.select({
    id: cfopFeedPosts.id,
    kind: cfopFeedPosts.kind,
    groupId: cfopFeedPosts.groupId,
    groupName: cfopGroups.name,
    details: cfopFeedPosts.details,
    text: cfopFeedPosts.text,
    mentions: cfopFeedPosts.mentions,
    createdAt: cfopFeedPosts.createdAt,
    editedAt: cfopFeedPosts.editedAt,
    author: authorSelect,
    likeCount: cfopFeedPosts.likeCount,
    hahaCount: cfopFeedPosts.hahaCount,
    wowCount: cfopFeedPosts.wowCount,
    commentCount: cfopFeedPosts.commentCount,
  })
    .from(cfopFeedPosts)
    .innerJoin(cfopAccounts, eq(cfopFeedPosts.accountId, cfopAccounts.id))
    .leftJoin(cfopGroups, eq(cfopGroups.id, cfopFeedPosts.groupId))
    .where(and(
      ...await feedWhere(scope),
      cursor !== null ? lt(cfopFeedPosts.id, cursor) : undefined,
    ))
    .orderBy(desc(cfopFeedPosts.id))
    .limit(limit);
  // Ảnh, cảm xúc của người xem và bình chọn lấy gộp một lần cho cả trang, không truy vấn từng bài.
  const ids = rows.map(row => row.id);
  const [images, mine, polls, saved, solveReplies] = await Promise.all([
    listFeedImages(ids),
    listMyReactions(ids, viewerId),
    listFeedPolls(ids, viewerId),
    listMySaves(ids, viewerId),
    countSolveReplies(rows.filter(row => row.kind === "solve").map(row => row.id)),
  ]);
  return rows.map(({ likeCount, hahaCount, wowCount, groupName, ...row }) => ({
    ...row,
    group: row.groupId !== null && groupName ? { id: row.groupId, name: groupName } : null,
    mentions: parseFeedMentions(row.mentions),
    images: images.get(row.id) ?? [],
    reactions: { like: Math.max(0, likeCount), haha: Math.max(0, hahaCount), wow: Math.max(0, wowCount) },
    commentCount: Number(row.commentCount),
    myReaction: mine.get(row.id) ?? null,
    poll: polls.get(row.id) ?? null,
    saved: saved.has(row.id),
    solveReplies: solveReplies.get(row.id) ?? 0,
  }));
}

/** Một lần giải gửi dưới bài, đọc lại từ cột solve; dữ liệu hỏng thì coi như bình luận thường. */
function parseReplySolve(value: unknown): FeedSolveDetails | null {
  const achievement = parseFeedAchievement("solve", value);
  if (achievement.kind !== "solve") return null;
  const { kind: _kind, ...solve } = achievement;
  return solve;
}

/** Số lần giải gửi dưới mỗi bài, một truy vấn cho cả trang. */
export async function countSolveReplies(postIds: readonly number[]) {
  const counts = new Map<number, number>();
  if (!postIds.length) return counts;
  const db = await requireDb();
  const rows = await db.select({ postId: cfopFeedComments.postId, n: sql<number>`count(*)` }).from(cfopFeedComments)
    .where(and(inArray(cfopFeedComments.postId, [...postIds]), isNotNull(cfopFeedComments.solve), isNull(cfopFeedComments.hiddenAt)))
    .groupBy(cfopFeedComments.postId);
  for (const row of rows) counts.set(row.postId, Number(row.n));
  return counts;
}

/** Số lần giải tối đa đọc để xếp bảng của một bài. */
export const SOLVE_REPLIES_SCAN = 500;

/** Các lần giải gửi dưới một bài, theo cùng quyền xem như bình luận. */
export async function listSolveReplies(postId: number, viewerId: number | null) {
  const db = await requireDb();
  const rows = await db.select({
    accountId: cfopFeedComments.accountId,
    solve: cfopFeedComments.solve,
    author: authorSelect,
  })
    .from(cfopFeedComments)
    .innerJoin(cfopAccounts, eq(cfopFeedComments.accountId, cfopAccounts.id))
    .where(and(
      eq(cfopFeedComments.postId, postId),
      isNotNull(cfopFeedComments.solve),
      isNull(cfopFeedComments.hiddenAt),
      isNull(cfopAccounts.lockedAt),
      viewerId !== null ? sql`not ${blockedEitherWay(viewerId, cfopAccounts.id)}` : undefined,
    ))
    .orderBy(cfopFeedComments.id)
    .limit(SOLVE_REPLIES_SCAN);
  return rows.flatMap(row => {
    const solve = parseReplySolve(row.solve);
    return solve ? [{ accountId: row.accountId, author: row.author, solve }] : [];
  });
}

/**
 * Tìm chữ chỉ xét chừng này bài mới nhất: LIKE có ký tự đại diện ở đầu không dùng được index, nên giới hạn số dòng phải đọc
 * để một lần tìm không quét cả bảng bài khi bảng lớn.
 */
export const SEARCH_SCAN_POSTS = 20_000;

/** Id nhỏ nhất trong SEARCH_SCAN_POSTS bài mới nhất (đọc theo khoá chính, không quét bảng). */
export async function searchFloorPostId() {
  const db = await requireDb();
  const [row] = await db.select({ maxId: sql<number | null>`max(${cfopFeedPosts.id})` }).from(cfopFeedPosts);
  return Math.max(0, Number(row?.maxId ?? 0) - SEARCH_SCAN_POSTS);
}

/** Bài nào trong danh sách người xem đã lưu. */
export async function listMySaves(postIds: readonly number[], viewerId: number | null) {
  if (!postIds.length || viewerId === null) return new Set<number>();
  const db = await requireDb();
  const rows = await db.select({ postId: cfopFeedSaves.postId }).from(cfopFeedSaves)
    .where(and(eq(cfopFeedSaves.accountId, viewerId), inArray(cfopFeedSaves.postId, [...postIds])));
  return new Set(rows.map(row => row.postId));
}

export async function setFeedSave(accountId: number, postId: number, saved: boolean) {
  const db = await requireDb();
  if (saved) await db.insert(cfopFeedSaves).values({ accountId, postId }).onDuplicateKeyUpdate({ set: { postId } });
  else await db.delete(cfopFeedSaves).where(and(eq(cfopFeedSaves.accountId, accountId), eq(cfopFeedSaves.postId, postId)));
}

export async function setFeedHidden(accountId: number, postId: number, hidden: boolean) {
  const db = await requireDb();
  if (hidden) await db.insert(cfopFeedHiddenPosts).values({ accountId, postId }).onDuplicateKeyUpdate({ set: { postId } });
  else await db.delete(cfopFeedHiddenPosts).where(and(eq(cfopFeedHiddenPosts.accountId, accountId), eq(cfopFeedHiddenPosts.postId, postId)));
}

/** Số dòng hashtag mới nhất được đếm khi tìm hashtag thịnh hành, để câu truy vấn không lớn theo cả bảng. */
export const TRENDING_TAG_SCAN = 5000;
/** Số dòng hashtag tối đa được đếm cho mỗi lần gợi ý theo chữ đang gõ. */
export const TAG_SUGGEST_SCAN = 500;

export type FeedTagCount = { tag: string; posts: number };

/**
 * Hashtag dùng nhiều nhất trong các bài công khai gần đây. Chỉ đếm bài ai cũng đọc được
 * (trang cá nhân công khai hay nhóm mở) để tên hashtag trong bài riêng tư không lộ ra.
 * Đọc ngược theo index postId và dừng ở TRENDING_TAG_SCAN dòng, nên không quét cả bảng.
 */
export async function listTrendingTags(since: Date, limit: number): Promise<FeedTagCount[]> {
  const db = await requireDb();
  const recent = db.select({ tag: cfopFeedPostTags.tag, postId: cfopFeedPostTags.postId }).from(cfopFeedPostTags)
    .orderBy(desc(cfopFeedPostTags.postId)).limit(TRENDING_TAG_SCAN).as("tag_rows");
  return countPublicTags(recent, gte(cfopFeedPosts.createdAt, since), limit);
}

/** Hashtag công khai bắt đầu bằng chữ đang gõ, dùng nhiều nhất trước. */
export async function suggestFeedTags(prefix: string, limit: number): Promise<FeedTagCount[]> {
  const db = await requireDb();
  const matching = db.select({ tag: cfopFeedPostTags.tag, postId: cfopFeedPostTags.postId }).from(cfopFeedPostTags)
    .where(like(cfopFeedPostTags.tag, prefixPattern(prefix))).limit(TAG_SUGGEST_SCAN).as("tag_rows");
  return countPublicTags(matching, undefined, limit);
}

async function countPublicTags(rows: TagRowsSubquery, extra: SQL | undefined, limit: number): Promise<FeedTagCount[]> {
  const db = await requireDb();
  const uses = sql<number>`count(*)`;
  const result = await db.select({ tag: rows.tag, posts: uses }).from(rows)
    .innerJoin(cfopFeedPosts, eq(cfopFeedPosts.id, rows.postId))
    .innerJoin(cfopAccounts, eq(cfopFeedPosts.accountId, cfopAccounts.id))
    .leftJoin(cfopGroups, eq(cfopGroups.id, cfopFeedPosts.groupId))
    .where(and(isNull(cfopFeedPosts.hiddenAt), isNull(cfopAccounts.lockedAt), anyPostVisibleTo(null), extra))
    .groupBy(rows.tag)
    .orderBy(desc(uses), rows.tag)
    .limit(limit);
  return result.map(row => ({ tag: row.tag, posts: Number(row.posts) }));
}

type TagRowsSubquery = SubqueryWithSelection<{ tag: typeof cfopFeedPostTags.tag; postId: typeof cfopFeedPostTags.postId }, "tag_rows">;

/** Ghi lại hashtag của một bài sau khi đăng hay sửa lời nhắn. */
export async function replaceFeedTags(postId: number, tags: readonly string[]) {
  const db = await requireDb();
  await db.transaction(async tx => {
    await tx.delete(cfopFeedPostTags).where(eq(cfopFeedPostTags.postId, postId));
    if (tags.length) await tx.insert(cfopFeedPostTags).values(tags.map(tag => ({ tag, postId })));
  });
}

/** Cảm xúc người xem đã thả cho từng bài trong danh sách. */
export async function listMyReactions(postIds: readonly number[], viewerId: number | null) {
  const byPost = new Map<number, FeedReaction>();
  if (!postIds.length || viewerId === null) return byPost;
  const db = await requireDb();
  const rows = await db.select({ postId: cfopFeedLikes.postId, reaction: cfopFeedLikes.reaction }).from(cfopFeedLikes)
    .where(and(eq(cfopFeedLikes.accountId, viewerId), inArray(cfopFeedLikes.postId, [...postIds])));
  for (const row of rows) byPost.set(row.postId, isFeedReaction(row.reaction) ? row.reaction : "like");
  return byPost;
}

/** Bình chọn của nhiều bài, kèm lựa chọn của người xem; bài không có bình chọn thì không có trong Map. */
export async function listFeedPolls(postIds: readonly number[], viewerId: number | null) {
  const byPost = new Map<number, FeedPollRow>();
  if (!postIds.length) return byPost;
  const db = await requireDb();
  const [options, votes] = await Promise.all([
    db.select({ id: cfopFeedPollOptions.id, postId: cfopFeedPollOptions.postId, label: cfopFeedPollOptions.label, votes: cfopFeedPollOptions.voteCount })
      .from(cfopFeedPollOptions)
      .where(inArray(cfopFeedPollOptions.postId, [...postIds]))
      .orderBy(cfopFeedPollOptions.postId, cfopFeedPollOptions.position),
    viewerId === null ? Promise.resolve([] as { postId: number; optionId: number }[]) :
      db.select({ postId: cfopFeedPollVotes.postId, optionId: cfopFeedPollVotes.optionId }).from(cfopFeedPollVotes)
        .where(and(eq(cfopFeedPollVotes.accountId, viewerId), inArray(cfopFeedPollVotes.postId, [...postIds]))),
  ]);
  for (const { postId, ...option } of options) {
    const poll = byPost.get(postId) ?? { options: [], totalVotes: 0, myOptionId: null };
    const votesFor = Math.max(0, option.votes);
    poll.options.push({ ...option, votes: votesFor });
    poll.totalVotes += votesFor;
    byPost.set(postId, poll);
  }
  for (const vote of votes) {
    const poll = byPost.get(vote.postId);
    if (poll) poll.myOptionId = vote.optionId;
  }
  return byPost;
}

export async function insertFeedPoll(postId: number, labels: readonly string[]) {
  const db = await requireDb();
  await db.insert(cfopFeedPollOptions).values(labels.map((label, position) => ({ postId, position, label })));
}

/**
 * Chọn, đổi hoặc bỏ phiếu (optionId null). Đếm phiếu cộng trừ ngay trên dòng lựa chọn trong cùng giao dịch,
 * nên bảng tin không phải đếm lại cfop_feed_poll_votes. Trả về bình chọn sau khi đổi.
 */
export async function voteFeedPoll(postId: number, accountId: number, optionId: number | null) {
  const db = await requireDb();
  await db.transaction(async tx => {
    const previous = (await tx.select({ optionId: cfopFeedPollVotes.optionId }).from(cfopFeedPollVotes)
      .where(and(eq(cfopFeedPollVotes.postId, postId), eq(cfopFeedPollVotes.accountId, accountId))).for("update").limit(1))[0]?.optionId ?? null;
    if (previous === optionId) return;
    if (previous !== null)
      await tx.update(cfopFeedPollOptions).set({ voteCount: sql`greatest(${cfopFeedPollOptions.voteCount} - 1, 0)` }).where(eq(cfopFeedPollOptions.id, previous));
    if (optionId === null) {
      await tx.delete(cfopFeedPollVotes).where(and(eq(cfopFeedPollVotes.postId, postId), eq(cfopFeedPollVotes.accountId, accountId)));
      return;
    }
    await tx.insert(cfopFeedPollVotes).values({ postId, accountId, optionId }).onDuplicateKeyUpdate({ set: { optionId, createdAt: new Date() } });
    await tx.update(cfopFeedPollOptions).set({ voteCount: sql`${cfopFeedPollOptions.voteCount} + 1` }).where(eq(cfopFeedPollOptions.id, optionId));
  });
  return (await listFeedPolls([postId], accountId)).get(postId) ?? null;
}

/** Ảnh của nhiều bài, theo thứ tự đã đính kèm (không kèm dữ liệu ảnh). */
export async function listFeedImages(postIds: readonly number[]) {
  const byPost = new Map<number, FeedImageRow[]>();
  if (!postIds.length) return byPost;
  const db = await requireDb();
  const rows = await db.select({
    id: cfopFeedPostImages.id,
    postId: cfopFeedPostImages.postId,
    token: cfopFeedPostImages.token,
    width: cfopFeedPostImages.width,
    height: cfopFeedPostImages.height,
  }).from(cfopFeedPostImages)
    .where(inArray(cfopFeedPostImages.postId, [...postIds]))
    .orderBy(cfopFeedPostImages.postId, cfopFeedPostImages.position, cfopFeedPostImages.id);
  for (const { postId, ...image } of rows) {
    const list = byPost.get(postId) ?? [];
    list.push(image);
    byPost.set(postId, list);
  }
  return byPost;
}

export type NewFeedImage = { token: string; image: string; width: number; height: number };

/**
 * Đặt lại ảnh của một bài: giữ các ảnh cũ có id trong keepIds (theo đúng thứ tự đó), xoá ảnh cũ còn lại,
 * rồi thêm ảnh mới vào sau.
 */
export async function replaceFeedImages(postId: number, keepIds: readonly number[], added: readonly NewFeedImage[]) {
  const db = await requireDb();
  await db.transaction(async tx => {
    const existing = await tx.select({ id: cfopFeedPostImages.id }).from(cfopFeedPostImages).where(eq(cfopFeedPostImages.postId, postId));
    const keep = keepIds.filter(id => existing.some(row => row.id === id));
    const drop = existing.map(row => row.id).filter(id => !keep.includes(id));
    if (drop.length) await tx.delete(cfopFeedPostImages).where(inArray(cfopFeedPostImages.id, drop));
    for (const [position, id] of keep.entries())
      await tx.update(cfopFeedPostImages).set({ position }).where(eq(cfopFeedPostImages.id, id));
    if (added.length)
      await tx.insert(cfopFeedPostImages).values(added.map((image, index) => ({ postId, position: keep.length + index, ...image })));
  });
}

/**
 * Ảnh để phục vụ qua /api/feed-image; null khi người xem (null là khách) không đọc được bài của ảnh:
 * bài bị ẩn, tác giả bị khoá, hay quyền xem hoạt động và quyền đọc nhóm không cho phép.
 */
export async function findFeedImageForServing(token: string, viewerId: number | null) {
  const db = await requireDb();
  return (await db.select({ image: cfopFeedPostImages.image })
    .from(cfopFeedPostImages)
    .innerJoin(cfopFeedPosts, eq(cfopFeedPosts.id, cfopFeedPostImages.postId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopFeedPosts.accountId))
    .leftJoin(cfopGroups, eq(cfopGroups.id, cfopFeedPosts.groupId))
    .where(and(
      eq(cfopFeedPostImages.token, token),
      isNull(cfopFeedPosts.hiddenAt),
      isNull(cfopAccounts.lockedAt),
      anyPostVisibleTo(viewerId),
    ))
    .limit(1))[0] ?? null;
}

export async function updateFeedPostText(postId: number, text: string) {
  const db = await requireDb();
  await db.update(cfopFeedPosts).set({ text, editedAt: new Date() }).where(eq(cfopFeedPosts.id, postId));
}

export async function setFeedPostMentions(postId: number, mentions: readonly FeedMention[]) {
  const db = await requireDb();
  await db.update(cfopFeedPosts).set({ mentions: mentions.length ? mentions : null }).where(eq(cfopFeedPosts.id, postId));
}

export async function updateFeedComment(commentId: number, content: string, mentions: readonly FeedMention[] = []) {
  const db = await requireDb();
  await db.update(cfopFeedComments).set({ content, mentions: mentions.length ? mentions : null, editedAt: new Date() }).where(eq(cfopFeedComments.id, commentId));
}

/** Một bài nếu người xem được thấy nó, kèm tác giả; null nếu không có hoặc không được thấy. */
export async function findVisibleFeedPost(postId: number, viewerId: number | null) {
  const db = await requireDb();
  const row = (await db.select({ id: cfopFeedPosts.id, accountId: cfopFeedPosts.accountId, groupId: cfopFeedPosts.groupId })
    .from(cfopFeedPosts)
    .innerJoin(cfopAccounts, eq(cfopFeedPosts.accountId, cfopAccounts.id))
    .leftJoin(cfopGroups, eq(cfopGroups.id, cfopFeedPosts.groupId))
    .where(and(
      eq(cfopFeedPosts.id, postId),
      isNull(cfopFeedPosts.hiddenAt),
      isNull(cfopAccounts.lockedAt),
      or(
        and(isNull(cfopFeedPosts.groupId), activityVisibleTo(viewerId)),
        and(isNotNull(cfopFeedPosts.groupId), groupPostVisibleTo(viewerId)),
      ),
    ))
    .limit(1))[0];
  return row ?? null;
}

export async function findFeedPost(postId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopFeedPosts).where(eq(cfopFeedPosts.id, postId)).limit(1))[0] ?? null;
}

/** Thêm bài; trả về id, hoặc null khi thành tích này đã được đăng (trùng dedupeKey). */
export async function insertFeedPost(values: { accountId: number; kind: FeedPostKind; details: unknown; text: string; dedupeKey: string | null; groupId?: number | null }) {
  const db = await requireDb();
  if (values.dedupeKey) {
    const existing = await db.select({ id: cfopFeedPosts.id }).from(cfopFeedPosts)
      .where(and(eq(cfopFeedPosts.accountId, values.accountId), eq(cfopFeedPosts.dedupeKey, values.dedupeKey))).limit(1);
    if (existing.length) return null;
  }
  try {
    const [result] = await db.insert(cfopFeedPosts).values(values);
    return Number(result.insertId);
  } catch (error) {
    // Hai lần đăng cùng lúc một thành tích: ràng buộc duy nhất chỉ cho lần đầu.
    if (values.dedupeKey && String((error as { code?: string }).code ?? error).includes("ER_DUP_ENTRY")) return null;
    throw error;
  }
}

export async function deleteFeedPost(postId: number) {
  const db = await requireDb();
  await db.delete(cfopFeedPosts).where(eq(cfopFeedPosts.id, postId));
}

export async function countFeedPostsSince(accountId: number, kind: FeedPostKind | readonly FeedPostKind[], since: Date) {
  const db = await requireDb();
  const kinds = typeof kind === "string" ? [kind] : [...kind];
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopFeedPosts)
    .where(and(eq(cfopFeedPosts.accountId, accountId), inArray(cfopFeedPosts.kind, kinds), sql`${cfopFeedPosts.createdAt} >= ${since}`));
  return Number(rows[0]?.n ?? 0);
}

const REACTION_COLUMN = { like: cfopFeedPosts.likeCount, haha: cfopFeedPosts.hahaCount, wow: cfopFeedPosts.wowCount } as const;
const REACTION_KEY = { like: "likeCount", haha: "hahaCount", wow: "wowCount" } as const;

/**
 * Thả, đổi hoặc bỏ cảm xúc (reaction null). Số đếm trên bài cộng trừ trong cùng giao dịch với dòng cảm xúc,
 * nên bài có nhiều người thả cũng không phải đếm lại. Trả về cảm xúc trước đó và số đếm mới.
 */
export async function setFeedReaction(postId: number, accountId: number, reaction: FeedReaction | null) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const stored = (await tx.select({ reaction: cfopFeedLikes.reaction }).from(cfopFeedLikes)
      .where(and(eq(cfopFeedLikes.postId, postId), eq(cfopFeedLikes.accountId, accountId))).for("update").limit(1))[0]?.reaction;
    const previous: FeedReaction | null = stored === undefined ? null : isFeedReaction(stored) ? stored : "like";
    if (previous !== reaction) {
      if (reaction === null) await tx.delete(cfopFeedLikes).where(and(eq(cfopFeedLikes.postId, postId), eq(cfopFeedLikes.accountId, accountId)));
      else await tx.insert(cfopFeedLikes).values({ postId, accountId, reaction }).onDuplicateKeyUpdate({ set: { reaction } });
      const set: Record<string, SQL> = {};
      if (previous) set[REACTION_KEY[previous]] = sql`greatest(${REACTION_COLUMN[previous]} - 1, 0)`;
      if (reaction) set[REACTION_KEY[reaction]] = sql`${REACTION_COLUMN[reaction]} + 1`;
      await tx.update(cfopFeedPosts).set(set).where(eq(cfopFeedPosts.id, postId));
    }
    const counts = (await tx.select({ like: cfopFeedPosts.likeCount, haha: cfopFeedPosts.hahaCount, wow: cfopFeedPosts.wowCount })
      .from(cfopFeedPosts).where(eq(cfopFeedPosts.id, postId)).limit(1))[0] ?? { like: 0, haha: 0, wow: 0 };
    return { previous, reactions: counts as FeedReactionCounts };
  });
}

export type FeedCommentRow = {
  id: number;
  postId: number;
  /** Bình luận gốc mà bình luận này trả lời; null là bình luận gốc. */
  parentId: number | null;
  content: string;
  /** Lần giải cùng scramble của bài, nếu bình luận này là một lượt giải cùng. */
  solve: FeedSolveDetails | null;
  mentions: FeedMention[];
  likeCount: number;
  likedByMe: boolean;
  createdAt: Date;
  editedAt: Date | null;
  author: { id: number; displayName: string; avatarUrl: string; wcaId: string | null; isPrivate: boolean };
};

/** Bình luận cũ trước, mới sau; bỏ bình luận đã ẩn và của người chặn hoặc bị người xem chặn. */
export async function listFeedComments(postId: number, viewerId: number | null, afterId: number | null, limit = COMMENT_PAGE_SIZE): Promise<FeedCommentRow[]> {
  const db = await requireDb();
  const rows = await db.select({
    id: cfopFeedComments.id,
    postId: cfopFeedComments.postId,
    parentId: cfopFeedComments.parentId,
    content: cfopFeedComments.content,
    solve: cfopFeedComments.solve,
    mentions: cfopFeedComments.mentions,
    likeCount: cfopFeedComments.likeCount,
    createdAt: cfopFeedComments.createdAt,
    editedAt: cfopFeedComments.editedAt,
    author: authorSelect,
  })
    .from(cfopFeedComments)
    .innerJoin(cfopAccounts, eq(cfopFeedComments.accountId, cfopAccounts.id))
    .where(and(
      eq(cfopFeedComments.postId, postId),
      isNull(cfopFeedComments.hiddenAt),
      isNull(cfopAccounts.lockedAt),
      viewerId !== null ? sql`not ${blockedEitherWay(viewerId, cfopAccounts.id)}` : undefined,
      afterId !== null ? sql`${cfopFeedComments.id} > ${afterId}` : undefined,
    ))
    .orderBy(cfopFeedComments.id)
    .limit(limit);
  const liked = await listMyCommentLikes(rows.map(row => row.id), viewerId);
  return rows.map(row => ({
    ...row,
    solve: parseReplySolve(row.solve),
    mentions: parseFeedMentions(row.mentions),
    likeCount: Math.max(0, row.likeCount),
    likedByMe: liked.has(row.id),
  }));
}

/** Bình luận nào trong danh sách người xem đã thích, đọc theo khoá chính một lần cho cả trang. */
export async function listMyCommentLikes(commentIds: readonly number[], viewerId: number | null) {
  if (!commentIds.length || viewerId === null) return new Set<number>();
  const db = await requireDb();
  const rows = await db.select({ commentId: cfopFeedCommentLikes.commentId }).from(cfopFeedCommentLikes)
    .where(and(eq(cfopFeedCommentLikes.accountId, viewerId), inArray(cfopFeedCommentLikes.commentId, [...commentIds])));
  return new Set(rows.map(row => row.commentId));
}

/** Thích hay bỏ thích một bình luận; bộ đếm chỉ đổi khi trạng thái đổi thật. Trả về số lượt thích mới. */
export async function setCommentLike(commentId: number, accountId: number, liked: boolean) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const where = and(eq(cfopFeedCommentLikes.commentId, commentId), eq(cfopFeedCommentLikes.accountId, accountId));
    const had = (await tx.select({ commentId: cfopFeedCommentLikes.commentId }).from(cfopFeedCommentLikes).where(where).for("update").limit(1)).length > 0;
    if (had !== liked) {
      if (liked) await tx.insert(cfopFeedCommentLikes).values({ commentId, accountId }).onDuplicateKeyUpdate({ set: { commentId } });
      else await tx.delete(cfopFeedCommentLikes).where(where);
      await tx.update(cfopFeedComments)
        .set({ likeCount: liked ? sql`${cfopFeedComments.likeCount} + 1` : sql`greatest(${cfopFeedComments.likeCount} - 1, 0)` })
        .where(eq(cfopFeedComments.id, commentId));
    }
    const [row] = await tx.select({ likeCount: cfopFeedComments.likeCount }).from(cfopFeedComments).where(eq(cfopFeedComments.id, commentId)).limit(1);
    return Math.max(0, row?.likeCount ?? 0);
  });
}

/** Ghim (hay bỏ ghim, với null) một bài lên đầu trang cá nhân. */
export async function setPinnedPost(accountId: number, postId: number | null) {
  const db = await requireDb();
  await db.update(cfopAccounts).set({ pinnedPostId: postId }).where(eq(cfopAccounts.id, accountId));
}

export async function findPinnedPostId(accountId: number) {
  const db = await requireDb();
  const [row] = await db.select({ pinnedPostId: cfopAccounts.pinnedPostId }).from(cfopAccounts).where(eq(cfopAccounts.id, accountId)).limit(1);
  return row?.pinnedPostId ?? null;
}

/** Tên hiện tại của những người được nhắc (bỏ tài khoản bị khoá hay không còn). */
export async function findMentionTargets(ids: readonly number[]) {
  if (!ids.length) return [] as FeedMention[];
  const db = await requireDb();
  return db.select({ id: cfopAccounts.id, name: cfopAccounts.displayName }).from(cfopAccounts)
    .where(and(inArray(cfopAccounts.id, [...ids]), isNull(cfopAccounts.lockedAt)));
}

/**
 * Gợi ý khi gõ "@" trong bình luận: bạn bè trước, rồi người mình theo dõi. Chỉ tìm trong hai danh sách này
 * (đi theo khoá chính của bảng bạn bè và theo dõi) nên không phải quét cả bảng tài khoản.
 */
export async function listMentionCandidates(viewerId: number, query: string, limit = 8) {
  const db = await requireDb();
  const name = query.trim() ? like(cfopAccounts.displayName, likePattern(query.trim())) : undefined;
  const base = { id: cfopAccounts.id, displayName: cfopAccounts.displayName, avatarUrl: effectiveAvatarUrl };
  const [friends, following] = await Promise.all([
    db.select(base).from(cfopSocialFriendships)
      .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFriendships.friendId))
      .where(and(eq(cfopSocialFriendships.accountId, viewerId), isNull(cfopAccounts.lockedAt), name))
      .orderBy(cfopAccounts.displayName).limit(limit),
    db.select(base).from(cfopSocialFollows)
      .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialFollows.followeeId))
      .where(and(eq(cfopSocialFollows.followerId, viewerId), eq(cfopSocialFollows.pending, false), isNull(cfopAccounts.lockedAt), name))
      .orderBy(cfopAccounts.displayName).limit(limit),
  ]);
  const seen = new Set<number>();
  return [...friends, ...following].filter(person => !seen.has(person.id) && seen.add(person.id)).slice(0, limit);
}

export async function findFeedComment(commentId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopFeedComments).where(eq(cfopFeedComments.id, commentId)).limit(1))[0] ?? null;
}

export async function insertFeedComment(values: { postId: number; accountId: number; content: string; solve?: FeedSolveDetails | null; mentions?: readonly FeedMention[]; parentId?: number | null }) {
  const db = await requireDb();
  const [result] = await db.insert(cfopFeedComments).values({ ...values, mentions: values.mentions?.length ? values.mentions : null });
  await recountPostComments([values.postId]);
  return Number(result.insertId);
}

export async function deleteFeedComment(commentId: number) {
  const db = await requireDb();
  const [row] = await db.select({ postId: cfopFeedComments.postId }).from(cfopFeedComments).where(eq(cfopFeedComments.id, commentId)).limit(1);
  await db.delete(cfopFeedComments).where(eq(cfopFeedComments.id, commentId));
  if (row) await recountPostComments([row.postId]);
}

export async function countFeedCommentsSince(accountId: number, since: Date) {
  const db = await requireDb();
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopFeedComments)
    .where(and(eq(cfopFeedComments.accountId, accountId), sql`${cfopFeedComments.createdAt} >= ${since}`));
  return Number(rows[0]?.n ?? 0);
}

/** Ai trong danh sách bật tự đăng thành tích. */
export async function accountsWithAutoPost(accountIds: readonly number[]) {
  if (!accountIds.length) return new Set<number>();
  const db = await requireDb();
  const rows = await db.select({ id: cfopAccounts.id }).from(cfopAccounts)
    .where(and(inArray(cfopAccounts.id, [...accountIds]), eq(cfopAccounts.autoPostAchievements, true)));
  return new Set(rows.map(row => row.id));
}

/**
 * Sửa details của bài có dedupeKey trong một giao dịch khoá dòng, để hai lệnh tới cùng lúc không ghi đè nhau.
 * merge trả về null nghĩa là không đổi gì. Trả về true khi bài được cập nhật.
 */
export async function mergeFeedPostDetails(accountId: number, dedupeKey: string, merge: (details: unknown) => unknown) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const row = (await tx.select({ id: cfopFeedPosts.id, details: cfopFeedPosts.details }).from(cfopFeedPosts)
      .where(and(eq(cfopFeedPosts.accountId, accountId), eq(cfopFeedPosts.dedupeKey, dedupeKey))).for("update").limit(1))[0];
    if (!row) return false;
    const next = merge(row.details);
    if (next === null) return false;
    await tx.update(cfopFeedPosts).set({ details: next }).where(eq(cfopFeedPosts.id, row.id));
    return true;
  });
}

export const FEED_REACTORS_PAGE = 30;

export type FeedReactor = { id: number; displayName: string; avatarUrl: string; wcaId: string | null; isPrivate: boolean; reaction: FeedReaction };

/**
 * Những người đã thả cảm xúc cho một bài, mới nhất trước, từng trang theo (thời điểm, id) để không phải đếm bỏ.
 * Bỏ tài khoản bị khoá và người chặn nhau với người xem.
 */
export async function listFeedReactors(
  postId: number,
  viewerId: number | null,
  reaction: FeedReaction | null,
  cursor: { at: Date; id: number } | null,
  limit = FEED_REACTORS_PAGE,
): Promise<{ people: FeedReactor[]; nextCursor: string | null }> {
  const db = await requireDb();
  const rows = await db.select({ ...authorSelect, reaction: cfopFeedLikes.reaction, at: cfopFeedLikes.createdAt })
    .from(cfopFeedLikes)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopFeedLikes.accountId))
    .where(and(
      eq(cfopFeedLikes.postId, postId),
      isNull(cfopAccounts.lockedAt),
      reaction ? eq(cfopFeedLikes.reaction, reaction) : undefined,
      viewerId !== null ? sql`not ${blockedEitherWay(viewerId, cfopAccounts.id)}` : undefined,
      cursor ? or(lt(cfopFeedLikes.createdAt, cursor.at), and(eq(cfopFeedLikes.createdAt, cursor.at), lt(cfopFeedLikes.accountId, cursor.id))) : undefined,
    ))
    .orderBy(desc(cfopFeedLikes.createdAt), desc(cfopFeedLikes.accountId))
    .limit(limit);
  const people = rows.map(({ at: _at, reaction: kind, ...person }) => ({ ...person, reaction: isFeedReaction(kind) ? kind : "like" as const }));
  const last = rows[rows.length - 1];
  return { people, nextCursor: rows.length === limit && last ? `${last.at.getTime()}:${last.id}` : null };
}

/** Bài được xét cho mục Nổi bật: chừng này bài mới nhất, để không phải sắp xếp cả bảng. */
export const TOP_SCAN_POSTS = 5000;

/**
 * id các bài công khai trên trang cá nhân trong một khoảng thời gian, được thả cảm xúc và bình luận nhiều nhất
 * (bình luận tính gấp đôi). Chỉ xét TOP_SCAN_POSTS bài mới nhất; bài chia sẻ lại không tính.
 */
export async function listTopFeedPostIds(since: Date, limit: number) {
  const db = await requireDb();
  const [row] = await db.select({ maxId: sql<number | null>`max(${cfopFeedPosts.id})` }).from(cfopFeedPosts);
  const floor = Math.max(0, Number(row?.maxId ?? 0) - TOP_SCAN_POSTS);
  const score = sql<number>`${cfopFeedPosts.likeCount} + ${cfopFeedPosts.hahaCount} + ${cfopFeedPosts.wowCount} + 2 * ${cfopFeedPosts.commentCount}`;
  const rows = await db.select({ id: cfopFeedPosts.id, score }).from(cfopFeedPosts)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopFeedPosts.accountId))
    .where(and(
      gte(cfopFeedPosts.id, floor),
      gte(cfopFeedPosts.createdAt, since),
      isNull(cfopFeedPosts.groupId),
      isNull(cfopFeedPosts.hiddenAt),
      isNull(cfopAccounts.lockedAt),
      eq(cfopAccounts.activityVisibility, "everyone"),
      eq(cfopAccounts.isPrivate, false),
      sql`${cfopFeedPosts.kind} <> 'share'`,
    ))
    .orderBy(desc(score), desc(cfopFeedPosts.id))
    .limit(limit);
  return rows.filter(item => Number(item.score) > 0).map(item => item.id);
}
