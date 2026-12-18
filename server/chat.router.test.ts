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

import { appRouter } from "./routers";
import * as db from "./db";
import { publishChatEvent } from "./services/chatEventBus";

const mocked = vi.mocked(db);
const published = vi.mocked(publishChatEvent);

function caller(accountId: number) {
  return appRouter.createCaller({
    cfopAccount: { id: accountId },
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
  mocked.listChatMessages.mockResolvedValue([]);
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
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(7, 1, "chào 👋", null);
    expect(published).toHaveBeenCalledWith([1, 2], "message", 7);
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
    expect(mocked.insertChatMessage).toHaveBeenCalledWith(7, 1, "", expect.objectContaining({ image: PNG, width: 1, height: 1 }));
    const token = mocked.insertChatMessage.mock.calls[0]![3]!.token;
    expect(token).toMatch(/^[A-Za-z0-9_-]{16,32}$/);
    await expect(caller(1).chat.send({ conversationId: 7, content: "", image: { dataUrl: "data:image/png;base64,aGVsbG8=", width: 1, height: 1 } }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.insertChatMessage).toHaveBeenCalledTimes(1);
  });

  it("shows photos through the guarded route and blanks recalled messages", async () => {
    mocked.listChatMessages.mockResolvedValue([
      { id: 61, conversationId: 7, author: { ...account(2), isPrivate: false }, content: "", hidden: false, recalled: false, image: { token: "abcdefghijklmnopqrstuv", width: 4, height: 3 }, createdAt: new Date(0) },
      { id: 60, conversationId: 7, author: { ...account(1), isPrivate: false }, content: "", hidden: false, recalled: true, image: null, createdAt: new Date(0) },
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

describe("group chat", () => {
  it("is for members only", async () => {
    await expect(caller(2).chat.group({ groupId: 5 })).resolves.toEqual({ conversationId: 8 });
    await expect(caller(4).chat.group({ groupId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(4).chat.send({ conversationId: 8, content: "hi" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets members send and tells the whole group", async () => {
    mocked.conversationAudience.mockResolvedValue([1, 2, 3]);
    await caller(3).chat.send({ conversationId: 8, content: "tối nay ai luyện 3x3 OH không" });
    expect(published).toHaveBeenCalledWith([1, 2, 3], "message", 8);
  });

  it("pages messages with a cursor", async () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      id: 100 - i, conversationId: 8, content: "x", createdAt: new Date(0),
      author: { id: 2, displayName: "B", avatarUrl: "", wcaId: null, isPrivate: false },
    }));
    mocked.listChatMessages.mockResolvedValue(rows);
    const page = await caller(1).chat.messages({ conversationId: 8 });
    expect(page.nextCursor).toBe(61);
    expect(page.messages[0]).toMatchObject({ id: 100, mine: false });
  });
});
