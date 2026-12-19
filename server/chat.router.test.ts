import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { directPair, normalizeChatText, seenByCount } from "../shared/chat";

vi.mock("./db", async () => {
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  const groups = await vi.importActual<typeof import("./db/groups")>("./db/groups");
  const chat = await vi.importActual<typeof import("./db/chat")>("./db/chat");
  const notifications = await vi.importActual<typeof import("./db/notifications")>("./db/notifications");
  return Object.fromEntries(
    Object.entries({ ...notifications, ...social, ...groups, ...chat }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
});
vi.mock("./services/notifications", () => ({ queueNotification: vi.fn() }));


vi.mock("./services/chatEventBus", () => ({ publishChatEvent: vi.fn() }));
vi.mock("./services/presence", () => ({ onlineAccountIds: vi.fn(async (ids: readonly number[]) => new Set(ids.filter(id => id === 7))) }));

import { appRouter } from "./routers";
import { CHAT_TYPING_THROTTLE_MS, resetChatTyping } from "./routers/chat";
import * as db from "./db";
import { publishChatEvent } from "./services/chatEventBus";
import { queueNotification } from "./services/notifications";

const mocked = vi.mocked(db);
const published = vi.mocked(publishChatEvent);

function caller(accountId: number) {
  return appRouter.createCaller({
    cfopAccount: { id: accountId, displayName: `Người ${accountId}` },
    req: { headers: {}, socket: { remoteAddress: `10.4.${accountId}.1` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

type Policy = "everyone" | "friends" | "nobody";
const account = (id: number, messagePolicy: Policy = "everyone") => ({
  id,
  displayName: `Người ${id}`,
  avatarUrl: "",
  wcaId: null,
  isPrivate: false,
  bio: "",
  province: "",
  messagePolicy,
  activityVisibility: "everyone" as const,
  autoPostAchievements: true,
  createdAt: new Date(0),
});
const direct: db.ConversationRow = { id: 7, kind: "direct", accountA: 1, accountB: 2, groupId: null };
const groupChat: db.ConversationRow = { id: 8, kind: "group", accountA: null, accountB: null, groupId: 5 };
let policy: Policy;
/** Ảnh PNG 1x1 thật, để kiểm tra định dạng ảnh đi qua được. */
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  resetChatTyping();
  policy = "everyone";
  mocked.findConversation.mockImplementation(async id => (id === 7 ? direct : id === 8 ? groupChat : null));
  mocked.findSocialAccount.mockImplementation(async id => account(id, policy));
  mocked.isBlockedEitherWay.mockResolvedValue(false);
  mocked.areFriends.mockResolvedValue(false);
  mocked.hasMessageFrom.mockResolvedValue(false);
  mocked.findGroup.mockResolvedValue({ id: 5, name: "CLB", description: "", joinPolicy: "open", ownerId: 1, memberCount: 3, createdAt: new Date(0) });
  mocked.groupRole.mockImplementation(async (_groupId, accountId) => (accountId <= 3 ? "member" : null));
  mocked.insertChatMessage.mockResolvedValue({ id: 99, createdAt: new Date(0) });
  mocked.conversationAudience.mockResolvedValue([1, 2]);
  mocked.otherReads.mockResolvedValue([]);
  mocked.conversationMute.mockResolvedValue(null);
  mocked.mutedAmong.mockResolvedValue(new Set());
  mocked.blockedAmong.mockResolvedValue(new Set());
  mocked.findGroupMentionTargets.mockImplementation(async (_groupId, ids) =>
    ids.filter(id => id <= 3).map(id => ({ id, name: `Người ${id}` })));
  mocked.listChatMessages.mockResolvedValue([]);
  mocked.listMessageReactions.mockResolvedValue(new Map());
  mocked.listReplyPreviews.mockResolvedValue(new Map());
  mocked.listConversationPins.mockResolvedValue([]);
  mocked.myLastRead.mockResolvedValue(0);
  mocked.ensureDirectConversation.mockResolvedValue(7);
  mocked.ensureGroupConversation.mockResolvedValue(8);
});

describe("chat helpers", () => {
  it("orders a direct pair and counts readers", () => {
    expect(directPair(9, 4)).toEqual([4, 9]);
    expect(seenByCount(10, [9, 10, 12])).toBe(2);
    expect(normalizeChatText("  chào\r\n\n\n\n\nbạn  ")).toBe("chào\n\n\nbạn");
  });
});

describe("direct chat", () => {
  it("opens a conversation but not with yourself or someone blocked", async () => {
    await expect(caller(1).chat.direct({ accountId: 2 })).resolves.toEqual({ conversationId: 7 });
    await expect(caller(1).chat.direct({ accountId: 1 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.isBlockedEitherWay.mockResolvedValue(true);
    await expect(caller(1).chat.direct({ accountId: 2 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("sends trimmed text and tells both people", async () => {
    await caller(1).chat.send({ conversationId: 7, content: "  chào 👋  " });
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(7, 1, "chào 👋", null, null, []);
    expect(published).toHaveBeenCalledWith([1, 2], "message", 7, { id: 1, name: "Người 1" });
  });

  it("rejects empty and too long messages", async () => {
    await expect(caller(1).chat.send({ conversationId: 7, content: "   " })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(1).chat.send({ conversationId: 7, content: "a".repeat(1001) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertChatMessage).not.toHaveBeenCalled();
  });

  it("follows the other person's message setting, but lets you reply once they wrote", async () => {
    policy = "friends";
    await expect(caller(1).chat.send({ conversationId: 7, content: "hi" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await caller(1).chat.thread({ conversationId: 7 })).canSend).toBe(false);
    mocked.areFriends.mockResolvedValue(true);
    await expect(caller(1).chat.send({ conversationId: 7, content: "hi" })).resolves.toMatchObject({ id: 99 });
    policy = "nobody";
    mocked.areFriends.mockResolvedValue(true);
    await expect(caller(1).chat.send({ conversationId: 7, content: "hi" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.hasMessageFrom.mockResolvedValue(true);
    await expect(caller(1).chat.send({ conversationId: 7, content: "hi" })).resolves.toMatchObject({ id: 99 });
  });

  it("hides the conversation from outsiders and when blocked", async () => {
    await expect(caller(3).chat.messages({ conversationId: 7 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.isBlockedEitherWay.mockResolvedValue(true);
    await expect(caller(1).chat.messages({ conversationId: 7 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(caller(1).chat.send({ conversationId: 7, content: "hi" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("marks read only for messages in the conversation", async () => {
    mocked.findChatMessage.mockResolvedValue({ id: 50, conversationId: 7, accountId: 2, content: "x", createdAt: new Date(0) });
    await caller(1).chat.markRead({ conversationId: 7, messageId: 50 });
    expect(mocked.markConversationRead).toHaveBeenCalledWith(7, 1, 50);
    expect(published).toHaveBeenCalledWith([1, 2], "read", 7);
    mocked.findChatMessage.mockResolvedValue({ id: 51, conversationId: 9, accountId: 2, content: "x", createdAt: new Date(0) });
    await expect(caller(1).chat.markRead({ conversationId: 7, messageId: 51 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("sends a photo without text and checks the file", async () => {
    await caller(1).chat.send({ conversationId: 7, content: "", image: { dataUrl: PNG, width: 1, height: 1 } });
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(7, 1, "", expect.objectContaining({ image: PNG, width: 1, height: 1 }), null, []);
    const token = mocked.insertChatMessage.mock.calls[0]![3]!.token;
    expect(token).toMatch(/^[A-Za-z0-9_-]{16,32}$/);
    await expect(caller(1).chat.send({ conversationId: 7, content: "", image: { dataUrl: "data:image/png;base64,aGVsbG8=", width: 1, height: 1 } }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertChatMessage).toHaveBeenCalledTimes(1);
  });

  it("shows photos through the guarded route and blanks recalled messages", async () => {
    mocked.listChatMessages.mockResolvedValue([
      { id: 61, conversationId: 7, author: { ...account(2), isPrivate: false }, content: "", hidden: false, recalled: false, image: { token: "abcdefghijklmnopqrstuv", width: 4, height: 3 }, createdAt: new Date(0), mentions: [] },
      { id: 60, conversationId: 7, author: { ...account(1), isPrivate: false }, content: "", hidden: false, recalled: true, image: null, createdAt: new Date(0), mentions: [] },
    ]);
    const page = await caller(1).chat.messages({ conversationId: 7 });
    expect(page.messages[0]).toMatchObject({ image: { url: "/api/chat-image/abcdefghijklmnopqrstuv", width: 4, height: 3 }, recalled: false });
    expect(page.messages[1]).toMatchObject({ image: null, recalled: true, content: "" });
  });

  it("lets only the sender recall a message, once", async () => {
    const message = { id: 70, conversationId: 7, accountId: 1, content: "x", hiddenAt: null, recalledAt: null, createdAt: new Date(0) };
    mocked.findChatMessage.mockResolvedValue(message);
    mocked.recallChatMessage.mockResolvedValue({ keptForReview: false });
    await expect(caller(2).chat.recall({ messageId: 70 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).chat.recall({ messageId: 70 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(caller(1).chat.recall({ messageId: 70 })).resolves.toEqual({ success: true });
    expect(mocked.recallChatMessage).toHaveBeenCalledWith({ id: 70, conversationId: 7, accountId: 1 });
    expect(published).toHaveBeenCalledWith([1, 2], "message", 7);
    mocked.findChatMessage.mockResolvedValue({ ...message, recalledAt: new Date() });
    await expect(caller(1).chat.recall({ messageId: 70 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findChatMessage.mockResolvedValue(null);
    await expect(caller(1).chat.recall({ messageId: 70 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocked.recallChatMessage).toHaveBeenCalledTimes(1);
  });

  it("returns what others have read for the seen line", async () => {
    mocked.otherReads.mockResolvedValue([{ accountId: 2, lastReadMessageId: 40 }]);
    const thread = await caller(1).chat.thread({ conversationId: 7 });
    expect(thread).toMatchObject({ kind: "direct", canSend: true, reads: [40], person: { id: 2 } });
  });
});

describe("reactions", () => {
  const message = { id: 70, conversationId: 7, accountId: 2, content: "x", createdAt: new Date(0), hiddenAt: null, recalledAt: null };

  it("reacts, changes and removes a reaction, and tells the conversation", async () => {
    mocked.findChatMessage.mockResolvedValue(message);
    await caller(1).chat.react({ messageId: 70, reaction: "haha" });
    expect(mocked.setMessageReaction).toHaveBeenCalledWith(70, 1, "haha");
    await caller(1).chat.react({ messageId: 70, reaction: null });
    expect(mocked.setMessageReaction).toHaveBeenLastCalledWith(70, 1, null);
    expect(published).toHaveBeenCalledWith([1, 2], "message", 7);
  });

  it("refuses outsiders, gone messages and blocked authors", async () => {
    mocked.findChatMessage.mockResolvedValue(message);
    await expect(caller(3).chat.react({ messageId: 70, reaction: "wow" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.findChatMessage.mockResolvedValue({ ...message, recalledAt: new Date(0) });
    await expect(caller(1).chat.react({ messageId: 70, reaction: "wow" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findChatMessage.mockResolvedValue({ ...message, conversationId: 8, accountId: 3 });
    mocked.isBlockedEitherWay.mockImplementation(async (a, b) => a === 1 && b === 3);
    await expect(caller(1).chat.react({ messageId: 70, reaction: "wow" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocked.setMessageReaction).not.toHaveBeenCalled();
  });

  it("returns counts and your own reaction with each message, skipping gone ones", async () => {
    const author = { id: 2, displayName: "B", avatarUrl: "", wcaId: null, isPrivate: false };
    mocked.listChatMessages.mockResolvedValue([
      { id: 71, conversationId: 7, content: "chào", hidden: false, recalled: false, image: null, createdAt: new Date(0), author, replyToId: null, mentions: [] },
      { id: 70, conversationId: 7, content: "", hidden: false, recalled: true, image: null, createdAt: new Date(0), author, replyToId: null, mentions: [] },
    ]);
    mocked.listMessageReactions.mockResolvedValue(new Map([[71, { reactions: { like: 2, haha: 1, wow: 0 }, myReaction: "like" as const }]]));
    const page = await caller(1).chat.messages({ conversationId: 7 });
    expect(mocked.listMessageReactions).toHaveBeenCalledWith([71], 1);
    expect(page.messages[0]).toMatchObject({ reactions: { like: 2, haha: 1, wow: 0 }, myReaction: "like" });
    expect(page.messages[1]).toMatchObject({ reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null });
  });
});

describe("replies", () => {
  const original = { id: 60, conversationId: 7, accountId: 2, content: "x", createdAt: new Date(0), hiddenAt: null, recalledAt: null, replyToId: null };

  it("saves the message it answers when that message is in the same conversation", async () => {
    mocked.findChatMessage.mockResolvedValue(original);
    await caller(1).chat.send({ conversationId: 7, content: "ừ", replyToId: 60 });
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(7, 1, "ừ", null, 60, []);
  });

  it("refuses a reply to a message from another conversation, or one that is gone", async () => {
    mocked.findChatMessage.mockResolvedValue({ ...original, conversationId: 8 });
    await expect(caller(1).chat.send({ conversationId: 7, content: "ừ", replyToId: 60 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findChatMessage.mockResolvedValue({ ...original, recalledAt: new Date(0) });
    await expect(caller(1).chat.send({ conversationId: 7, content: "ừ", replyToId: 60 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findChatMessage.mockResolvedValue(null);
    await expect(caller(1).chat.send({ conversationId: 7, content: "ừ", replyToId: 60 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertChatMessage).not.toHaveBeenCalled();
  });

  it("shows a short preview of the original, or that it is no longer there", async () => {
    const author = { id: 2, displayName: "B", avatarUrl: "", wcaId: null, isPrivate: false };
    mocked.listChatMessages.mockResolvedValue([
      { id: 73, conversationId: 7, content: "a", hidden: false, recalled: false, image: null, createdAt: new Date(0), author, replyToId: 60, mentions: [] },
      { id: 72, conversationId: 7, content: "b", hidden: false, recalled: false, image: null, createdAt: new Date(0), author, replyToId: 61, mentions: [] },
      { id: 71, conversationId: 7, content: "", hidden: false, recalled: true, image: null, createdAt: new Date(0), author, replyToId: 60, mentions: [] },
    ]);
    mocked.listReplyPreviews.mockResolvedValue(new Map([
      [60, { id: 60, unavailable: false as const, author: { id: 2, displayName: "B" }, content: "x".repeat(300), hasImage: true }],
      [61, { id: 61, unavailable: true as const }],
    ]));
    const page = await caller(1).chat.messages({ conversationId: 7 });
    expect(mocked.listReplyPreviews).toHaveBeenCalledWith(7, [60, 61], 1);
    expect(page.messages[0].replyTo).toMatchObject({ id: 60, unavailable: false, author: { displayName: "B" }, hasImage: true });
    expect(page.messages[0].replyTo?.content.length).toBe(140);
    expect(page.messages[1].replyTo).toMatchObject({ id: 61, unavailable: true });
    expect(page.messages[2].replyTo).toBeNull();
  });
});

describe("typing", () => {
  it("tells only the other people, and not more than once every two seconds", async () => {
    vi.useFakeTimers();
    await caller(1).chat.typing({ conversationId: 7 });
    expect(published).toHaveBeenCalledWith([2], "typing", 7, { id: 1, name: "Người 1" });
    await caller(1).chat.typing({ conversationId: 7 });
    expect(published).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(CHAT_TYPING_THROTTLE_MS + 1);
    await caller(1).chat.typing({ conversationId: 7 });
    expect(published).toHaveBeenCalledTimes(2);
  });

  it("stays quiet for outsiders and when you cannot message the person", async () => {
    await expect(caller(3).chat.typing({ conversationId: 7 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    policy = "nobody";
    await caller(1).chat.typing({ conversationId: 7 });
    expect(published).not.toHaveBeenCalled();
  });

  it("tells the whole group except the typist", async () => {
    mocked.conversationAudience.mockResolvedValue([1, 2, 3]);
    await caller(2).chat.typing({ conversationId: 8 });
    expect(published).toHaveBeenCalledWith([1, 3], "typing", 8, { id: 2, name: "Người 2" });
  });
});

describe("group chat", () => {
  it("is for members only", async () => {
    await expect(caller(2).chat.group({ groupId: 5 })).resolves.toEqual({ conversationId: 8 });
    await expect(caller(4).chat.group({ groupId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(4).chat.send({ conversationId: 8, content: "hi" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets members send and tells the whole group", async () => {
    mocked.conversationAudience.mockResolvedValue([1, 2, 3]);
    await caller(3).chat.send({ conversationId: 8, content: "tối nay ai luyện 3x3 OH không" });
    expect(published).toHaveBeenCalledWith([1, 2, 3], "message", 8, { id: 3, name: "Người 3" });
  });

  it("pages messages with a cursor", async () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      id: 100 - i, conversationId: 8, content: "x", createdAt: new Date(0), mentions: [],
      author: { id: 2, displayName: "B", avatarUrl: "", wcaId: null, isPrivate: false },
    }));
    mocked.listChatMessages.mockResolvedValue(rows);
    const page = await caller(1).chat.messages({ conversationId: 8 });
    expect(page.nextCursor).toBe(61);
    expect(page.messages[0]).toMatchObject({ id: 100, mine: false });
  });
});

describe("mute", () => {
  it("mutes for a while or until turned back on, and unmutes", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-18T10:00:00Z") });
    await expect(caller(1).chat.mute({ conversationId: 7, option: "8h" }))
      .resolves.toEqual({ muted: true, mutedUntil: new Date("2026-12-18T18:00:00Z") });
    expect(mocked.muteConversation).toHaveBeenCalledWith(7, 1, new Date("2026-12-18T18:00:00Z"));
    await expect(caller(1).chat.mute({ conversationId: 8, option: "forever" })).resolves.toEqual({ muted: true, mutedUntil: null });
    expect(mocked.muteConversation).toHaveBeenLastCalledWith(8, 1, null);
    await expect(caller(1).chat.mute({ conversationId: 7, option: null })).resolves.toEqual({ muted: false, mutedUntil: null });
    expect(mocked.unmuteConversation).toHaveBeenCalledWith(7, 1);
  });

  it("only lets people in the conversation mute it", async () => {
    await expect(caller(3).chat.mute({ conversationId: 7, option: "1h" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(caller(4).chat.mute({ conversationId: 8, option: "1h" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.muteConversation).not.toHaveBeenCalled();
  });

  it("shows the mute in the thread header", async () => {
    mocked.conversationMute.mockResolvedValue({ until: null });
    await expect(caller(1).chat.thread({ conversationId: 7 })).resolves.toMatchObject({ muted: true, mutedUntil: null });
  });

  it("still delivers the message but skips the bell for people who muted", async () => {
    mocked.conversationAudience.mockResolvedValue([1, 2, 3]);
    mocked.mutedAmong.mockResolvedValue(new Set([3]));
    await caller(1).chat.send({ conversationId: 8, content: "chủ nhật tập nha" });
    expect(mocked.mutedAmong).toHaveBeenCalledWith(8, [1, 2, 3]);
    expect(published).toHaveBeenCalledWith([1, 2, 3], "message", 8, { id: 1, name: "Người 1" });
    expect(vi.mocked(queueNotification)).toHaveBeenCalledWith(expect.objectContaining({ recipients: [1, 2] }));
  });
});

describe("mentions", () => {
  it("notifies the people named in a group message, even when they muted it", async () => {
    mocked.conversationAudience.mockResolvedValue([1, 2, 3]);
    mocked.mutedAmong.mockResolvedValue(new Set([2]));
    await caller(1).chat.send({ conversationId: 8, content: "@Người 2 mai tập F2L nha", mentions: [2] });
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(8, 1, "@Người 2 mai tập F2L nha", null, null, [{ id: 2, name: "Người 2" }]);
    const queued = vi.mocked(queueNotification).mock.calls.map(([event]) => event);
    expect(queued).toEqual([
      expect.objectContaining({ kind: "message", recipients: [1, 3] }),
      expect.objectContaining({ kind: "chat_mention", recipients: [2], refId: 8, ref: { conversationId: 8, groupName: "CLB" } }),
    ]);
  });

  it("drops names that are not in the text, outside the group, blocked or the sender", async () => {
    mocked.blockedAmong.mockResolvedValue(new Set([3]));
    await caller(1).chat.send({ conversationId: 8, content: "@Người 1 @Người 3 @Người 9 chào", mentions: [1, 2, 3, 9] });
    expect(mocked.findGroupMentionTargets).toHaveBeenCalledWith(5, [2, 3, 9]);
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(8, 1, "@Người 1 @Người 3 @Người 9 chào", null, null, []);
    expect(vi.mocked(queueNotification)).toHaveBeenCalledTimes(1);
  });

  it("ignores mentions in a direct chat", async () => {
    await caller(1).chat.send({ conversationId: 7, content: "@Người 2 ơi", mentions: [2] });
    expect(mocked.findGroupMentionTargets).not.toHaveBeenCalled();
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(7, 1, "@Người 2 ơi", null, null, []);
  });

  it("suggests group members only in a group chat the person belongs to", async () => {
    mocked.listGroupMentionCandidates.mockResolvedValue([{ id: 2, displayName: "Người 2", avatarUrl: "" }]);
    await expect(caller(1).chat.mentionCandidates({ conversationId: 8, query: "ng" })).resolves.toEqual({
      people: [{ id: 2, displayName: "Người 2", avatarUrl: "" }],
    });
    expect(mocked.listGroupMentionCandidates).toHaveBeenCalledWith(5, 1, "ng");
    await expect(caller(1).chat.mentionCandidates({ conversationId: 7, query: "" })).resolves.toEqual({ people: [] });
    await expect(caller(4).chat.mentionCandidates({ conversationId: 8, query: "" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("marks messages that mention the viewer", async () => {
    const row = (id: number, mentions: { id: number; name: string }[]) => ({
      id, conversationId: 8, author: account(2), content: "@Người 1 ơi", hidden: false, recalled: false, image: null,
      createdAt: new Date(0), replyToId: null, mentions,
    });
    mocked.listChatMessages.mockResolvedValue([row(2, [{ id: 1, name: "Người 1" }]), row(1, [])] as never);
    const page = await caller(1).chat.messages({ conversationId: 8 });
    expect(page.messages.map(message => message.mentionsMe)).toEqual([true, false]);
    expect(page.messages[0].mentions).toEqual([{ id: 1, name: "Người 1" }]);
  });
});

describe("pins", () => {
  const message = (id: number, conversationId: number, extra: Record<string, unknown> = {}) =>
    ({ id, conversationId, accountId: 2, content: "x", createdAt: new Date(0), hiddenAt: null, recalledAt: null, ...extra }) as never;

  it("lets either person pin in a direct chat and tells them both", async () => {
    mocked.findChatMessage.mockResolvedValue(message(50, 7));
    await expect(caller(1).chat.pin({ messageId: 50, pinned: true })).resolves.toEqual({ pinned: true });
    expect(mocked.pinChatMessage).toHaveBeenCalledWith({ id: 50, conversationId: 7 }, 1);
    expect(published).toHaveBeenCalledWith([1, 2], "message", 7);
    await caller(2).chat.pin({ messageId: 50, pinned: false });
    expect(mocked.unpinChatMessage).toHaveBeenCalledWith(50);
  });

  it("only lets the group owner and admins pin in a group", async () => {
    mocked.findChatMessage.mockResolvedValue(message(60, 8));
    await expect(caller(2).chat.pin({ messageId: 60, pinned: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await caller(2).chat.thread({ conversationId: 8 })).canPin).toBe(false);
    mocked.groupRole.mockImplementation(async (_groupId, accountId) => (accountId === 1 ? "admin" : accountId <= 3 ? "member" : null));
    await expect(caller(1).chat.pin({ messageId: 60, pinned: true })).resolves.toEqual({ pinned: true });
    expect((await caller(1).chat.thread({ conversationId: 8 })).canPin).toBe(true);
    await expect(caller(4).chat.pin({ messageId: 60, pinned: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.pinChatMessage).toHaveBeenCalledTimes(1);
  });

  it("refuses to pin a recalled or hidden message, but still unpins it", async () => {
    mocked.findChatMessage.mockResolvedValue(message(50, 7, { recalledAt: new Date(0) }));
    await expect(caller(1).chat.pin({ messageId: 50, pinned: true })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(1).chat.pin({ messageId: 50, pinned: false })).resolves.toEqual({ pinned: false });
    mocked.findChatMessage.mockResolvedValue(message(50, 7, { hiddenAt: new Date(0) }));
    await expect(caller(1).chat.pin({ messageId: 50, pinned: true })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.pinChatMessage).not.toHaveBeenCalled();
  });

  it("hides pinning from someone blocked with the author", async () => {
    mocked.findChatMessage.mockResolvedValue(message(60, 8));
    mocked.groupRole.mockResolvedValue("owner");
    mocked.isBlockedEitherWay.mockResolvedValue(true);
    await expect(caller(1).chat.pin({ messageId: 60, pinned: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("shows pins at the top and marks pinned messages", async () => {
    const long = "a".repeat(200);
    mocked.listConversationPins.mockResolvedValue([
      { id: 2, author: { id: 2, displayName: "Người 2" }, content: long, hasImage: false, pinnedAt: new Date(0) },
    ]);
    const thread = await caller(1).chat.thread({ conversationId: 7 });
    expect(thread.canPin).toBe(true);
    expect(thread.pins).toHaveLength(1);
    expect(thread.pins[0]!.content.length).toBe(140);
    const row = (id: number) => ({
      id, conversationId: 7, author: account(2), content: "x", hidden: false, recalled: false, image: null,
      createdAt: new Date(0), replyToId: null, mentions: [], forwarded: false, edited: false,
    });
    mocked.listChatMessages.mockResolvedValue([row(2), row(1)] as never);
    const page = await caller(1).chat.messages({ conversationId: 7 });
    expect(page.messages.map(item => item.pinned)).toEqual([true, false]);
  });
});

describe("search", () => {
  it("finds messages only in a conversation the person can read, once the query is long enough", async () => {
    mocked.searchConversation.mockResolvedValue([
      { id: 9, author: { id: 1, displayName: "Người 1" }, content: "mang timer nha", createdAt: new Date(0) },
      { id: 4, author: { id: 2, displayName: "Người 2" }, content: "timer đâu rồi", createdAt: new Date(0) },
    ]);
    const found = await caller(1).chat.search({ conversationId: 7, query: "  timer " });
    expect(mocked.searchConversation).toHaveBeenCalledWith(7, 1, "timer");
    expect(found.results.map(result => result.mine)).toEqual([true, false]);
    await expect(caller(1).chat.search({ conversationId: 7, query: "t" })).resolves.toEqual({ results: [] });
    expect(mocked.searchConversation).toHaveBeenCalledTimes(1);
    await expect(caller(4).chat.search({ conversationId: 8, query: "timer" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).chat.search({ conversationId: 7, query: "timer" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("unread divider", () => {
  it("tells the page where the viewer stopped reading", async () => {
    mocked.myLastRead.mockResolvedValue(42);
    expect((await caller(1).chat.thread({ conversationId: 7 })).lastRead).toBe(42);
    expect(mocked.myLastRead).toHaveBeenCalledWith(7, 1);
  });
});

describe("seen by", () => {
  it("lists who has seen a group message, and nothing for a direct chat", async () => {
    mocked.listMessageSeenBy.mockResolvedValue([{ id: 2, displayName: "Người 2", avatarUrl: "", wcaId: null, isPrivate: false }]);
    mocked.findChatMessage.mockResolvedValue({ id: 60, conversationId: 8, accountId: 1, content: "x", createdAt: new Date(0) } as never);
    await expect(caller(1).chat.seenBy({ messageId: 60 })).resolves.toMatchObject({ people: [{ id: 2 }] });
    expect(mocked.listMessageSeenBy).toHaveBeenCalledWith(8, 60, 1);
    await expect(caller(4).chat.seenBy({ messageId: 60 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.findChatMessage.mockResolvedValue({ id: 50, conversationId: 7, accountId: 1, content: "x", createdAt: new Date(0) } as never);
    await expect(caller(1).chat.seenBy({ messageId: 50 })).resolves.toEqual({ people: [] });
    expect(mocked.listMessageSeenBy).toHaveBeenCalledTimes(1);
  });
});

describe("forward", () => {
  const source = (extra: Record<string, unknown> = {}) =>
    ({ id: 60, conversationId: 8, accountId: 2, content: "8h sáng nha", createdAt: new Date(0), hiddenAt: null, recalledAt: null, ...extra }) as never;

  it("copies the text into another conversation, marked as forwarded, and tells that conversation", async () => {
    mocked.findChatMessage.mockResolvedValue(source());
    mocked.findMessageImage.mockResolvedValue(null);
    await expect(caller(1).chat.forward({ messageId: 60, conversationId: 7 })).resolves.toMatchObject({ id: 99 });
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(7, 1, "8h sáng nha", null, null, [], true);
    expect(published).toHaveBeenCalledWith([1, 2], "message", 7, { id: 1, name: "Người 1" });
    expect(vi.mocked(queueNotification)).toHaveBeenCalledWith(expect.objectContaining({ kind: "message", refId: 7 }));
  });

  it("copies the photo under a new link", async () => {
    mocked.findChatMessage.mockResolvedValue(source({ content: "" }));
    mocked.findMessageImage.mockResolvedValue({ token: "old", image: PNG, width: 1, height: 1 });
    await caller(1).chat.forward({ messageId: 60, conversationId: 7 });
    const image = mocked.insertChatMessage.mock.calls[0]![3]!;
    expect(image.token).not.toBe("old");
    expect(image.image).toBe(PNG);
  });

  it("refuses a gone message, a conversation you are not in, and someone who does not take your messages", async () => {
    mocked.findChatMessage.mockResolvedValue(source({ recalledAt: new Date(0) }));
    await expect(caller(1).chat.forward({ messageId: 60, conversationId: 7 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findChatMessage.mockResolvedValue(source());
    await expect(caller(3).chat.forward({ messageId: 60, conversationId: 7 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(caller(4).chat.forward({ messageId: 60, conversationId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    policy = "nobody";
    await expect(caller(1).chat.forward({ messageId: 60, conversationId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.insertChatMessage).not.toHaveBeenCalled();
  });
});

describe("edit", () => {
  const mine = (extra: Record<string, unknown> = {}) =>
    ({ id: 70, conversationId: 8, accountId: 1, content: "8h sáng", createdAt: new Date(), hiddenAt: null, recalledAt: null, ...extra }) as never;

  beforeEach(() => {
    mocked.findMessageImage.mockResolvedValue(null);
    mocked.hasOpenMessageReport.mockResolvedValue(false);
  });

  it("changes your own message within 15 minutes and recomputes mentions", async () => {
    mocked.findChatMessage.mockResolvedValue(mine());
    await expect(caller(1).chat.edit({ messageId: 70, content: " 9h sáng nha @Người 2 ", mentions: [2] })).resolves.toEqual({ success: true });
    expect(mocked.editChatMessage).toHaveBeenCalledWith(70, "9h sáng nha @Người 2", [{ id: 2, name: "Người 2" }]);
    expect(published).toHaveBeenCalledWith([1, 2], "message", 8);
    expect(vi.mocked(queueNotification)).not.toHaveBeenCalled();
  });

  it("refuses someone else's, an old, a gone or a reported message, and empty text", async () => {
    mocked.findChatMessage.mockResolvedValue(mine({ accountId: 2 }));
    await expect(caller(1).chat.edit({ messageId: 70, content: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.findChatMessage.mockResolvedValue(mine({ createdAt: new Date(Date.now() - 16 * 60_000) }));
    await expect(caller(1).chat.edit({ messageId: 70, content: "x" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findChatMessage.mockResolvedValue(mine({ recalledAt: new Date() }));
    await expect(caller(1).chat.edit({ messageId: 70, content: "x" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findChatMessage.mockResolvedValue(mine());
    await expect(caller(1).chat.edit({ messageId: 70, content: "   " })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.hasOpenMessageReport.mockResolvedValue(true);
    await expect(caller(1).chat.edit({ messageId: 70, content: "x" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.editChatMessage).not.toHaveBeenCalled();
  });

  it("tells the page which messages can still be edited", async () => {
    const row = (id: number, authorId: number, createdAt: Date) => ({
      id, conversationId: 7, author: account(authorId), content: "x", hidden: false, recalled: false, image: null,
      createdAt, replyToId: null, mentions: [], forwarded: false, edited: id === 3,
    });
    mocked.listChatMessages.mockResolvedValue([row(3, 1, new Date()), row(2, 2, new Date()), row(1, 1, new Date(0))] as never);
    const page = await caller(1).chat.messages({ conversationId: 7 });
    expect(page.messages.map(item => item.canEdit)).toEqual([true, false, false]);
    expect(page.messages[0]!.edited).toBe(true);
  });
});

describe("forward to a person", () => {
  it("opens a conversation with a friend who has none yet and forwards there", async () => {
    mocked.findChatMessage.mockResolvedValue({ id: 60, conversationId: 8, accountId: 2, content: "8h sáng nha", createdAt: new Date(0), hiddenAt: null, recalledAt: null } as never);
    mocked.findMessageImage.mockResolvedValue(null);
    await expect(caller(1).chat.forward({ messageId: 60, accountId: 2 })).resolves.toMatchObject({ conversationId: 7 });
    expect(mocked.ensureDirectConversation).toHaveBeenCalledWith(1, 2);
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(7, 1, "8h sáng nha", null, null, [], true);
    await expect(caller(1).chat.forward({ messageId: 60, accountId: 1 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(1).chat.forward({ messageId: 60 } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.isBlockedEitherWay.mockImplementation(async (_a, b) => b === 3);
    await expect(caller(1).chat.forward({ messageId: 60, accountId: 3 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("who is online", () => {
  it("marks the other person of a direct chat as online", async () => {
    mocked.listConversations.mockResolvedValue([
      { id: 1, kind: "direct", groupId: null, groupName: null, other: { id: 7, displayName: "Bảy", avatarUrl: "" }, lastMessage: null, unread: 0, muted: false, mutedUntil: null },
      { id: 2, kind: "direct", groupId: null, groupName: null, other: { id: 8, displayName: "Tám", avatarUrl: "" }, lastMessage: null, unread: 0, muted: false, mutedUntil: null },
    ] as never);
    const list = await caller(1).chat.conversations();
    expect(list.map(row => [row.id, row.online])).toEqual([[1, true], [2, false]]);
  });
});
