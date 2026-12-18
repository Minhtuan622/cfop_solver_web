import express from "express";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ canViewConversation: vi.fn(), findChatImageForServing: vi.fn() }));
vi.mock("./services/cfopAccountAuth", () => ({ getCfopAccountFromRequest: vi.fn() }));
vi.mock("./services/communityAdmin", () => ({ isCommunityAdminAccount: vi.fn() }));

import * as db from "./db";
import { getCfopAccountFromRequest } from "./services/cfopAccountAuth";
import { isCommunityAdminAccount } from "./services/communityAdmin";
import { registerChatImageRoute } from "./services/chatImageRoute";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const TOKEN = "abcdefghijklmnopqrstuv";
const viewer = vi.mocked(getCfopAccountFromRequest);
const admin = vi.mocked(isCommunityAdminAccount);
const canView = vi.mocked(db.canViewConversation);
const find = vi.mocked(db.findChatImageForServing);

let server: Server;
let port = 0;

beforeAll(() => {
  const app = express();
  registerChatImageRoute(app);
  server = createServer(app).listen(0);
  port = (server.address() as AddressInfo).port;
});
afterAll(async () => {
  await new Promise<void>(resolve => server.close(() => resolve()));
});

const row = (extra: Partial<{ hiddenAt: Date | null; recalledAt: Date | null }> = {}) => ({
  image: PNG, messageId: 5, conversationId: 7, authorId: 2, hiddenAt: null, recalledAt: null, ...extra,
});
const get = (token = TOKEN) => fetch(`http://127.0.0.1:${port}/api/chat-image/${token}`);

beforeEach(() => {
  vi.clearAllMocks();
  viewer.mockResolvedValue({ id: 1, email: "a@example.com" } as never);
  admin.mockResolvedValue(false);
  canView.mockResolvedValue(true);
  find.mockResolvedValue(row());
});

describe("ảnh trong tin nhắn", () => {
  it("trả ảnh cho người đọc được cuộc trò chuyện, không cho ai cache chung", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toContain("private");
    expect(canView).toHaveBeenCalledWith(7, 1);
  });

  it("không trả cho người chưa đăng nhập hay người ngoài cuộc trò chuyện", async () => {
    viewer.mockResolvedValue(null as never);
    expect((await get()).status).toBe(404);
    viewer.mockResolvedValue({ id: 3, email: "c@example.com" } as never);
    canView.mockResolvedValue(false);
    expect((await get()).status).toBe(404);
  });

  it("tin đã ẩn hay đã thu hồi thì chỉ quản trị viên mở được", async () => {
    find.mockResolvedValue(row({ recalledAt: new Date() }));
    expect((await get()).status).toBe(404);
    find.mockResolvedValue(row({ hiddenAt: new Date() }));
    expect((await get()).status).toBe(404);
    admin.mockResolvedValue(true);
    expect((await get()).status).toBe(200);
  });

  it("bỏ qua mã sai định dạng mà không đọc cơ sở dữ liệu", async () => {
    expect((await get("ngan")).status).toBe(404);
    expect(find).not.toHaveBeenCalled();
  });

  it("ảnh đã có trong máy thì chỉ kiểm quyền rồi trả 304, không gửi lại", async () => {
    const etag = (await get()).headers.get("etag");
    expect(etag).toBe(`"${TOKEN}"`);
    const again = await fetch(`http://127.0.0.1:${port}/api/chat-image/${TOKEN}`, { headers: { "If-None-Match": etag! } });
    expect(again.status).toBe(304);
    canView.mockResolvedValue(false);
    const denied = await fetch(`http://127.0.0.1:${port}/api/chat-image/${TOKEN}`, { headers: { "If-None-Match": etag! } });
    expect(denied.status).toBe(404);
  });
});
