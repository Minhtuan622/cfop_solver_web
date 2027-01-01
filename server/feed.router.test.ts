import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  const feed = await vi.importActual<typeof import("./db/feed")>("./db/feed");
  const groups = await vi.importActual<typeof import("./db/groups")>("./db/groups");
  const notifications = await vi.importActual<typeof import("./db/notifications")>("./db/notifications");
  return Object.fromEntries(
    Object.entries({ ...notifications, ...social, ...feed, ...groups }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
});
vi.mock("./services/notifications", () => ({ queueNotification: vi.fn() }));

import { appRouter } from "./routers";
import * as db from "./db";
import { queueNotification } from "./services/notifications";
import { MAX_COMMENTS_PER_HOUR, MAX_TEXT_POSTS_PER_DAY, resetTrendingTagsCache } from "./routers/feed";

const mocked = vi.mocked(db);

function caller(accountId: number | null) {
  return appRouter.createCaller({
    cfopAccount: accountId === null ? null : { id: accountId },
    req: { headers: {}, socket: { remoteAddress: `10.1.${accountId ?? 0}.1` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

const author = { id: 5, displayName: "Người 5", avatarUrl: "", wcaId: null, isPrivate: false };

function postRow(id: number, extra: Partial<db.FeedPostRow> = {}): db.FeedPostRow {
  return {
    id,
    kind: "pb",
    details: { record: "single", eventId: "333", valueMs: 9840 },
    text: "",
    createdAt: new Date("2026-12-17T08:00:00Z"),
    editedAt: null,
    images: [],
    author,
    reactions: { like: 2, haha: 1, wow: 0 },
    commentCount: 1,
    myReaction: null,
    poll: null,
    ...extra,
  } as db.FeedPostRow;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.isBlockedEitherWay.mockResolvedValue(false);
  mocked.findVisibleFeedPost.mockResolvedValue({ id: 1, accountId: 5 });
  mocked.countFeedPostsSince.mockResolvedValue(0);
  mocked.countFeedCommentsSince.mockResolvedValue(0);
  mocked.accountsWithAutoPost.mockResolvedValue(new Set([9]));
});

describe("feed lists", () => {
  it("needs an account for the home feed", async () => {
    await expect(caller(null).feed.home({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("lets anyone read explore and turns stored details into an achievement", async () => {
    mocked.listFeedPosts.mockResolvedValue([postRow(7)]);
    const page = await caller(null).feed.explore({});
    expect(mocked.listFeedPosts).toHaveBeenCalledWith({ kind: "explore", viewerId: null }, null, 20);
    expect(page.nextCursor).toBeNull();
    expect(page.posts[0]).toMatchObject({
      id: 7,
      mine: false,
      achievement: { kind: "pb", record: "single", eventId: "333", valueMs: 9840 },
    });
  });

  it("shows broken details as a plain post", async () => {
    mocked.listFeedPosts.mockResolvedValue([postRow(7, { details: { eventId: "nope" } })]);
    expect((await caller(9).feed.home({})).posts[0]!.achievement).toEqual({ kind: "text" });
  });

  it("gives a cursor when the page is full", async () => {
    mocked.listFeedPosts.mockResolvedValue(Array.from({ length: 20 }, (_, index) => postRow(100 - index)));
    expect((await caller(9).feed.home({ cursor: 200 })).nextCursor).toBe(81);
    expect(mocked.listFeedPosts).toHaveBeenCalledWith({ kind: "home", viewerId: 9 }, 200, 20);
  });

  it("marks the viewer's own posts", async () => {
    mocked.listFeedPosts.mockResolvedValue([postRow(7)]);
    expect((await caller(5).feed.account({ accountId: 5 })).posts[0]!.mine).toBe(true);
  });
});

describe("sharing posts", () => {
  it("shares the original post to the profile and tells its author", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 30, accountId: 5, kind: "text", details: null, groupId: null, hiddenAt: null } as never);
    mocked.findSocialAccount.mockResolvedValue({ ...author, isPrivate: false } as never);
    mocked.insertFeedPost.mockResolvedValue(31);
    await expect(caller(9).feed.share({ postId: 30, text: "Hay quá #CFOP" })).resolves.toEqual({ id: 31 });
    expect(mocked.insertFeedPost).toHaveBeenCalledWith({ accountId: 9, kind: "share", details: { postId: 30 }, text: "Hay quá #CFOP", dedupeKey: null, groupId: null });
    expect(mocked.replaceFeedTags).toHaveBeenCalledWith(31, ["cfop"]);
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "share", actorId: 9, recipients: [5], refId: 30 }));
  });

  it("points a share of a share at the original", async () => {
    mocked.findFeedPost.mockImplementation(async id =>
      (id === 31 ? { id: 31, accountId: 7, kind: "share", details: { postId: 30 }, groupId: null, hiddenAt: null } : { id: 30, accountId: 5, kind: "text", details: null, groupId: null, hiddenAt: null }) as never);
    mocked.findSocialAccount.mockResolvedValue({ ...author, isPrivate: false } as never);
    mocked.insertFeedPost.mockResolvedValue(32);
    await caller(9).feed.share({ postId: 31, text: "" });
    expect(mocked.insertFeedPost).toHaveBeenCalledWith(expect.objectContaining({ details: { postId: 30 } }));
  });

  it("refuses group posts and posts of private accounts", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 30, accountId: 5, kind: "text", details: null, groupId: 4, hiddenAt: null } as never);
    await expect(caller(9).feed.share({ postId: 30, text: "" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findFeedPost.mockResolvedValue({ id: 30, accountId: 5, kind: "text", details: null, groupId: null, hiddenAt: null } as never);
    mocked.findSocialAccount.mockResolvedValue({ ...author, isPrivate: true } as never);
    await expect(caller(9).feed.share({ postId: 30, text: "" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertFeedPost).not.toHaveBeenCalled();
  });

  it("shows the original under a share, or nothing when the viewer cannot see it", async () => {
    mocked.listFeedPosts.mockImplementation(async scope =>
      scope.kind === "posts" ? [postRow(30, { kind: "text", details: null, text: "Gốc" })] : [postRow(31, { kind: "share", details: { postId: 30 } }), postRow(33, { kind: "share", details: { postId: 99 } })]);
    const { posts } = await caller(9).feed.explore({});
    expect(posts[0]!.shared).toMatchObject({ id: 30, text: "Gốc" });
    expect(posts[1]!.shared).toBeNull();
    expect(mocked.listFeedPosts).toHaveBeenCalledWith({ kind: "posts", viewerId: 9, postIds: [30, 99] }, null, 2);
  });
});

describe("top posts of the week", () => {
  beforeEach(() => resetTrendingTagsCache());

  it("keeps the ranking order and caches the ranking", async () => {
    mocked.listTopFeedPostIds.mockResolvedValue([8, 3]);
    mocked.listFeedPosts.mockResolvedValue([postRow(3), postRow(8)]);
    const first = await caller(null).feed.top();
    expect(first.posts.map(post => post.id)).toEqual([8, 3]);
    await caller(9).feed.top();
    expect(mocked.listTopFeedPostIds).toHaveBeenCalledTimes(1);
  });
});

describe("who reacted", () => {
  it("lists people who reacted to a post the viewer can see", async () => {
    mocked.findVisibleFeedPost.mockResolvedValue({ id: 1, accountId: 5 } as never);
    mocked.listFeedReactors.mockResolvedValue({ people: [], nextCursor: null });
    await caller(9).feed.reactors({ postId: 1, reaction: "haha", cursor: "1734600000000:7" });
    expect(mocked.listFeedReactors).toHaveBeenCalledWith(1, 9, "haha", { at: new Date(1734600000000), id: 7 });
    mocked.findVisibleFeedPost.mockResolvedValue(null);
    await expect(caller(9).feed.reactors({ postId: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("writing posts", () => {
  it("posts trimmed text", async () => {
    mocked.insertFeedPost.mockResolvedValue(12);
    await expect(caller(9).feed.create({ text: "  Sub 10 rồi  " })).resolves.toEqual({ id: 12 });
    expect(mocked.insertFeedPost).toHaveBeenCalledWith({ accountId: 9, kind: "text", details: null, text: "Sub 10 rồi", dedupeKey: null, groupId: null });
  });

  it("refuses an empty post", async () => {
    await expect(caller(9).feed.create({ text: "   " })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("caps text posts per day", async () => {
    mocked.countFeedPostsSince.mockResolvedValue(MAX_TEXT_POSTS_PER_DAY);
    await expect(caller(9).feed.create({ text: "Một bài nữa" })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(mocked.insertFeedPost).not.toHaveBeenCalled();
  });

  it("only deletes the author's own post", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 3, accountId: 5 } as Awaited<ReturnType<typeof db.findFeedPost>>);
    await expect(caller(9).feed.delete({ postId: 3 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await caller(5).feed.delete({ postId: 3 });
    expect(mocked.deleteFeedPost).toHaveBeenCalledWith(3);
  });
});

// Ảnh WebP nhỏ nhất hợp lệ về chữ ký file: "RIFF" + 4 byte + "WEBP" + phần còn lại.
const webp = `data:image/webp;base64,${Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 "), Buffer.alloc(8)]).toString("base64")}`;
const photo = { dataUrl: webp, width: 1600, height: 1200 };

describe("photos and edits", () => {
  it("posts photos without text and keeps their order", async () => {
    mocked.insertFeedPost.mockResolvedValue(12);
    await expect(caller(9).feed.create({ text: "", images: [photo, { ...photo, width: 900 }] })).resolves.toEqual({ id: 12 });
    const [postId, keep, added] = mocked.replaceFeedImages.mock.calls[0]!;
    expect(postId).toBe(12);
    expect(keep).toEqual([]);
    expect(added.map(image => image.width)).toEqual([1600, 900]);
    expect(new Set(added.map(image => image.token)).size).toBe(2);
  });

  it("refuses a fifth photo and files that are not images", async () => {
    await expect(caller(9).feed.create({ text: "a", images: Array(5).fill(photo) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(9).feed.create({ text: "a", images: [{ ...photo, dataUrl: "data:image/png;base64,PHN2Zz4=" }] }))
      .rejects.toThrow("Ảnh đính kèm không hợp lệ. Hãy chọn ảnh JPG, PNG hoặc WebP.");
    expect(mocked.insertFeedPost).not.toHaveBeenCalled();
  });

  it("drops the post when its photos fail to save", async () => {
    mocked.insertFeedPost.mockResolvedValue(12);
    mocked.replaceFeedImages.mockRejectedValueOnce(new Error("db down"));
    await expect(caller(9).feed.create({ text: "", images: [photo] })).rejects.toThrow();
    expect(mocked.deleteFeedPost).toHaveBeenCalledWith(12);
  });

  it("lists photos as image URLs and says when a post was edited", async () => {
    const editedAt = new Date("2026-12-18T01:00:00Z");
    mocked.listFeedPosts.mockResolvedValue([postRow(1, { editedAt, images: [{ id: 3, token: "abcdefghijklmnopqrstuvwx", width: 800, height: 600 }] })]);
    const { posts } = await caller(9).feed.explore({});
    expect(posts[0]).toMatchObject({ editedAt, canEdit: false, images: [{ id: 3, url: "/api/feed-image/abcdefghijklmnopqrstuvwx", width: 800, height: 600 }] });
  });

  it("lets the author edit text and photos, keeping chosen old photos", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 7, accountId: 9, kind: "text", text: "cũ", hiddenAt: null } as never);
    mocked.listFeedImages.mockResolvedValue(new Map([[7, [{ id: 1, token: "a", width: 1, height: 1 }, { id: 2, token: "b", width: 1, height: 1 }]]]));
    await caller(9).feed.edit({ postId: 7, text: " mới ", keepImageIds: [2, 99], images: [photo] });
    const [postId, keep, added] = mocked.replaceFeedImages.mock.calls[0]!;
    expect([postId, keep, added.length]).toEqual([7, [2], 1]);
    expect(mocked.updateFeedPostText).toHaveBeenCalledWith(7, "mới");
  });

  it("does not touch photos when only the text changes", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 7, accountId: 9, kind: "pb", text: "cũ", hiddenAt: null } as never);
    mocked.listFeedImages.mockResolvedValue(new Map([[7, [{ id: 1, token: "a", width: 1, height: 1 }]]]));
    await caller(9).feed.edit({ postId: 7, text: "", keepImageIds: [1] });
    expect(mocked.replaceFeedImages).not.toHaveBeenCalled();
    expect(mocked.updateFeedPostText).toHaveBeenCalledWith(7, "");
  });

  it("refuses edits from anyone but the author, and empty text posts", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 7, accountId: 5, kind: "text", text: "cũ", hiddenAt: null } as never);
    mocked.listFeedImages.mockResolvedValue(new Map());
    await expect(caller(9).feed.edit({ postId: 7, text: "chen ngang" })).rejects.toThrow("Bạn chỉ sửa được bài và bình luận của mình.");
    await expect(caller(5).feed.edit({ postId: 7, text: "" })).rejects.toThrow("Hãy viết gì đó hoặc thêm ảnh trước khi đăng.");
    expect(mocked.updateFeedPostText).not.toHaveBeenCalled();
  });

  it("lets only the author edit a comment", async () => {
    mocked.findFeedComment.mockResolvedValue({ id: 4, postId: 1, accountId: 9, content: "cũ", hiddenAt: null } as never);
    await caller(9).feed.editComment({ commentId: 4, content: " sửa rồi " });
    expect(mocked.updateFeedComment).toHaveBeenCalledWith(4, "sửa rồi", []);
    await expect(caller(5).feed.editComment({ commentId: 4, content: "của tôi" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.updateFeedComment).toHaveBeenCalledTimes(1);
  });
});

describe("sharing PBs", () => {
  it("posts one PB card per event and day", async () => {
    mocked.insertFeedPost.mockResolvedValue(4);
    await expect(caller(9).feed.shareRecord({ record: "ao5", eventId: "333", valueMs: 11234 })).resolves.toEqual({ posted: true });
    expect(mocked.insertFeedPost).toHaveBeenCalledWith(expect.objectContaining({
      accountId: 9,
      kind: "pb",
      dedupeKey: expect.stringMatching(/^pb:333:\d{4}-\d{2}-\d{2}$/),
    }));
    expect(mocked.mergeFeedPostDetails).not.toHaveBeenCalled();
  });

  it("merges later records of the day into the same card", async () => {
    let stored: unknown = { record: "ao5", eventId: "333", valueMs: 11130 };
    mocked.insertFeedPost.mockResolvedValue(null);
    mocked.mergeFeedPostDetails.mockImplementation(async (_account, _key, merge) => {
      const next = merge(stored);
      if (next === null) return false;
      stored = next;
      return true;
    });
    await expect(caller(9).feed.shareRecord({ record: "single", eventId: "333", valueMs: 8940 })).resolves.toEqual({ posted: true });
    await expect(caller(9).feed.shareRecord({ record: "ao12", eventId: "333", valueMs: 11740 })).resolves.toEqual({ posted: true });
    await expect(caller(9).feed.shareRecord({ record: "ao5", eventId: "333", valueMs: 11500 })).resolves.toEqual({ posted: false });
    expect(stored).toEqual({ record: "single", eventId: "333", valueMs: 8940, more: [{ record: "ao5", valueMs: 11130 }, { record: "ao12", valueMs: 11740 }] });
  });

  it("does nothing when the person turned auto-posting off", async () => {
    mocked.accountsWithAutoPost.mockResolvedValue(new Set());
    await expect(caller(9).feed.shareRecord({ record: "single", eventId: "333", valueMs: 9500 })).resolves.toEqual({ posted: false });
    expect(mocked.insertFeedPost).not.toHaveBeenCalled();
  });

  it("refuses events whose score is not a time", async () => {
    await expect(caller(9).feed.shareRecord({ record: "single", eventId: "333fm" as "333", valueMs: 28000 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("likes and comments", () => {
  it("likes a post the viewer can see", async () => {
    mocked.setFeedReaction.mockResolvedValue({ previous: null, reactions: { like: 2, haha: 1, wow: 0 } });
    await expect(caller(9).feed.like({ postId: 1, liked: true })).resolves.toEqual({ likeCount: 3, liked: true });
    expect(mocked.setFeedReaction).toHaveBeenCalledWith(1, 9, "like");
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "like", actorId: 9, recipients: [5], refId: 1 }));
  });

  it("notifies the author only for a first reaction", async () => {
    mocked.setFeedReaction.mockResolvedValue({ previous: "like", reactions: { like: 0, haha: 1, wow: 0 } });
    await caller(9).feed.react({ postId: 1, reaction: "haha" });
    await caller(9).feed.like({ postId: 1, liked: false });
    expect(queueNotification).not.toHaveBeenCalled();
  });

  it("sets, switches and removes a reaction", async () => {
    mocked.setFeedReaction.mockResolvedValue({ previous: null, reactions: { like: 0, haha: 0, wow: 1 } });
    await expect(caller(9).feed.react({ postId: 1, reaction: "wow" })).resolves.toEqual({ reactions: { like: 0, haha: 0, wow: 1 }, myReaction: "wow" });
    expect(queueNotification).toHaveBeenCalledTimes(1);
    mocked.setFeedReaction.mockResolvedValue({ previous: "wow", reactions: { like: 0, haha: 0, wow: 0 } });
    await expect(caller(9).feed.react({ postId: 1, reaction: null })).resolves.toMatchObject({ myReaction: null });
    expect(mocked.setFeedReaction).toHaveBeenLastCalledWith(1, 9, null);
    await expect(caller(9).feed.react({ postId: 1, reaction: "angry" as "wow" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("shows reaction counts, the viewer's reaction and the total like count", async () => {
    mocked.listFeedPosts.mockResolvedValue([postRow(7, { myReaction: "haha" })]);
    expect((await caller(9).feed.home({})).posts[0]).toMatchObject({
      likeCount: 3,
      reactions: { like: 2, haha: 1, wow: 0 },
      myReaction: "haha",
      likedByMe: true,
    });
  });

  it("notifies the author of a comment with its text", async () => {
    mocked.insertFeedComment.mockResolvedValue(4);
    await caller(9).feed.comment({ postId: 1, content: "Sub 10 rồi kìa" });
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "comment", recipients: [5], snippet: "Sub 10 rồi kìa" }));
  });

  it("hides posts the viewer cannot see", async () => {
    mocked.findVisibleFeedPost.mockResolvedValue(null);
    await expect(caller(9).feed.like({ postId: 1, liked: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(caller(9).feed.comment({ postId: 1, content: "Đỉnh quá" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocked.setFeedReaction).not.toHaveBeenCalled();
    expect(mocked.insertFeedComment).not.toHaveBeenCalled();
  });

  it("caps comments per hour", async () => {
    mocked.countFeedCommentsSince.mockResolvedValue(MAX_COMMENTS_PER_HOUR);
    await expect(caller(9).feed.comment({ postId: 1, content: "Thêm một câu" })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("lets the post's author delete anyone's comment but not a stranger", async () => {
    mocked.findFeedComment.mockResolvedValue({ id: 8, postId: 1, accountId: 9 } as Awaited<ReturnType<typeof db.findFeedComment>>);
    mocked.findFeedPost.mockResolvedValue({ id: 1, accountId: 5 } as Awaited<ReturnType<typeof db.findFeedPost>>);
    await expect(caller(6).feed.deleteComment({ commentId: 8 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await caller(5).feed.deleteComment({ commentId: 8 });
    await caller(9).feed.deleteComment({ commentId: 8 });
    expect(mocked.deleteFeedComment).toHaveBeenCalledTimes(2);
  });

  it("tells each comment whether the viewer may delete it", async () => {
    mocked.listFeedComments.mockResolvedValue([
      { id: 1, postId: 1, content: "a", createdAt: new Date(), author: { ...author, id: 9 } },
      { id: 2, postId: 1, content: "b", createdAt: new Date(), author: { ...author, id: 6 } },
    ]);
    const { comments, nextCursor } = await caller(9).feed.comments({ postId: 1 });
    expect(nextCursor).toBeNull();
    expect(comments.map(row => [row.mine, row.canDelete])).toEqual([[true, true], [false, false]]);
    const asAuthor = await caller(5).feed.comments({ postId: 1 });
    expect(asAuthor.comments.every(row => row.canDelete)).toBe(true);
  });
});

describe("reporting posts and comments", () => {
  beforeEach(() => {
    mocked.findOpenReport.mockResolvedValue(null);
    mocked.countReportsSince.mockResolvedValue(0);
  });

  it("reports a visible post", async () => {
    await caller(9).social.report({ targetType: "post", targetId: 1, reason: "spam" });
    expect(mocked.createReport).toHaveBeenCalledWith(expect.objectContaining({ reporterId: 9, targetType: "post", targetId: 1 }));
  });

  it("refuses to report one's own post or a hidden comment", async () => {
    await expect(caller(5).social.report({ targetType: "post", targetId: 1, reason: "spam" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findFeedComment.mockResolvedValue({ id: 8, postId: 1, accountId: 6, hiddenAt: new Date() } as Awaited<ReturnType<typeof db.findFeedComment>>);
    await expect(caller(9).social.report({ targetType: "comment", targetId: 8, reason: "spam" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("group posts", () => {
  const openGroup = { id: 4, name: "CLB", description: "", joinPolicy: "open", ownerId: 1, memberCount: 3, createdAt: new Date(0) } as const;

  it("only lets members post in a group", async () => {
    mocked.groupRole.mockResolvedValue(null);
    await expect(caller(9).feed.create({ text: "Chào nhóm", groupId: 4 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.groupRole.mockResolvedValue("member");
    mocked.insertFeedPost.mockResolvedValue(20);
    await expect(caller(9).feed.create({ text: "Chào nhóm", groupId: 4 })).resolves.toEqual({ id: 20 });
    expect(mocked.insertFeedPost).toHaveBeenCalledWith(expect.objectContaining({ accountId: 9, groupId: 4 }));
  });

  it("shows an open group's posts to anyone but an invite group's only to members", async () => {
    mocked.findGroup.mockResolvedValue({ ...openGroup });
    mocked.listFeedPosts.mockResolvedValue([postRow(7)]);
    await expect(caller(null).feed.group({ groupId: 4 })).resolves.toMatchObject({ posts: [{ id: 7, canDelete: false }] });
    mocked.findGroup.mockResolvedValue({ ...openGroup, joinPolicy: "invite" });
    mocked.groupRole.mockResolvedValue(null);
    await expect(caller(9).feed.group({ groupId: 4 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.groupRole.mockResolvedValue("admin");
    await expect(caller(9).feed.group({ groupId: 4 })).resolves.toMatchObject({ posts: [{ id: 7, canDelete: true }] });
  });

  it("lets group managers delete members' posts", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 3, accountId: 5, groupId: 4 } as Awaited<ReturnType<typeof db.findFeedPost>>);
    mocked.groupRole.mockResolvedValue("member");
    await expect(caller(9).feed.delete({ postId: 3 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.groupRole.mockResolvedValue("owner");
    await caller(9).feed.delete({ postId: 3 });
    expect(mocked.deleteFeedPost).toHaveBeenCalledWith(3);
  });

  it("asks people outside the group to join before liking", async () => {
    mocked.findVisibleFeedPost.mockResolvedValue({ id: 1, accountId: 5, groupId: 4 });
    mocked.groupRole.mockResolvedValue(null);
    await expect(caller(9).feed.like({ postId: 1, liked: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.setFeedReaction).not.toHaveBeenCalled();
  });
});

describe("polls", () => {
  const poll = { options: [{ id: 11, label: "Roux", votes: 1 }, { id: 12, label: "CFOP", votes: 3 }], totalVotes: 4, myOptionId: null };

  it("creates a post with a poll", async () => {
    mocked.insertFeedPost.mockResolvedValue(30);
    await caller(9).feed.create({ text: "Bạn giải 3x3 theo cách nào?", poll: [" CFOP ", "Roux", "ZZ"] });
    expect(mocked.insertFeedPoll).toHaveBeenCalledWith(30, ["CFOP", "Roux", "ZZ"]);
  });

  it("needs a question and 2 to 4 different options", async () => {
    await expect(caller(9).feed.create({ text: "", poll: ["CFOP", "Roux"] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(9).feed.create({ text: "Chọn đi", poll: ["CFOP"] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(9).feed.create({ text: "Chọn đi", poll: ["CFOP", "cfop"] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(9).feed.create({ text: "Chọn đi", poll: ["a", "b", "c", "d", "e"] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertFeedPost).not.toHaveBeenCalled();
  });

  it("drops the post when saving the poll fails", async () => {
    mocked.insertFeedPost.mockResolvedValue(31);
    mocked.insertFeedPoll.mockRejectedValue(new Error("db down"));
    await expect(caller(9).feed.create({ text: "Chọn đi", poll: ["CFOP", "Roux"] })).rejects.toThrow();
    expect(mocked.deleteFeedPost).toHaveBeenCalledWith(31);
  });

  it("votes only for an option of that post", async () => {
    mocked.listFeedPolls.mockResolvedValue(new Map([[1, poll]]));
    mocked.voteFeedPoll.mockResolvedValue({ ...poll, myOptionId: 12 });
    await expect(caller(9).feed.vote({ postId: 1, optionId: 12 })).resolves.toMatchObject({ poll: { myOptionId: 12 } });
    expect(mocked.voteFeedPoll).toHaveBeenCalledWith(1, 9, 12);
    await expect(caller(9).feed.vote({ postId: 1, optionId: 99 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.listFeedPolls.mockResolvedValue(new Map());
    await expect(caller(9).feed.vote({ postId: 1, optionId: null })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("keeps non-members of a group from voting", async () => {
    mocked.findVisibleFeedPost.mockResolvedValue({ id: 1, accountId: 5, groupId: 3 });
    mocked.groupRole.mockResolvedValue(null);
    await expect(caller(9).feed.vote({ postId: 1, optionId: 11 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.voteFeedPoll).not.toHaveBeenCalled();
  });
});

describe("mentions in comments", () => {
  beforeEach(() => {
    mocked.insertFeedComment.mockResolvedValue(4);
    mocked.findMentionTargets.mockImplementation(async ids =>
      [...ids].map(id => ({ id, name: `Người ${id}` })));
  });

  it("notifies people named in the text, but not the post author twice or the writer", async () => {
    await caller(9).feed.comment({ postId: 1, content: "@Người 7 @Người 5 @Người 9 xem nè", mentions: [7, 5, 9, 8] });
    expect(mocked.findMentionTargets).toHaveBeenCalledWith([7, 5, 8]);
    expect(mocked.insertFeedComment).toHaveBeenCalledWith(expect.objectContaining({
      mentions: [{ id: 7, name: "Người 7" }, { id: 5, name: "Người 5" }],
    }));
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "comment", recipients: [5] }));
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({
      kind: "mention", recipients: [7], refId: 1, ref: { postGroupId: null, postAuthorId: 5 },
    }));
  });

  it("drops people who are blocked or cannot see the post", async () => {
    mocked.isBlockedEitherWay.mockImplementation(async (_me, other) => other === 7);
    mocked.findVisibleFeedPost.mockImplementation(async (_postId, viewerId) => (viewerId === 8 ? null : { id: 1, accountId: 5 }) as never);
    await caller(9).feed.comment({ postId: 1, content: "@Người 7 @Người 8 @Người 6", mentions: [7, 8, 6] });
    expect(mocked.insertFeedComment).toHaveBeenCalledWith(expect.objectContaining({ mentions: [{ id: 6, name: "Người 6" }] }));
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "mention", recipients: [6] }));
  });

  it("only notifies people newly named when a comment is edited", async () => {
    mocked.findFeedComment.mockResolvedValue({ id: 4, postId: 1, accountId: 9, content: "@Người 7 hi", mentions: [{ id: 7, name: "Người 7" }], hiddenAt: null } as never);
    mocked.findFeedPost.mockResolvedValue({ id: 1, accountId: 5, groupId: null } as never);
    await caller(9).feed.editComment({ commentId: 4, content: "@Người 7 @Người 6 hi", mentions: [6] });
    expect(mocked.updateFeedComment).toHaveBeenCalledWith(4, "@Người 7 @Người 6 hi", [{ id: 7, name: "Người 7" }, { id: 6, name: "Người 6" }]);
    expect(queueNotification).toHaveBeenCalledTimes(1);
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "mention", recipients: [6] }));
  });

  it("saves and notifies people named in a new post", async () => {
    mocked.insertFeedPost.mockResolvedValue(12);
    mocked.findVisibleFeedPost.mockResolvedValue({ id: 12, accountId: 9 } as never);
    await caller(9).feed.create({ text: "Tập OH với @Người 7 không", mentions: [7, 8] });
    expect(mocked.setFeedPostMentions).toHaveBeenCalledWith(12, [{ id: 7, name: "Người 7" }]);
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({
      kind: "post_mention", actorId: 9, recipients: [7], refId: 12, ref: { postId: 12, postGroupId: null, postAuthorId: 9 },
    }));
  });

  it("only notifies people newly named when a post is edited", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 12, accountId: 9, kind: "text", text: "@Người 7 hi", groupId: null, hiddenAt: null, mentions: [{ id: 7, name: "Người 7" }] } as never);
    mocked.listFeedImages.mockResolvedValue(new Map());
    mocked.findVisibleFeedPost.mockResolvedValue({ id: 12, accountId: 9 } as never);
    await caller(9).feed.edit({ postId: 12, text: "@Người 7 @Người 6 hi", mentions: [6] });
    expect(mocked.setFeedPostMentions).toHaveBeenCalledWith(12, [{ id: 7, name: "Người 7" }, { id: 6, name: "Người 6" }]);
    expect(queueNotification).toHaveBeenCalledTimes(1);
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "post_mention", recipients: [6] }));
  });

  it("suggests friends and followees for the @ list", async () => {
    mocked.listMentionCandidates.mockResolvedValue([{ id: 7, displayName: "Người 7", avatarUrl: null }]);
    const result = await caller(9).feed.mentionCandidates({ query: "Ng" });
    expect(mocked.listMentionCandidates).toHaveBeenCalledWith(9, "Ng");
    expect(result.people).toHaveLength(1);
  });
});

describe("attaching a solve", () => {
  const solve = { eventId: "333oh", elapsedMs: 15230, penalty: "+2" as const, scramble: "R U  R' F2", solution: "y R U R'", moves: 3, splits: [{ phase: "Cross", ms: 2100 }] };

  it("saves the solve as a solve post, text optional", async () => {
    mocked.insertFeedPost.mockResolvedValue(11);
    await caller(9).feed.create({ text: "", solve });
    expect(mocked.insertFeedPost).toHaveBeenCalledWith(expect.objectContaining({
      kind: "solve",
      details: expect.objectContaining({ eventId: "333oh", scramble: "R U R' F2", penalty: "+2" }),
    }));
    expect(mocked.countFeedPostsSince).toHaveBeenCalledWith(9, ["text", "solve", "share"], expect.any(Date));
  });

  it("keeps explicit video and Smart Cube provenance across writing and reading the stored JSON", async () => {
    mocked.insertFeedPost.mockResolvedValue(11);
    const video = { eventId: "333", elapsedMs: 1800, penalty: "none" as const, scramble: "R U", solution: "U' R L' R' L R'",
      source: "video" as const, moves: 6, splits: [{ phase: "PLL", ms: 800 }] };
    const smart = { ...solve, source: "smartcube" as const };
    for (const attached of [video, smart]) {
      await caller(9).feed.create({ text: "", solve: attached });
      const stored = mocked.insertFeedPost.mock.calls.at(-1)![0].details;
      const expected = { ...attached, scramble: attached.scramble.replace(/\s+/g, " "), splits: attached.source === "video" ? [] : attached.splits };
      expect(stored).toEqual(expected);
      // The recipient deserializes the exact blob produced by create, not a separately authored test payload.
      mocked.listFeedPosts.mockResolvedValue([postRow(11, { kind: "solve", details: JSON.parse(JSON.stringify(stored)) })]);
      expect((await caller(null).feed.explore({})).posts[0]!.achievement).toEqual({ kind: "solve", ...expected });
    }
  });

  it("rejects unsupported provenance on new posts without breaking the legacy reader", async () => {
    const unsupportedSource = { ...solve, source: "unknown" };
    const unsupportedVideoEvent = { ...solve, source: "video" };
    await expect(caller(9).feed.create({ text: "", solve: unsupportedSource })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(9).feed.create({ text: "", solve: unsupportedVideoEvent })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(9).feed.create({ text: "", solve: { ...solve, eventId: "333", elapsedMs: 0, source: "video" as const } })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertFeedPost).not.toHaveBeenCalled();
    const legacy = { ...solve, scramble: "R U R' F2" };
    mocked.listFeedPosts.mockResolvedValue([postRow(11, { kind: "solve", details: { ...legacy, source: "unknown" } }),
      postRow(12, { kind: "solve", details: legacy })]);
    const { posts } = await caller(null).feed.explore({});
    expect(posts.map(post => post.achievement)).toEqual([{ kind: "solve", ...legacy }, { kind: "solve", ...legacy }]);
  });

  it("rejects scrambles with anything but move notation", async () => {
    await expect(caller(9).feed.create({ text: "", solve: { ...solve, scramble: "<img src=x>" } })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(9).feed.create({ text: "", solve: { ...solve, eventId: "abc" } })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertFeedPost).not.toHaveBeenCalled();
  });
});

describe("saved posts, hashtags and single posts", () => {
  it("saves a post you can see and lists your saved posts", async () => {
    await expect(caller(3).feed.save({ postId: 1, saved: true })).resolves.toEqual({ saved: true });
    expect(mocked.setFeedSave).toHaveBeenCalledWith(3, 1, true);
    mocked.findVisibleFeedPost.mockResolvedValue(null);
    await expect(caller(3).feed.save({ postId: 1, saved: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(caller(3).feed.save({ postId: 1, saved: false })).resolves.toEqual({ saved: false });
    mocked.listFeedPosts.mockResolvedValue([postRow(7, { saved: true })]);
    const page = await caller(3).feed.saved({});
    expect(mocked.listFeedPosts).toHaveBeenCalledWith({ kind: "saved", viewerId: 3 }, null, 20);
    expect(page.posts[0]).toMatchObject({ id: 7, saved: true });
    await expect(caller(null).feed.saved({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("lists posts for a hashtag, matching case and the # sign", async () => {
    mocked.listFeedPosts.mockResolvedValue([postRow(8)]);
    await caller(null).feed.tag({ tag: "#3x3OH" });
    expect(mocked.listFeedPosts).toHaveBeenCalledWith({ kind: "tag", viewerId: null, tag: "3x3oh" }, null, 20);
    await expect(caller(null).feed.tag({ tag: "a b" })).resolves.toEqual({ posts: [], nextCursor: null });
    expect(mocked.listFeedPosts).toHaveBeenCalledTimes(1);
  });

  it("writes the hashtags of a new or edited post", async () => {
    mocked.insertFeedPost.mockResolvedValue(30);
    await caller(3).feed.create({ text: "Sub 9 rồi #3x3OH #cfop #CFOP" });
    expect(mocked.replaceFeedTags).toHaveBeenCalledWith(30, ["3x3oh", "cfop"]);
    mocked.findFeedPost.mockResolvedValue({ id: 30, accountId: 3, kind: "text", text: "Sub 9 rồi #3x3OH", hiddenAt: null } as never);
    mocked.listFeedImages.mockResolvedValue(new Map());
    await caller(3).feed.edit({ postId: 30, text: "Sub 9 rồi #4x4" });
    expect(mocked.replaceFeedTags).toHaveBeenLastCalledWith(30, ["4x4"]);
  });

  it("opens one post by link, or says it is not there", async () => {
    mocked.listFeedPosts.mockResolvedValue([postRow(9)]);
    await expect(caller(null).feed.post({ postId: 9 })).resolves.toMatchObject({ id: 9 });
    expect(mocked.listFeedPosts).toHaveBeenCalledWith({ kind: "post", viewerId: null, postId: 9 }, null, 1);
    mocked.listFeedPosts.mockResolvedValue([]);
    await expect(caller(null).feed.post({ postId: 9 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("hiding posts and hashtag suggestions", () => {
  beforeEach(() => resetTrendingTagsCache());

  it("hides a post you can see from your own feeds, and shows it again", async () => {
    await expect(caller(3).feed.hide({ postId: 1, hidden: true })).resolves.toEqual({ hidden: true });
    expect(mocked.setFeedHidden).toHaveBeenCalledWith(3, 1, true);
    mocked.findVisibleFeedPost.mockResolvedValue(null);
    await expect(caller(3).feed.hide({ postId: 1, hidden: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    // Hiện lại thì luôn được, kể cả khi bài đã không còn xem được.
    await expect(caller(3).feed.hide({ postId: 1, hidden: false })).resolves.toEqual({ hidden: false });
    expect(mocked.setFeedHidden).toHaveBeenLastCalledWith(3, 1, false);
    await expect(caller(null).feed.hide({ postId: 1, hidden: true })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("keeps trending hashtags for a while instead of counting on every request", async () => {
    mocked.listTrendingTags.mockResolvedValue([{ tag: "3x3oh", posts: 12 }]);
    await expect(caller(null).feed.trendingTags()).resolves.toEqual({ tags: [{ tag: "3x3oh", posts: 12 }] });
    await Promise.all([caller(3).feed.trendingTags(), caller(4).feed.trendingTags()]);
    expect(mocked.listTrendingTags).toHaveBeenCalledTimes(1);
    const [since, limit] = mocked.listTrendingTags.mock.calls[0]!;
    expect(Date.now() - since.getTime()).toBeGreaterThan(6.9 * 24 * 60 * 60 * 1000);
    expect(limit).toBe(10);
  });

  it("suggests hashtags by what is typed after #", async () => {
    mocked.suggestFeedTags.mockResolvedValue([{ tag: "cfop", posts: 4 }]);
    await expect(caller(3).feed.tagSuggest({ query: "#CF" })).resolves.toEqual({ tags: [{ tag: "cfop", posts: 4 }] });
    expect(mocked.suggestFeedTags).toHaveBeenCalledWith("cf", 6);
    await expect(caller(3).feed.tagSuggest({ query: "a%" })).resolves.toEqual({ tags: [] });
    await expect(caller(3).feed.tagSuggest({ query: "" })).resolves.toEqual({ tags: [] });
    expect(mocked.suggestFeedTags).toHaveBeenCalledTimes(1);
    await expect(caller(null).feed.tagSuggest({ query: "cf" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("comment replies, comment likes and pinned posts", () => {
  const comment = (extra: Record<string, unknown> = {}) =>
    ({ id: 50, postId: 1, accountId: 6, parentId: null, hiddenAt: null, content: "Hay quá", mentions: null, ...extra }) as never;

  it("attaches a reply to the first comment and tells its author", async () => {
    mocked.findFeedComment.mockResolvedValue(comment());
    mocked.insertFeedComment.mockResolvedValue(51);
    await expect(caller(3).feed.comment({ postId: 1, content: "Cảm ơn nha", parentId: 50 })).resolves.toEqual({ id: 51, parentId: 50 });
    expect(mocked.insertFeedComment).toHaveBeenCalledWith(expect.objectContaining({ postId: 1, accountId: 3, parentId: 50 }));
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "reply", recipients: [6], refId: 1 }));
  });

  it("keeps replies one level deep and refuses a comment from another post", async () => {
    mocked.findFeedComment.mockResolvedValue(comment({ id: 52, parentId: 50 }));
    mocked.insertFeedComment.mockResolvedValue(53);
    await caller(3).feed.comment({ postId: 1, content: "Đồng ý", parentId: 52 });
    expect(mocked.insertFeedComment).toHaveBeenLastCalledWith(expect.objectContaining({ parentId: 50 }));
    mocked.findFeedComment.mockResolvedValue(comment({ postId: 2 }));
    await expect(caller(3).feed.comment({ postId: 1, content: "Lạc chỗ", parentId: 50 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("does not send a reply notice to the post author, who already gets the comment notice", async () => {
    mocked.findFeedComment.mockResolvedValue(comment({ accountId: 5 }));
    mocked.findVisibleFeedPost.mockResolvedValue({ id: 1, accountId: 5 });
    mocked.insertFeedComment.mockResolvedValue(54);
    await caller(3).feed.comment({ postId: 1, content: "Ừ", parentId: 50 });
    expect(vi.mocked(queueNotification).mock.calls.map(([event]) => event.kind)).toEqual(["comment"]);
  });

  it("likes and unlikes a comment", async () => {
    mocked.findFeedComment.mockResolvedValue(comment());
    mocked.setCommentLike.mockResolvedValue(4);
    await expect(caller(3).feed.likeComment({ commentId: 50, liked: true })).resolves.toEqual({ liked: true, likeCount: 4 });
    expect(mocked.setCommentLike).toHaveBeenCalledWith(50, 3, true);
    mocked.findVisibleFeedPost.mockResolvedValue(null);
    await expect(caller(3).feed.likeComment({ commentId: 50, liked: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.setCommentLike.mockResolvedValue(3);
    await expect(caller(3).feed.likeComment({ commentId: 50, liked: false })).resolves.toEqual({ liked: false, likeCount: 3 });
  });

  it("pins only your own profile post, and shows it first on your profile", async () => {
    mocked.findFeedPost.mockResolvedValue({ id: 9, accountId: 3, groupId: null, hiddenAt: null } as never);
    await expect(caller(3).feed.pin({ postId: 9, pinned: true })).resolves.toEqual({ pinned: true });
    expect(mocked.setPinnedPost).toHaveBeenCalledWith(3, 9);
    await expect(caller(4).feed.pin({ postId: 9, pinned: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.findFeedPost.mockResolvedValue({ id: 9, accountId: 3, groupId: 7, hiddenAt: null } as never);
    await expect(caller(3).feed.pin({ postId: 9, pinned: true })).rejects.toMatchObject({ code: "BAD_REQUEST" });

    mocked.findPinnedPostId.mockResolvedValue(9);
    const own = { ...author, id: 3 };
    mocked.listFeedPosts.mockImplementation(async scope =>
      scope.kind === "post" ? [postRow(9, { author: own, groupId: null })] : [postRow(12, { author: own, groupId: null }), postRow(9, { author: own, groupId: null })]);
    const page = await caller(null).feed.account({ accountId: 3 });
    expect(page.posts.map(post => [post.id, post.pinned])).toEqual([[9, true], [12, false]]);
    await caller(null).feed.account({ accountId: 3, cursor: 12 });
    expect(mocked.findPinnedPostId).toHaveBeenCalledTimes(1);

    mocked.findPinnedPostId.mockResolvedValue(9);
    await expect(caller(3).feed.pin({ postId: 9, pinned: false })).resolves.toEqual({ pinned: false });
    expect(mocked.setPinnedPost).toHaveBeenLastCalledWith(3, null);
  });
});

describe("searching posts", () => {
  it("searches the newest posts by text, and ignores one letter", async () => {
    mocked.searchFloorPostId.mockResolvedValue(500);
    mocked.listFeedPosts.mockResolvedValue([postRow(900)]);
    const page = await caller(null).feed.search({ query: "  sub   10 " });
    expect(mocked.listFeedPosts).toHaveBeenCalledWith({ kind: "search", viewerId: null, query: "sub 10", floorId: 500 }, null, 20);
    expect(page.posts.map(post => post.id)).toEqual([900]);
    await expect(caller(3).feed.search({ query: "a" })).resolves.toEqual({ posts: [], nextCursor: null });
    expect(mocked.listFeedPosts).toHaveBeenCalledTimes(1);
  });
});

describe("solving a post's scramble together", () => {
  const original = { eventId: "333", elapsedMs: 12_000, penalty: "none", scramble: "R U R' U'", solution: "", moves: 0, splits: [] };
  const mine = { eventId: "333" as const, elapsedMs: 10_500, penalty: "none" as const, scramble: "R U  R' U'" };

  beforeEach(() => {
    mocked.findFeedPost.mockResolvedValue({ id: 1, accountId: 5, kind: "solve", details: original } as never);
  });

  it("accepts a solve of the same scramble without any text", async () => {
    mocked.insertFeedComment.mockResolvedValue(3);
    await expect(caller(9).feed.comment({ postId: 1, content: "", solve: mine })).resolves.toMatchObject({ id: 3 });
    expect(mocked.insertFeedComment).toHaveBeenCalledWith(expect.objectContaining({ content: "", solve: expect.objectContaining({ elapsedMs: 10_500 }) }));
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ kind: "comment", snippet: "10.50" }));
  });

  it("refuses a solve of a different scramble and an empty comment", async () => {
    await expect(caller(9).feed.comment({ postId: 1, content: "", solve: { ...mine, scramble: "F R U" } })).rejects.toThrow("Lần giải này không khớp scramble của bài.");
    await expect(caller(9).feed.comment({ postId: 1, content: "  " })).rejects.toThrow("Hãy viết gì đó trước khi gửi.");
    expect(mocked.insertFeedComment).not.toHaveBeenCalled();
  });

  it("ranks each person's best solve with the poster's own, DNF last", async () => {
    const person = (id: number) => ({ id, displayName: `Người ${id}`, avatarUrl: "" });
    mocked.findSocialAccount.mockResolvedValue(person(5) as never);
    mocked.listSolveReplies.mockResolvedValue([
      { accountId: 9, author: person(9), solve: { ...mine, elapsedMs: 13_000 } },
      { accountId: 7, author: person(7), solve: { ...mine, elapsedMs: 9_000, penalty: "DNF" } },
      { accountId: 9, author: person(9), solve: { ...mine, elapsedMs: 11_000 } },
    ] as never);
    const board = await caller(9).feed.solveBoard({ postId: 1 });
    expect(board.total).toBe(3);
    expect(board.rows.map(row => [row.rank, row.person.id, row.elapsedMs])).toEqual([[1, 9, 11_000], [2, 5, 12_000], [3, 7, 9_000]]);
    expect(board.mine).toMatchObject({ rank: 1, isMe: true });
  });
});
