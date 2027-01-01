import { TRPCError } from "@trpc/server";
import { isTimerEventId } from "../../shared/timerEvents";
import { z } from "zod";
import { wholeMs } from "./inputs";
import {
  FEED_COMMENT_MAX,
  FEED_IMAGE_MAX_DATA_URL_LENGTH,
  FEED_IMAGES_MAX,
  FEED_MENTIONS_MAX,
  FEED_SOLVE_PENALTIES,
  FEED_SOLVE_SOURCES,
  feedSolveSource,
  FEED_SOLVE_SAFE_TEXT,
  FEED_SOLVE_SCRAMBLE_MAX,
  FEED_SOLVE_SOLUTION_MAX,
  FEED_POLL_MAX_OPTIONS,
  FEED_POLL_MIN_OPTIONS,
  FEED_POLL_OPTION_MAX,
  FEED_REACTIONS,
  FEED_RECORD_EVENTS,
  FEED_RECORD_KEYS,
  FEED_TEXT_MAX,
  extractFeedTags,
  isFeedTag,
  normalizeFeedTag,
  mentionsInText,
  parseFeedAchievement,
  feedSolveResultMs,
  rankFeedSolves,
  sameFeedScramble,
  parseFeedMentions,
  type FeedMention,
  FEED_RECORD_MIN_MS,
} from "../../shared/feed";
import { canManageGroup, type GroupRole } from "../../shared/groups";
import {
  COMMENT_PAGE_SIZE,
  countFeedCommentsSince,
  countFeedPostsSince,
  deleteFeedComment,
  deleteFeedPost,
  findFeedComment,
  findFeedPost,
  findVisibleFeedPost,
  findGroup,
  groupRole,
  insertFeedComment,
  insertFeedPost,
  isBlockedEitherWay,
  listFeedComments,
  listFeedPosts,
  findNewestFeedPostId,
  listSolveReplies,
  listFeedImages,
  replaceFeedImages,
  updateFeedComment,
  setFeedPostMentions,
  listFeedReactors,
  updateFeedPostText,
  setFeedReaction,
  insertFeedPoll,
  listFeedPolls,
  voteFeedPoll,
  findMentionTargets,
  listMentionCandidates,
  replaceFeedTags,
  setFeedSave,
  setFeedHidden,
  setCommentLike,
  setPinnedPost,
  findPinnedPostId,
  searchFloorPostId,
  listTrendingTags,
  suggestFeedTags,
  type FeedPostRow,
  type FeedTagCount,
  findSocialAccount,
  listTopFeedPostIds,
} from "../db";
import { shareRecord } from "../services/feedAchievements";
import { FEED_IMAGE_INVALID_MESSAGE, FEED_IMAGE_TOO_LARGE_MESSAGE, checkFeedImage, feedImageUrl, newFeedImageToken } from "../services/feedImage";
import { storeImage } from "../services/imageStore";
import { queueNotification } from "../services/notifications";
import { formatCentiseconds } from "../../shared/wcaLive";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";

/** Bài chỉ có lời nhắn một người đăng được trong 24 giờ. */
export const MAX_TEXT_POSTS_PER_DAY = 20;
/** Bình luận một người viết được trong một giờ. */
export const MAX_COMMENTS_PER_HOUR = 60;

const POST_NOT_FOUND = "Bài này không còn hoặc bạn không xem được.";
const GROUP_NOT_FOUND = "Không tìm thấy nhóm này.";
const MEMBERS_ONLY = "Nhóm này chỉ thành viên mới xem được.";
const JOIN_TO_POST = "Hãy vào nhóm để đăng bài.";
const JOIN_TO_INTERACT = "Hãy vào nhóm để thả cảm xúc, bình chọn hoặc bình luận.";
const COMMENT_NOT_FOUND = "Bình luận này không còn nữa.";
const NOT_YOURS = "Bạn không có quyền xoá mục này.";
const EDIT_NOT_YOURS = "Bạn chỉ sửa được bài và bình luận của mình.";
const EMPTY_POST = "Hãy viết gì đó hoặc thêm ảnh trước khi đăng.";
const SHARE_GROUP_POST = "Bài trong nhóm chỉ xem được trong nhóm nên không chia sẻ lại được.";
const SHARE_PRIVATE_POST = "Bài của tài khoản riêng tư không chia sẻ lại được.";
const TOO_MANY_IMAGES = "Mỗi bài có tối đa 4 ảnh.";
const POLL_OPTIONS_INVALID = "Bình chọn cần từ 2 đến 4 lựa chọn khác nhau.";
const POLL_NOT_FOUND = "Bài này không có bình chọn đó.";
const PIN_GROUP_POST = "Chỉ ghim được bài trên trang cá nhân của bạn.";

const feedWrite = rateLimitMiddleware("feedWrite", () => "");
const tagSuggest = rateLimitMiddleware("feedTagSuggest", () => "");
const postSearch = rateLimitMiddleware("feedSearch", () => "");

/** Số chữ tối thiểu để tìm bài, cho đỡ phải quét khi mới gõ một chữ. */
export const FEED_SEARCH_MIN = 2;

/** Hashtag thịnh hành tính trong 7 ngày, giữ trong bộ nhớ 10 phút vì ai mở bảng tin cũng hỏi. */
const TRENDING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const TRENDING_CACHE_MS = 10 * 60 * 1000;
const TRENDING_LIMIT = 10;
let trendingCache: { at: number; tags: FeedTagCount[] } | null = null;
let trendingLoad: Promise<FeedTagCount[]> | null = null;

async function trendingTags(now = Date.now()): Promise<FeedTagCount[]> {
  if (trendingCache && now - trendingCache.at < TRENDING_CACHE_MS) return trendingCache.tags;
  // Nhiều người hỏi cùng lúc khi bộ nhớ vừa hết hạn thì chỉ chạy một câu truy vấn.
  trendingLoad ??= listTrendingTags(new Date(now - TRENDING_WINDOW_MS), TRENDING_LIMIT)
    .then(tags => {
      trendingCache = { at: Date.now(), tags };
      return tags;
    })
    .finally(() => {
      trendingLoad = null;
    });
  return trendingLoad;
}

const TOP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const TOP_LIMIT = 10;
let topCache: { at: number; ids: number[] } | null = null;
let topLoad: Promise<number[]> | null = null;

/** id bài nổi bật trong tuần, giữ 10 phút như hashtag thịnh hành; mỗi người xem vẫn chỉ thấy bài mình xem được. */
async function topPostIds(now = Date.now()): Promise<number[]> {
  if (topCache && now - topCache.at < TRENDING_CACHE_MS) return topCache.ids;
  topLoad ??= listTopFeedPostIds(new Date(now - TOP_WINDOW_MS), TOP_LIMIT)
    .then(ids => {
      topCache = { at: Date.now(), ids };
      return ids;
    })
    .finally(() => {
      topLoad = null;
    });
  return topLoad;
}

/** Cho test: xoá bộ nhớ hashtag thịnh hành. */
export function resetTrendingTagsCache() {
  trendingCache = null;
  trendingLoad = null;
  topCache = null;
  topLoad = null;
}
const cursorInput = z.object({ cursor: z.number().int().positive().nullish() });
const postInput = z.object({ postId: z.number().int().positive() });
const postText = z.string().trim().max(FEED_TEXT_MAX, "Bài viết tối đa 500 ký tự.");
const EMPTY_COMMENT = "Hãy viết gì đó trước khi gửi.";
const SOLVE_MISMATCH = "Lần giải này không khớp scramble của bài.";
const replyContent = z.string().trim().max(FEED_COMMENT_MAX, "Bình luận tối đa 500 ký tự.");
const commentContent = replyContent.min(1, EMPTY_COMMENT);
const newImage = z.object({
  dataUrl: z.string().max(FEED_IMAGE_MAX_DATA_URL_LENGTH, FEED_IMAGE_TOO_LARGE_MESSAGE),
  width: z.number().int().min(1).max(8192),
  height: z.number().int().min(1).max(8192),
});
const newImages = z.array(newImage).max(FEED_IMAGES_MAX, TOO_MANY_IMAGES).default([]);
const pollInput = z.array(z.string().trim().min(1, POLL_OPTIONS_INVALID).max(FEED_POLL_OPTION_MAX, "Mỗi lựa chọn tối đa 80 ký tự."))
  .min(FEED_POLL_MIN_OPTIONS, POLL_OPTIONS_INVALID)
  .max(FEED_POLL_MAX_OPTIONS, POLL_OPTIONS_INVALID)
  .refine(labels => new Set(labels.map(label => label.toLocaleLowerCase("vi"))).size === labels.length, POLL_OPTIONS_INVALID);
const reactionInput = z.enum(FEED_REACTIONS).nullable();
const moveText = (max: number) => z.string().trim().max(max).regex(FEED_SOLVE_SAFE_TEXT).transform(value => value.replace(/\s+/g, " "));
const solveInput = z.object({
  eventId: z.string().refine(isTimerEventId),
  elapsedMs: wholeMs(0, 24 * 60 * 60 * 1000),
  penalty: z.enum(FEED_SOLVE_PENALTIES),
  scramble: moveText(FEED_SOLVE_SCRAMBLE_MAX).pipe(z.string().min(1)),
  solution: moveText(FEED_SOLVE_SOLUTION_MAX).default(""),
  moves: z.number().int().min(0).max(10_000).default(0),
  splits: z.array(z.object({ phase: z.string().trim().min(1).max(16), ms: wholeMs(0, 24 * 60 * 60 * 1000) })).max(8).default([]),
  source: z.enum(FEED_SOLVE_SOURCES).optional(),
  askFeedback: z.boolean().optional(),
}).refine(value => value.source === undefined || feedSolveSource(value.source, value.eventId, value.elapsedMs) === value.source)
  .transform(value => value.source === "video" ? { ...value, splits: [] } : value);
const mentionIds = z.array(z.number().int().positive()).max(FEED_MENTIONS_MAX).default([]);

/** Kiểm từng ảnh mới (đúng định dạng, không quá cỡ) rồi gắn token để lưu. */
function prepareImages(images: z.infer<typeof newImages>) {
  return images.map(image => {
    const check = checkFeedImage(image.dataUrl);
    if (!check.ok)
      throw new TRPCError({ code: "BAD_REQUEST", message: check.reason === "tooLarge" ? FEED_IMAGE_TOO_LARGE_MESSAGE : FEED_IMAGE_INVALID_MESSAGE });
    return { token: newFeedImageToken(), image: image.dataUrl, width: image.width, height: image.height };
  });
}

/** Đưa ảnh đã kiểm lên kho ảnh (R2 khi đã cấu hình), ngay trước khi ghi vào MySQL. */
async function uploadImages(images: ReturnType<typeof prepareImages>) {
  return Promise.all(images.map(async image => ({ ...image, image: await storeImage("feed", image.token, image.image) })));
}

function presentImages(images: { id: number; token: string; width: number; height: number }[]) {
  return images.map(image => ({ id: image.id, url: feedImageUrl(image.token), width: image.width, height: image.height }));
}

function presentOne(row: FeedPostRow, viewerId: number | null, groupModerator: boolean) {
  return {
    id: row.id,
    author: row.author,
    achievement: parseFeedAchievement(row.kind, row.details),
    text: row.text,
    images: presentImages(row.images),
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    likeCount: row.reactions.like + row.reactions.haha + row.reactions.wow,
    reactions: row.reactions,
    myReaction: row.myReaction,
    likedByMe: row.myReaction !== null,
    commentCount: row.commentCount,
    poll: row.poll,
    mine: viewerId === row.author.id,
    // Chỉ tác giả sửa được bài của mình.
    canEdit: viewerId === row.author.id,
    // Chủ nhóm và quản trị viên xoá được bài trong nhóm.
    canDelete: viewerId === row.author.id || groupModerator,
    saved: row.saved,
    // Chỉ bài trên trang cá nhân của mình mới ghim lên đầu trang cá nhân được.
    canPin: viewerId === row.author.id && row.groupId === null,
    pinned: false,
    mentions: row.mentions,
    // Bao nhiêu người đã giải cùng dưới bài này.
    solveReplies: row.solveReplies ?? 0,
    // Chia sẻ lại được bài trên trang cá nhân, trừ bài của tài khoản riêng tư (của chính mình thì được).
    canShare: row.groupId === null && (!row.author.isPrivate || viewerId === row.author.id),
    // Bài trong nhóm ghi tên nhóm, vì bảng tin có cả bài trong các nhóm mình đang ở.
    group: row.group,
  };
}

type PresentedPost = ReturnType<typeof presentOne> & {
  /** Bài gốc của bài chia sẻ lại; null khi bài gốc đã xoá hay người xem không xem được. */
  shared?: ReturnType<typeof presentOne> | null;
};

function present(rows: FeedPostRow[], viewerId: number | null, groupModerator = false): PresentedPost[] {
  return rows.map(row => presentOne(row, viewerId, groupModerator));
}

/** Như present, kèm bài gốc của các bài chia sẻ lại, lấy gộp một lần theo quyền xem của người xem. */
async function presentPosts(rows: FeedPostRow[], viewerId: number | null, groupModerator = false): Promise<PresentedPost[]> {
  const posts = present(rows, viewerId, groupModerator);
  const ids = [...new Set(posts.flatMap(post => (post.achievement.kind === "share" ? [post.achievement.postId] : [])))];
  if (!ids.length) return posts;
  const originals = await listFeedPosts({ kind: "posts", viewerId, postIds: ids }, null, ids.length);
  const byId = new Map(originals.map(row => [row.id, presentOne(row, viewerId, false)]));
  return posts.map(post => (post.achievement.kind === "share" ? { ...post, shared: byId.get(post.achievement.postId) ?? null } : post));
}

function page(rows: PresentedPost[], limit: number) {
  return { posts: rows, nextCursor: rows.length === limit ? rows[rows.length - 1]!.id : null };
}

/** Bài ghim của một người nếu người xem đọc được; bài đã xoá, bị ẩn hay không còn ở trang cá nhân thì bỏ qua. */
async function pinnedPostOf(accountId: number, viewerId: number | null) {
  const postId = await findPinnedPostId(accountId);
  if (postId === null) return null;
  const row = (await listFeedPosts({ kind: "post", viewerId, postId }, null, 1))[0];
  if (!row || row.author.id !== accountId || row.groupId !== null) return null;
  return (await presentPosts([row], viewerId))[0]!;
}

async function requireVisiblePost(postId: number, viewerId: number | null) {
  const post = await findVisibleFeedPost(postId, viewerId);
  if (!post) throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
  return post;
}

/** Vai trò trong nhóm của bài (null khi bài không thuộc nhóm hay người xem không ở trong nhóm). */
async function roleForPost(groupId: number | null | undefined, viewerId: number | null): Promise<GroupRole | null> {
  if (groupId == null || viewerId === null) return null;
  return groupRole(groupId, viewerId);
}

/** Bài trong nhóm chỉ thành viên mới thích và bình luận được. */
async function requireInteractable(post: { groupId?: number | null }, viewerId: number) {
  if (post.groupId != null && !(await groupRole(post.groupId, viewerId)))
    throw new TRPCError({ code: "FORBIDDEN", message: JOIN_TO_INTERACT });
}

const PAGE = 20;

/**
 * Người được nhắc thật sự: còn tên sau dấu @ trong nội dung, không phải chính mình, không chặn nhau với mình,
 * và xem được bài (bài trong nhóm thì phải là thành viên nếu nhóm cần lời mời).
 */
async function resolveMentions(content: string, ids: readonly number[], me: number, postId: number): Promise<FeedMention[]> {
  const wanted = [...new Set(ids)].filter(id => id !== me);
  if (!wanted.length) return [];
  const named = mentionsInText(content, await findMentionTargets(wanted));
  const allowed = await Promise.all(named.map(async mention =>
    !(await isBlockedEitherWay(me, mention.id)) && (await findVisibleFeedPost(postId, mention.id)) !== null));
  return named.filter((_, index) => allowed[index]);
}

/**
 * Bình luận được trả lời phải nằm trên cùng bài và còn hiện. Trả lời một câu trả lời thì gắn vào bình luận gốc
 * của nó, nên chỉ có một tầng trả lời.
 */
async function replyTarget(parentId: number, postId: number, me: number) {
  const parent = await findFeedComment(parentId);
  if (!parent || parent.hiddenAt || parent.postId !== postId) throw new TRPCError({ code: "NOT_FOUND", message: COMMENT_NOT_FOUND });
  if (parent.accountId !== me && (await isBlockedEitherWay(me, parent.accountId)))
    throw new TRPCError({ code: "NOT_FOUND", message: COMMENT_NOT_FOUND });
  return { rootId: parent.parentId ?? parent.id, authorId: parent.accountId };
}

function notifyMentions(mentions: readonly FeedMention[], skip: readonly number[], me: number, post: { id: number; accountId: number; groupId?: number | null }, content: string) {
  const recipients = mentions.map(mention => mention.id).filter(id => !skip.includes(id));
  if (recipients.length)
    queueNotification({ kind: "mention", actorId: me, recipients, refId: post.id, snippet: content, ref: { postGroupId: post.groupId ?? null, postAuthorId: post.accountId } });
}

/**
 * Lưu những người được nhắc trong lời nhắn của bài và báo cho người mới được nhắc (before là danh sách cũ khi sửa bài).
 * Nhắc tên hỏng thì bài vẫn đăng được, chỉ ghi log.
 */
async function mentionInPost(post: { id: number; accountId: number; groupId: number | null }, text: string, ids: readonly number[], before: readonly FeedMention[]) {
  try {
    const mentions = await resolveMentions(text, ids, post.accountId, post.id);
    const same = mentions.length === before.length && mentions.every(mention => before.some(old => old.id === mention.id));
    if (!same) await setFeedPostMentions(post.id, mentions);
    const fresh = mentions.map(mention => mention.id).filter(id => !before.some(old => old.id === id));
    if (fresh.length)
      queueNotification({ kind: "post_mention", actorId: post.accountId, recipients: fresh, refId: post.id, snippet: text, ref: { postId: post.id, postGroupId: post.groupId, postAuthorId: post.accountId } });
  } catch (error) {
    console.warn("[Feed] Post mentions failed:", error);
  }
}

/** Con trỏ dạng mốc thời gian, hai chấm, id của trang trước; chuỗi lạ thì coi như trang đầu. */
function parseReactorCursor(raw: string | null | undefined) {
  const match = /^(\d{1,15}):(\d{1,10})$/.exec(raw ?? "");
  return match ? { at: new Date(Number(match[1])), id: Number(match[2]) } : null;
}

const SOLVE_BOARD_SIZE = 5;

function solveSnippet(solve: { elapsedMs: number; penalty: "none" | "+2" | "DNF" }) {
  const result = feedSolveResultMs(solve);
  return result === null ? "DNF" : formatCentiseconds(Math.max(1, Math.floor(result / 10))) ?? "";
}

export const feedRouter = router({
  /** Bảng tin: bài của mình, bạn bè, người mình theo dõi và bài trong các nhóm mình đang ở. */
  home: cfopAccountProcedure.input(cursorInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount.id;
    return page(await presentPosts(await listFeedPosts({ kind: "home", viewerId }, input.cursor ?? null, PAGE), viewerId), PAGE);
  }),

  /** Id bài mới nhất của Bảng tin hay Khám phá, trang đang mở hỏi lại mỗi phút để mời xem bài mới. */
  newest: publicProcedure
    .input(z.object({ scope: z.enum(["home", "explore"]) }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      if (input.scope === "home" && viewerId === null) return { id: null };
      return { id: await findNewestFeedPostId(input.scope === "home" ? { kind: "home", viewerId: viewerId! } : { kind: "explore", viewerId }) };
    }),

  /** Khám phá: bài công khai của mọi người, ai cũng xem được (kể cả chưa đăng nhập). */
  explore: publicProcedure.input(cursorInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount?.id ?? null;
    return page(await presentPosts(await listFeedPosts({ kind: "explore", viewerId }, input.cursor ?? null, PAGE), viewerId), PAGE);
  }),

  /** Bài của một người trên trang cá nhân, theo quyền riêng tư của họ. */
  account: publicProcedure
    .input(cursorInput.extend({ accountId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      const cursor = input.cursor ?? null;
      const result = page(await presentPosts(await listFeedPosts({ kind: "account", viewerId, accountId: input.accountId }, cursor, PAGE), viewerId), PAGE);
      if (cursor !== null) return result;
      // Trang đầu: bài ghim đứng trên cùng và không lặp lại ở chỗ cũ trong danh sách.
      const pinned = await pinnedPostOf(input.accountId, viewerId);
      if (!pinned) return result;
      return { ...result, posts: [{ ...pinned, pinned: true }, ...result.posts.filter(post => post.id !== pinned.id)] };
    }),

  /** Bảng tin của một nhóm: nhóm mở ai cũng đọc được, nhóm cần lời mời chỉ thành viên. */
  group: publicProcedure
    .input(cursorInput.extend({ groupId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      const group = await findGroup(input.groupId);
      if (!group) throw new TRPCError({ code: "NOT_FOUND", message: GROUP_NOT_FOUND });
      const role = viewerId === null ? null : await groupRole(group.id, viewerId);
      if (group.joinPolicy !== "open" && !role) throw new TRPCError({ code: "FORBIDDEN", message: MEMBERS_ONLY });
      const rows = await listFeedPosts({ kind: "group", viewerId, groupId: group.id }, input.cursor ?? null, PAGE);
      return page(await presentPosts(rows, viewerId, canManageGroup(role)), PAGE);
    }),

  /** Bài mình đã lưu, bài lưu gần đây nhất ở trên (theo thứ tự bài). */
  saved: cfopAccountProcedure.input(cursorInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount.id;
    return page(await presentPosts(await listFeedPosts({ kind: "saved", viewerId }, input.cursor ?? null, PAGE), viewerId), PAGE);
  }),

  /** Bài có một hashtag mà người xem đọc được, ở trang cá nhân hay trong nhóm. */
  tag: publicProcedure
    .input(cursorInput.extend({ tag: z.string().max(60) }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      const tag = normalizeFeedTag(input.tag);
      if (!isFeedTag(tag)) return { posts: [], nextCursor: null };
      return page(await presentPosts(await listFeedPosts({ kind: "tag", viewerId, tag }, input.cursor ?? null, PAGE), viewerId), PAGE);
    }),

  /** Tìm bài theo chữ trong lời nhắn, trong những bài người xem đọc được. */
  search: publicProcedure
    .input(cursorInput.extend({ query: z.string().max(60) }))
    .use(postSearch)
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      const query = input.query.replace(/\s+/g, " ").trim();
      if (query.length < FEED_SEARCH_MIN) return { posts: [], nextCursor: null };
      const floorId = await searchFloorPostId();
      return page(await presentPosts(await listFeedPosts({ kind: "search", viewerId, query, floorId }, input.cursor ?? null, PAGE), viewerId), PAGE);
    }),

  /** Hashtag được dùng nhiều nhất trong các bài công khai 7 ngày qua. */
  trendingTags: publicProcedure.query(async () => ({ tags: await trendingTags() })),

  /** Bài nổi bật trong tuần cho tab Khám phá, theo thứ tự điểm. */
  top: publicProcedure.query(async ({ ctx }) => {
    const viewerId = ctx.cfopAccount?.id ?? null;
    const ids = await topPostIds();
    if (!ids.length) return { posts: [] };
    const rows = await listFeedPosts({ kind: "posts", viewerId, postIds: ids }, null, ids.length);
    const order = new Map(ids.map((id, index) => [id, index]));
    rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    return { posts: await presentPosts(rows, viewerId) };
  }),

  /** Gợi ý hashtag khi gõ "#" trong ô viết bài. */
  tagSuggest: cfopAccountProcedure
    .input(z.object({ query: z.string().max(60).default("") }))
    .use(tagSuggest)
    .query(async ({ input }) => {
      const prefix = normalizeFeedTag(input.query);
      if (!prefix || !/^[\p{L}\p{M}\p{N}_]+$/u.test(prefix)) return { tags: [] };
      return { tags: await suggestFeedTags(prefix, 6) };
    }),

  /** Ẩn hay hiện lại một bài trong các bảng tin của mình. */
  hide: cfopAccountProcedure
    .input(postInput.extend({ hidden: z.boolean() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      if (input.hidden) await requireVisiblePost(input.postId, ctx.cfopAccount.id);
      await setFeedHidden(ctx.cfopAccount.id, input.postId, input.hidden);
      return { hidden: input.hidden };
    }),

  /** Ai đã thả cảm xúc cho một bài mình xem được, lọc theo một loại nếu muốn. */
  reactors: publicProcedure
    .input(postInput.extend({ reaction: z.enum(FEED_REACTIONS).nullish(), cursor: z.string().max(40).nullish() }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      await requireVisiblePost(input.postId, viewerId);
      return listFeedReactors(input.postId, viewerId, input.reaction ?? null, parseReactorCursor(input.cursor));
    }),

  /** Một bài, mở bằng đường dẫn chia sẻ; không xem được thì coi như không có. */
  post: publicProcedure.input(postInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount?.id ?? null;
    const row = (await listFeedPosts({ kind: "post", viewerId, postId: input.postId }, null, 1))[0];
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
    return (await presentPosts([row], viewerId))[0]!;
  }),

  /** Lưu hay bỏ lưu một bài mình xem được. */
  save: cfopAccountProcedure
    .input(postInput.extend({ saved: z.boolean() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      // Bỏ lưu thì luôn được, kể cả khi bài đã không còn xem được.
      if (input.saved) await requireVisiblePost(input.postId, ctx.cfopAccount.id);
      await setFeedSave(ctx.cfopAccount.id, input.postId, input.saved);
      return { saved: input.saved };
    }),

  /** Đăng lời nhắn kèm tối đa 4 ảnh, lên trang cá nhân hoặc vào một nhóm mình đang ở. */
  create: cfopAccountProcedure
    .input(z.object({
      text: postText,
      images: newImages,
      poll: pollInput.nullish(),
      solve: solveInput.nullish(),
      groupId: z.number().int().positive().nullish(),
      mentions: mentionIds,
    }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      // Bình chọn cần một câu hỏi, nên bài có bình chọn vẫn phải có lời nhắn. Bài gắn lần giải thì để trống cũng được.
      if (!input.text && (input.poll || (!input.images.length && !input.solve))) throw new TRPCError({ code: "BAD_REQUEST", message: EMPTY_POST });
      const images = prepareImages(input.images);
      if (input.groupId && !(await groupRole(input.groupId, me))) throw new TRPCError({ code: "FORBIDDEN", message: JOIN_TO_POST });
      if ((await countFeedPostsSince(me, ["text", "solve", "share"], new Date(Date.now() - 24 * 60 * 60 * 1000))) >= MAX_TEXT_POSTS_PER_DAY)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đã đăng quá nhiều bài hôm nay. Hãy thử lại vào ngày mai." });
      const id = await insertFeedPost({
        accountId: me,
        kind: input.solve ? "solve" : "text",
        details: input.solve ?? null,
        text: input.text,
        dedupeKey: null,
        groupId: input.groupId ?? null,
      });
      if (id === null) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      try {
        if (images.length) await replaceFeedImages(id, [], await uploadImages(images));
        if (input.poll) await insertFeedPoll(id, input.poll);
        await replaceFeedTags(id, extractFeedTags(input.text));
      } catch (error) {
        // Lưu ảnh hay bình chọn hỏng thì bỏ luôn bài, để không còn bài thiếu phần đính kèm.
        await deleteFeedPost(id);
        throw error;
      }
      await mentionInPost({ id, accountId: me, groupId: input.groupId ?? null }, input.text, input.mentions, []);
      return { id };
    }),

  /**
   * Chia sẻ lại một bài lên trang cá nhân của mình, kèm vài dòng nếu muốn. Chia sẻ một bài chia sẻ thì
   * gắn với bài gốc của nó. Bài trong nhóm và bài của tài khoản riêng tư không chia sẻ được.
   */
  share: cfopAccountProcedure
    .input(postInput.extend({ text: postText, mentions: mentionIds }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      await requireVisiblePost(input.postId, me);
      const target = await findFeedPost(input.postId);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
      const achievement = parseFeedAchievement(target.kind, target.details);
      const rootId = achievement.kind === "share" ? achievement.postId : target.id;
      if (rootId !== target.id) await requireVisiblePost(rootId, me);
      const root = rootId === target.id ? target : await findFeedPost(rootId);
      if (!root || root.hiddenAt) throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
      if (root.groupId !== null) throw new TRPCError({ code: "BAD_REQUEST", message: SHARE_GROUP_POST });
      if (root.accountId !== me && (await findSocialAccount(root.accountId))?.isPrivate)
        throw new TRPCError({ code: "BAD_REQUEST", message: SHARE_PRIVATE_POST });
      if ((await countFeedPostsSince(me, ["text", "solve", "share"], new Date(Date.now() - 24 * 60 * 60 * 1000))) >= MAX_TEXT_POSTS_PER_DAY)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đã đăng quá nhiều bài hôm nay. Hãy thử lại vào ngày mai." });
      const id = await insertFeedPost({ accountId: me, kind: "share", details: { postId: root.id }, text: input.text, dedupeKey: null, groupId: null });
      if (id === null) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await replaceFeedTags(id, extractFeedTags(input.text));
      await mentionInPost({ id, accountId: me, groupId: null }, input.text, input.mentions, []);
      if (root.accountId !== me)
        queueNotification({ kind: "share", actorId: me, recipients: [root.accountId], refId: root.id, snippet: input.text, ref: { postId: root.id, postGroupId: null, postAuthorId: root.accountId } });
      return { id };
    }),

  /**
   * Tác giả sửa lời nhắn và ảnh: keepImageIds là ảnh cũ giữ lại (theo thứ tự mới), images là ảnh thêm vào sau.
   * Bài thành tích vẫn giữ thành tích, chỉ đổi lời nhắn và ảnh.
   */
  edit: cfopAccountProcedure
    .input(postInput.extend({
      text: postText,
      keepImageIds: z.array(z.number().int().positive()).max(FEED_IMAGES_MAX, TOO_MANY_IMAGES).default([]),
      images: newImages,
      mentions: mentionIds,
    }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const post = await findFeedPost(input.postId);
      if (!post || post.hiddenAt) throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
      if (post.accountId !== ctx.cfopAccount.id) throw new TRPCError({ code: "FORBIDDEN", message: EDIT_NOT_YOURS });
      const current = (await listFeedImages([post.id])).get(post.id) ?? [];
      const keep = [...new Set(input.keepImageIds)].filter(id => current.some(image => image.id === id));
      if (keep.length + input.images.length > FEED_IMAGES_MAX) throw new TRPCError({ code: "BAD_REQUEST", message: TOO_MANY_IMAGES });
      // Bài chỉ có lời nhắn thì sửa xong vẫn phải còn chữ hoặc ảnh; bài thành tích đã có thành tích.
      if (post.kind === "text" && !input.text && !keep.length && !input.images.length)
        throw new TRPCError({ code: "BAD_REQUEST", message: EMPTY_POST });
      const added = prepareImages(input.images);
      const imagesChanged = added.length > 0 || keep.length !== current.length || keep.some((id, index) => current[index]?.id !== id);
      if (imagesChanged) await replaceFeedImages(post.id, keep, await uploadImages(added));
      if (imagesChanged || input.text !== post.text) await updateFeedPostText(post.id, input.text);
      if (input.text !== post.text) await replaceFeedTags(post.id, extractFeedTags(input.text));
      const before = parseFeedMentions(post.mentions);
      await mentionInPost(post, input.text, [...before.map(mention => mention.id), ...input.mentions], before);
      return { success: true } as const;
    }),

  /** Máy bấm giờ báo một PB mới; máy chủ chỉ đăng khi người dùng bật tự đăng thành tích. */
  shareRecord: cfopAccountProcedure
    .input(z.object({
      record: z.enum(FEED_RECORD_KEYS),
      eventId: z.enum(FEED_RECORD_EVENTS),
      valueMs: z.number().int().min(FEED_RECORD_MIN_MS).max(24 * 60 * 60 * 1000),
    }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => ({ posted: await shareRecord(ctx.cfopAccount.id, input) })),

  delete: cfopAccountProcedure.input(postInput).use(feedWrite).mutation(async ({ ctx, input }) => {
    const post = await findFeedPost(input.postId);
    if (!post) return { success: true } as const;
    if (post.accountId !== ctx.cfopAccount.id && !canManageGroup(await roleForPost(post.groupId, ctx.cfopAccount.id)))
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_YOURS });
    await deleteFeedPost(post.id);
    return { success: true } as const;
  }),

  /** Thả, đổi hoặc bỏ cảm xúc (null). Chỉ báo cho tác giả lần đầu người này thả cảm xúc cho bài. */
  react: cfopAccountProcedure
    .input(postInput.extend({ reaction: reactionInput }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const post = await requireVisiblePost(input.postId, me);
      await requireInteractable(post, me);
      const { previous, reactions } = await setFeedReaction(input.postId, me, input.reaction);
      if (previous === null && input.reaction !== null)
        queueNotification({ kind: "like", actorId: me, recipients: [post.accountId], refId: post.id, ref: { postGroupId: post.groupId ?? null } });
      return { reactions, myReaction: input.reaction };
    }),

  /** Nút Thích cũ, giữ cho bản app cũ: thích là cảm xúc "like", bỏ thích là bỏ cảm xúc. */
  like: cfopAccountProcedure
    .input(postInput.extend({ liked: z.boolean() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const post = await requireVisiblePost(input.postId, me);
      await requireInteractable(post, me);
      const { previous, reactions } = await setFeedReaction(input.postId, me, input.liked ? "like" : null);
      if (previous === null && input.liked)
        queueNotification({ kind: "like", actorId: me, recipients: [post.accountId], refId: post.id, ref: { postGroupId: post.groupId ?? null } });
      return { likeCount: reactions.like + reactions.haha + reactions.wow, liked: input.liked };
    }),

  /** Chọn, đổi hoặc bỏ phiếu (optionId null) trong bình chọn của bài. */
  vote: cfopAccountProcedure
    .input(postInput.extend({ optionId: z.number().int().positive().nullable() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const post = await requireVisiblePost(input.postId, me);
      await requireInteractable(post, me);
      const poll = (await listFeedPolls([post.id], me)).get(post.id);
      if (!poll || (input.optionId !== null && !poll.options.some(option => option.id === input.optionId)))
        throw new TRPCError({ code: "BAD_REQUEST", message: POLL_NOT_FOUND });
      return { poll: await voteFeedPoll(post.id, me, input.optionId) };
    }),

  comments: publicProcedure
    .input(postInput.extend({ cursor: z.number().int().positive().nullish() }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      const post = await requireVisiblePost(input.postId, viewerId);
      const rows = await listFeedComments(input.postId, viewerId, input.cursor ?? null);
      const moderator = canManageGroup(await roleForPost(post.groupId, viewerId));
      const comments = rows.map(row => ({
        ...row,
        mine: viewerId === row.author.id,
        canEdit: viewerId === row.author.id,
        // Chủ bài, chủ nhóm và quản trị viên nhóm xoá được mọi bình luận trên bài.
        canDelete: viewerId !== null && (viewerId === row.author.id || viewerId === post.accountId || moderator),
      }));
      return { comments, nextCursor: rows.length === COMMENT_PAGE_SIZE ? rows[rows.length - 1]!.id : null };
    }),

  /** Gợi ý người để nhắc tên khi gõ "@" trong bình luận. */
  mentionCandidates: cfopAccountProcedure
    .input(z.object({ query: z.string().max(40).default("") }))
    .query(async ({ ctx, input }) => ({ people: await listMentionCandidates(ctx.cfopAccount.id, input.query) })),

  /** Bảng nhỏ dưới bài lần giải: ai đã giải cùng scramble và nhanh thế nào. */
  solveBoard: publicProcedure
    .input(postInput)
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      await requireVisiblePost(input.postId, viewerId);
      const target = await findFeedPost(input.postId);
      const achievement = target ? parseFeedAchievement(target.kind, target.details) : null;
      if (!target || achievement?.kind !== "solve") return { rows: [], total: 0, mine: null };
      const replies = await listSolveReplies(input.postId, viewerId);
      // Lần giải của người đăng đứng cùng bảng để biết ai vượt được.
      const author = await findSocialAccount(target.accountId);
      const ranked = rankFeedSolves([
        ...(author ? [{ accountId: target.accountId, author: { id: author.id, displayName: author.displayName, avatarUrl: author.avatarUrl }, solve: achievement }] : []),
        ...replies,
      ]).map(({ rank, row }) => ({
        rank,
        person: { id: row.author.id, displayName: row.author.displayName, avatarUrl: row.author.avatarUrl },
        elapsedMs: row.solve.elapsedMs,
        penalty: row.solve.penalty,
        isAuthor: row.accountId === target.accountId,
        isMe: row.accountId === viewerId,
      }));
      const mine = ranked.find(row => row.isMe) ?? null;
      return { rows: ranked.slice(0, SOLVE_BOARD_SIZE), total: ranked.length, mine };
    }),

  comment: cfopAccountProcedure
    .input(postInput.extend({ content: replyContent, solve: solveInput.nullish(), mentions: mentionIds, parentId: z.number().int().positive().nullish() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const post = await requireVisiblePost(input.postId, me);
      await requireInteractable(post, me);
      if (post.accountId !== me && (await isBlockedEitherWay(me, post.accountId)))
        throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
      if (!input.content && !input.solve) throw new TRPCError({ code: "BAD_REQUEST", message: EMPTY_COMMENT });
      if ((await countFeedCommentsSince(me, new Date(Date.now() - 60 * 60 * 1000))) >= MAX_COMMENTS_PER_HOUR)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn bình luận quá nhanh. Hãy nghỉ một lát rồi thử lại." });
      if (input.solve) {
        const target = await findFeedPost(post.id);
        const original = target ? parseFeedAchievement(target.kind, target.details) : null;
        if (original?.kind !== "solve" || !sameFeedScramble(original, input.solve)) throw new TRPCError({ code: "BAD_REQUEST", message: SOLVE_MISMATCH });
      }
      const parent = input.parentId ? await replyTarget(input.parentId, post.id, me) : null;
      const mentions = await resolveMentions(input.content, input.mentions, me, post.id);
      const solve = input.solve ? { ...input.solve, askFeedback: undefined } : null;
      const id = await insertFeedComment({ postId: input.postId, accountId: me, content: input.content, solve, mentions, parentId: parent?.rootId ?? null });
      // Lượt giải không kèm chữ thì thông báo ghi thời gian.
      const snippet = input.content || (solve ? solveSnippet(solve) : "");
      queueNotification({ kind: "comment", actorId: me, recipients: [post.accountId], refId: post.id, snippet, ref: { postGroupId: post.groupId ?? null } });
      // Người được trả lời có thông báo riêng, trừ khi họ là chủ bài (đã có thông báo bình luận).
      const repliedTo = parent && parent.authorId !== post.accountId ? [parent.authorId] : [];
      if (repliedTo.length)
        queueNotification({ kind: "reply", actorId: me, recipients: repliedTo, refId: post.id, snippet, ref: { postGroupId: post.groupId ?? null, postAuthorId: post.accountId } });
      // Chủ bài và người được trả lời đã có thông báo nên không báo thêm lần nhắc tên.
      notifyMentions(mentions, [post.accountId, ...repliedTo], me, post, input.content);
      return { id, parentId: parent?.rootId ?? null };
    }),

  /** Thích hay bỏ thích một bình luận trên bài mình xem được. */
  likeComment: cfopAccountProcedure
    .input(z.object({ commentId: z.number().int().positive(), liked: z.boolean() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const comment = await findFeedComment(input.commentId);
      if (!comment || comment.hiddenAt) throw new TRPCError({ code: "NOT_FOUND", message: COMMENT_NOT_FOUND });
      if (input.liked) {
        await requireVisiblePost(comment.postId, me);
        if (comment.accountId !== me && (await isBlockedEitherWay(me, comment.accountId)))
          throw new TRPCError({ code: "NOT_FOUND", message: COMMENT_NOT_FOUND });
      }
      return { liked: input.liked, likeCount: await setCommentLike(comment.id, me, input.liked) };
    }),

  /** Ghim một bài của mình lên đầu trang cá nhân (mỗi người một bài), hay bỏ ghim. */
  pin: cfopAccountProcedure
    .input(postInput.extend({ pinned: z.boolean() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      if (!input.pinned) {
        if ((await findPinnedPostId(me)) === input.postId) await setPinnedPost(me, null);
        return { pinned: false };
      }
      const post = await findFeedPost(input.postId);
      if (!post || post.hiddenAt || post.accountId !== me) throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
      if (post.groupId !== null) throw new TRPCError({ code: "BAD_REQUEST", message: PIN_GROUP_POST });
      await setPinnedPost(me, post.id);
      return { pinned: true };
    }),

  deleteComment: cfopAccountProcedure
    .input(z.object({ commentId: z.number().int().positive() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const comment = await findFeedComment(input.commentId);
      if (!comment) throw new TRPCError({ code: "NOT_FOUND", message: COMMENT_NOT_FOUND });
      const me = ctx.cfopAccount.id;
      if (comment.accountId !== me) {
        const post = await findFeedPost(comment.postId);
        if (post?.accountId !== me && !canManageGroup(await roleForPost(post?.groupId ?? null, me)))
          throw new TRPCError({ code: "FORBIDDEN", message: NOT_YOURS });
      }
      await deleteFeedComment(comment.id);
      return { success: true } as const;
    }),

  /** Tác giả sửa bình luận của mình. */
  editComment: cfopAccountProcedure
    .input(z.object({ commentId: z.number().int().positive(), content: commentContent, mentions: mentionIds }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const comment = await findFeedComment(input.commentId);
      if (!comment || comment.hiddenAt) throw new TRPCError({ code: "NOT_FOUND", message: COMMENT_NOT_FOUND });
      if (comment.accountId !== me) throw new TRPCError({ code: "FORBIDDEN", message: EDIT_NOT_YOURS });
      const before = parseFeedMentions(comment.mentions);
      // Người đã nhắc từ trước vẫn giữ nếu tên còn trong nội dung; chỉ người mới nhắc mới được báo.
      const mentions = await resolveMentions(input.content, [...before.map(mention => mention.id), ...input.mentions], me, comment.postId);
      const unchanged = input.content === comment.content && mentions.length === before.length && mentions.every(mention => before.some(old => old.id === mention.id));
      if (!unchanged) await updateFeedComment(comment.id, input.content, mentions);
      const post = await findFeedPost(comment.postId);
      if (post) notifyMentions(mentions, [post.accountId, ...before.map(mention => mention.id)], me, post, input.content);
      return { success: true } as const;
    }),
});
