import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  FEED_COMMENT_MAX,
  FEED_RECORD_EVENTS,
  FEED_RECORD_KEYS,
  FEED_TEXT_MAX,
  parseFeedAchievement,
} from "../../shared/feed";
import {
  COMMENT_PAGE_SIZE,
  countFeedCommentsSince,
  countFeedPostsSince,
  deleteFeedComment,
  deleteFeedPost,
  findFeedComment,
  findFeedPost,
  findVisibleFeedPost,
  insertFeedComment,
  insertFeedPost,
  isBlockedEitherWay,
  listFeedComments,
  listFeedPosts,
  setFeedLike,
  type FeedPostRow,
} from "../db";
import { shareRecord } from "../services/feedAchievements";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";

/** Bài chỉ có lời nhắn một người đăng được trong 24 giờ. */
export const MAX_TEXT_POSTS_PER_DAY = 20;
/** Bình luận một người viết được trong một giờ. */
export const MAX_COMMENTS_PER_HOUR = 60;

const POST_NOT_FOUND = "Bài này không còn hoặc bạn không xem được.";
const COMMENT_NOT_FOUND = "Bình luận này không còn nữa.";
const NOT_YOURS = "Bạn không có quyền xoá mục này.";

const feedWrite = rateLimitMiddleware("feedWrite", () => "");
const cursorInput = z.object({ cursor: z.number().int().positive().nullish() });
const postInput = z.object({ postId: z.number().int().positive() });

function present(rows: FeedPostRow[], viewerId: number | null) {
  return rows.map(row => ({
    id: row.id,
    author: row.author,
    achievement: parseFeedAchievement(row.kind, row.details),
    text: row.text,
    createdAt: row.createdAt,
    likeCount: row.likeCount,
    commentCount: row.commentCount,
    likedByMe: row.likedByMe,
    mine: viewerId === row.author.id,
  }));
}

function page(rows: ReturnType<typeof present>, limit: number) {
  return { posts: rows, nextCursor: rows.length === limit ? rows[rows.length - 1]!.id : null };
}

async function requireVisiblePost(postId: number, viewerId: number | null) {
  const post = await findVisibleFeedPost(postId, viewerId);
  if (!post) throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
  return post;
}

const PAGE = 20;

export const feedRouter = router({
  /** Bảng tin: bài của mình, bạn bè và người mình theo dõi. */
  home: cfopAccountProcedure.input(cursorInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount.id;
    return page(present(await listFeedPosts({ kind: "home", viewerId }, input.cursor ?? null, PAGE), viewerId), PAGE);
  }),

  /** Khám phá: bài công khai của mọi người, ai cũng xem được (kể cả chưa đăng nhập). */
  explore: publicProcedure.input(cursorInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount?.id ?? null;
    return page(present(await listFeedPosts({ kind: "explore", viewerId }, input.cursor ?? null, PAGE), viewerId), PAGE);
  }),

  /** Bài của một người trên trang cá nhân, theo quyền riêng tư của họ. */
  account: publicProcedure
    .input(cursorInput.extend({ accountId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      return page(present(await listFeedPosts({ kind: "account", viewerId, accountId: input.accountId }, input.cursor ?? null, PAGE), viewerId), PAGE);
    }),

  /** Đăng một lời nhắn (không ảnh, không link xem trước). */
  create: cfopAccountProcedure
    .input(z.object({ text: z.string().trim().min(1, "Hãy viết gì đó trước khi đăng.").max(FEED_TEXT_MAX, "Bài viết tối đa 500 ký tự.") }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      if ((await countFeedPostsSince(me, "text", new Date(Date.now() - 24 * 60 * 60 * 1000))) >= MAX_TEXT_POSTS_PER_DAY)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đã đăng quá nhiều bài hôm nay. Hãy thử lại vào ngày mai." });
      const id = await insertFeedPost({ accountId: me, kind: "text", details: null, text: input.text, dedupeKey: null });
      return { id };
    }),

  /** Máy bấm giờ báo một PB mới; máy chủ chỉ đăng khi người dùng bật tự đăng thành tích. */
  shareRecord: cfopAccountProcedure
    .input(z.object({
      record: z.enum(FEED_RECORD_KEYS),
      eventId: z.enum(FEED_RECORD_EVENTS),
      valueMs: z.number().int().min(100).max(24 * 60 * 60 * 1000),
    }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => ({ posted: await shareRecord(ctx.cfopAccount.id, input) })),

  delete: cfopAccountProcedure.input(postInput).use(feedWrite).mutation(async ({ ctx, input }) => {
    const post = await findFeedPost(input.postId);
    if (!post) return { success: true } as const;
    if (post.accountId !== ctx.cfopAccount.id) throw new TRPCError({ code: "FORBIDDEN", message: NOT_YOURS });
    await deleteFeedPost(post.id);
    return { success: true } as const;
  }),

  like: cfopAccountProcedure
    .input(postInput.extend({ liked: z.boolean() }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      await requireVisiblePost(input.postId, ctx.cfopAccount.id);
      return { likeCount: await setFeedLike(input.postId, ctx.cfopAccount.id, input.liked), liked: input.liked };
    }),

  comments: publicProcedure
    .input(postInput.extend({ cursor: z.number().int().positive().nullish() }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      const post = await requireVisiblePost(input.postId, viewerId);
      const rows = await listFeedComments(input.postId, viewerId, input.cursor ?? null);
      const comments = rows.map(row => ({
        ...row,
        mine: viewerId === row.author.id,
        // Chủ bài xoá được mọi bình luận trên bài của mình.
        canDelete: viewerId !== null && (viewerId === row.author.id || viewerId === post.accountId),
      }));
      return { comments, nextCursor: rows.length === COMMENT_PAGE_SIZE ? rows[rows.length - 1]!.id : null };
    }),

  comment: cfopAccountProcedure
    .input(postInput.extend({ content: z.string().trim().min(1, "Hãy viết gì đó trước khi gửi.").max(FEED_COMMENT_MAX, "Bình luận tối đa 500 ký tự.") }))
    .use(feedWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const post = await requireVisiblePost(input.postId, me);
      if (post.accountId !== me && (await isBlockedEitherWay(me, post.accountId)))
        throw new TRPCError({ code: "NOT_FOUND", message: POST_NOT_FOUND });
      if ((await countFeedCommentsSince(me, new Date(Date.now() - 60 * 60 * 1000))) >= MAX_COMMENTS_PER_HOUR)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn bình luận quá nhanh. Hãy nghỉ một lát rồi thử lại." });
      const id = await insertFeedComment({ postId: input.postId, accountId: me, content: input.content });
      return { id };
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
        if (post?.accountId !== me) throw new TRPCError({ code: "FORBIDDEN", message: NOT_YOURS });
      }
      await deleteFeedComment(comment.id);
      return { success: true } as const;
    }),
});
