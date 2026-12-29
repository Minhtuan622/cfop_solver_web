import type { Handlers } from "./h";

export const LONG = "Câu lạc bộ Rubik thành phố Hồ Chí Minh và các tỉnh lân cận mùa giải cuối năm";
export const post = (id: number, extra: Record<string, unknown> = {}) => ({
  id, author: { id: 900 + id, displayName: `Người viết ${id} tên rất dài để thử rút gọn`, avatarUrl: null }, achievement: { kind: "text" }, text: `Bài số ${id}. `.repeat(12), images: [],
  createdAt: "2026-12-20T00:00:00.000Z", editedAt: null, likeCount: 1234, reactions: { like: 1200, haha: 30, wow: 4 }, myReaction: null, commentCount: 1000, likedByMe: false, poll: null,
  mine: false, canEdit: false, canDelete: false, saved: false, canShare: true, shared: null, group: null, mentions: [], ...extra,
});
const comment = (id: number, parentId: number | null) => ({ id, parentId, author: { id: 950 + id, displayName: `Người bình luận ${id}`, avatarUrl: null }, content: "Hay quá", mentions: [], createdAt: "2026-12-21T00:00:00.000Z", editedAt: null, likeCount: 0, likedByMe: false, mine: false, canEdit: false, canDelete: false });
export const social: Handlers = {
  "feed.explore": { posts: [post(1), post(2, { shared: post(3), achievement: { kind: "share" } })], nextCursor: null },
  "feed.friends": { posts: [post(1), post(2, { shared: post(3), achievement: { kind: "share" } })], nextCursor: null }, "feed.list": { posts: [post(1), post(2)], nextCursor: null },
  "feed.home": { posts: [post(1), post(2)], nextCursor: null }, "feed.saved": { posts: [post(1, { saved: true })], nextCursor: null }, "feed.account": { posts: [post(1)], nextCursor: null }, "feed.group": { posts: [post(1)], nextCursor: null }, "feed.tag": { posts: [post(1)], nextCursor: null },
  "feed.post": post(1, { shared: post(2), achievement: { kind: "share" } }), "feed.comments": { comments: [comment(1, null), comment(2, 1)], nextCursor: null },
  "groups.get": { id: 5, name: LONG, description: "Giới thiệu. ".repeat(10), joinPolicy: "open", memberCount: 12, myRole: "owner", canRead: true, invited: false }, "groups.members": Array.from({ length: 9 }, (_, i) => ({ person: { id: 900 + i, displayName: `Thành viên ${i}`, avatarUrl: null }, role: "member" })),
  "chat.group": { conversationId: 30 },
  "chat.thread": (input: any) => ({ id: input.conversationId, kind: input.conversationId === 30 ? "group" : "direct", person: input.conversationId === 30 ? null : { id: 910, displayName: "Lan", avatarUrl: "", wcaId: null, isPrivate: false, canSend: true }, online: false, group: input.conversationId === 30 ? { id: 5, name: LONG, memberCount: 12 } : null, canSend: true, reads: [], muted: false, mutedUntil: null, lastRead: 99, pins: [], canPin: false }),
  "chat.messages": { messages: [{ id: 50, author: { id: 950, displayName: "Lan", avatarUrl: "" }, content: "Chào bạn", hidden: false, recalled: false, image: null, createdAt: "2026-12-21T00:00:00.000Z", mine: false, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, replyTo: null, mentions: [], mentionsMe: false, pinned: false, forwarded: false, edited: false, canEdit: false }], nextCursor: null },
  "social.profile": { id: 901, displayName: "Người viết 1", avatarUrl: null, bio: "Xin chào", wcaId: null, isPrivate: false, canView: true, friendship: "none", friendCount: 3, canSend: true, joinedAt: "2026-01-01T00:00:00.000Z", stats: null },
  "groupComps.get": { id: 7, groupId: 5, groupName: LONG, groupJoinPolicy: "open", canManage: true, name: "Giải CLB mở rộng", heldOn: "2026-12-27", events: [{ eventId: "333", format: "ao5" }], competitors: Array.from({ length: 8 }, (_, i) => ({ id: 11 + i, name: `Người thi ${i}` })), results: [] },
};
