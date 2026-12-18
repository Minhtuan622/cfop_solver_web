import { and, desc, eq, inArray, isNotNull, isNull, lt, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import {
  cfopAccounts,
  cfopFeedComments,
  cfopFeedLikes,
  cfopFeedPostImages,
  cfopFeedPosts,
  cfopGroupMembers,
  cfopGroups,
  cfopSocialBlocks,
  cfopSocialFollows,
  cfopSocialFriendships,
} from "../../drizzle/schema";
import { requireDb } from "./core";
import { effectiveAvatarUrl } from "./accountSelectors";

/** Số bài mỗi trang bảng tin. */
export const FEED_PAGE_SIZE = 20;
/** Số bình luận mỗi lần tải. */
export const COMMENT_PAGE_SIZE = 30;

export type FeedPostKind = "pb" | "competition" | "streak" | "text";
export type FeedScope =
  | { kind: "home"; viewerId: number }
  | { kind: "explore"; viewerId: number | null }
  | { kind: "account"; viewerId: number | null; accountId: number }
  | { kind: "group"; viewerId: number | null; groupId: number };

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

function scopeFilter(scope: FeedScope): SQL {
  if (scope.kind === "group") return eq(cfopFeedPosts.groupId, scope.groupId);
  // Bài trong nhóm chỉ hiện ở bảng tin của nhóm.
  const personal = isNull(cfopFeedPosts.groupId);
  if (scope.kind === "account") return and(personal, eq(cfopFeedPosts.accountId, scope.accountId))!;
  if (scope.kind === "explore") return and(personal, eq(cfopAccounts.activityVisibility, "everyone"), eq(cfopAccounts.isPrivate, false))!;
  // Bảng tin: bài của mình, của bạn bè và của người mình theo dõi.
  return and(personal, or(eq(cfopFeedPosts.accountId, scope.viewerId), isFriend(scope.viewerId), isApprovedFollower(scope.viewerId)))!;
}

function likedBy(viewerId: number | null) {
  if (viewerId === null) return sql<number>`0`;
  return sql<number>`exists (select 1 from ${cfopFeedLikes} where ${cfopFeedLikes.postId} = ${cfopFeedPosts.id} and ${cfopFeedLikes.accountId} = ${viewerId})`;
}

function commentCount(viewerId: number | null) {
  const hideBlocked = viewerId === null ? sql`` : sql` and not ${blockedEitherWay(viewerId, sql`${cfopFeedComments.accountId}`)}`;
  return sql<number>`(select count(*) from ${cfopFeedComments} where ${cfopFeedComments.postId} = ${cfopFeedPosts.id} and ${cfopFeedComments.hiddenAt} is null and not exists (select 1 from ${cfopAccounts} where ${cfopAccounts.id} = ${cfopFeedComments.accountId} and ${cfopAccounts.lockedAt} is not null)${hideBlocked})`;
}

export type FeedImageRow = { id: number; token: string; width: number; height: number };

export type FeedPostRow = {
  id: number;
  kind: string;
  details: unknown;
  text: string;
  createdAt: Date;
  editedAt: Date | null;
  images: FeedImageRow[];
  author: { id: number; displayName: string; avatarUrl: string; wcaId: string | null; isPrivate: boolean };
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
};

export async function listFeedPosts(scope: FeedScope, cursor: number | null, limit = FEED_PAGE_SIZE): Promise<FeedPostRow[]> {
  const db = await requireDb();
  const viewerId = scope.viewerId;
  const rows = await db.select({
    id: cfopFeedPosts.id,
    kind: cfopFeedPosts.kind,
    details: cfopFeedPosts.details,
    text: cfopFeedPosts.text,
    createdAt: cfopFeedPosts.createdAt,
    editedAt: cfopFeedPosts.editedAt,
    author: authorSelect,
    likeCount: sql<number>`(select count(*) from ${cfopFeedLikes} where ${cfopFeedLikes.postId} = ${cfopFeedPosts.id})`,
    commentCount: commentCount(viewerId),
    likedByMe: likedBy(viewerId),
  })
    .from(cfopFeedPosts)
    .innerJoin(cfopAccounts, eq(cfopFeedPosts.accountId, cfopAccounts.id))
    .leftJoin(cfopGroups, eq(cfopGroups.id, cfopFeedPosts.groupId))
    .where(and(
      isNull(cfopFeedPosts.hiddenAt),
      isNull(cfopAccounts.lockedAt),
      scopeFilter(scope),
      scope.kind === "group" ? groupPostVisibleTo(viewerId) : activityVisibleTo(viewerId),
      cursor !== null ? lt(cfopFeedPosts.id, cursor) : undefined,
    ))
    .orderBy(desc(cfopFeedPosts.id))
    .limit(limit);
  const images = await listFeedImages(rows.map(row => row.id));
  return rows.map(row => ({
    ...row,
    images: images.get(row.id) ?? [],
    likeCount: Number(row.likeCount),
    commentCount: Number(row.commentCount),
    likedByMe: Boolean(Number(row.likedByMe)),
  }));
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

/** Ảnh để phục vụ qua /api/feed-image; null khi bài đã bị ẩn hay tác giả bị khoá. */
export async function findFeedImageForServing(token: string) {
  const db = await requireDb();
  return (await db.select({ image: cfopFeedPostImages.image })
    .from(cfopFeedPostImages)
    .innerJoin(cfopFeedPosts, eq(cfopFeedPosts.id, cfopFeedPostImages.postId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopFeedPosts.accountId))
    .where(and(eq(cfopFeedPostImages.token, token), isNull(cfopFeedPosts.hiddenAt), isNull(cfopAccounts.lockedAt)))
    .limit(1))[0] ?? null;
}

export async function updateFeedPostText(postId: number, text: string) {
  const db = await requireDb();
  await db.update(cfopFeedPosts).set({ text, editedAt: new Date() }).where(eq(cfopFeedPosts.id, postId));
}

export async function updateFeedComment(commentId: number, content: string) {
  const db = await requireDb();
  await db.update(cfopFeedComments).set({ content, editedAt: new Date() }).where(eq(cfopFeedComments.id, commentId));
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

export async function countFeedPostsSince(accountId: number, kind: FeedPostKind, since: Date) {
  const db = await requireDb();
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopFeedPosts)
    .where(and(eq(cfopFeedPosts.accountId, accountId), eq(cfopFeedPosts.kind, kind), sql`${cfopFeedPosts.createdAt} >= ${since}`));
  return Number(rows[0]?.n ?? 0);
}

export async function hasFeedLike(postId: number, accountId: number) {
  const db = await requireDb();
  const rows = await db.select({ postId: cfopFeedLikes.postId }).from(cfopFeedLikes).where(and(eq(cfopFeedLikes.postId, postId), eq(cfopFeedLikes.accountId, accountId))).limit(1);
  return rows.length > 0;
}

export async function setFeedLike(postId: number, accountId: number, liked: boolean) {
  const db = await requireDb();
  if (liked) await db.insert(cfopFeedLikes).values({ postId, accountId }).onDuplicateKeyUpdate({ set: { postId } });
  else await db.delete(cfopFeedLikes).where(and(eq(cfopFeedLikes.postId, postId), eq(cfopFeedLikes.accountId, accountId)));
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopFeedLikes).where(eq(cfopFeedLikes.postId, postId));
  return Number(rows[0]?.n ?? 0);
}

export type FeedCommentRow = {
  id: number;
  postId: number;
  content: string;
  createdAt: Date;
  editedAt: Date | null;
  author: { id: number; displayName: string; avatarUrl: string; wcaId: string | null; isPrivate: boolean };
};

/** Bình luận cũ trước, mới sau; bỏ bình luận đã ẩn và của người chặn hoặc bị người xem chặn. */
export async function listFeedComments(postId: number, viewerId: number | null, afterId: number | null, limit = COMMENT_PAGE_SIZE): Promise<FeedCommentRow[]> {
  const db = await requireDb();
  return db.select({
    id: cfopFeedComments.id,
    postId: cfopFeedComments.postId,
    content: cfopFeedComments.content,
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
}

export async function findFeedComment(commentId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopFeedComments).where(eq(cfopFeedComments.id, commentId)).limit(1))[0] ?? null;
}

export async function insertFeedComment(values: { postId: number; accountId: number; content: string }) {
  const db = await requireDb();
  const [result] = await db.insert(cfopFeedComments).values(values);
  return Number(result.insertId);
}

export async function deleteFeedComment(commentId: number) {
  const db = await requireDb();
  await db.delete(cfopFeedComments).where(eq(cfopFeedComments.id, commentId));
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

export async function findFeedPostByDedupe(accountId: number, dedupeKey: string) {
  const db = await requireDb();
  return (await db.select().from(cfopFeedPosts)
    .where(and(eq(cfopFeedPosts.accountId, accountId), eq(cfopFeedPosts.dedupeKey, dedupeKey))).limit(1))[0] ?? null;
}

export async function updateFeedPostDetails(postId: number, details: unknown) {
  const db = await requireDb();
  await db.update(cfopFeedPosts).set({ details }).where(eq(cfopFeedPosts.id, postId));
}
