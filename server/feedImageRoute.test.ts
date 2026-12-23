import express from "express";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ findFeedImageForServing: vi.fn() }));
vi.mock("./services/cfopAccountAuth", () => ({ getCfopAccountFromRequest: vi.fn() }));

import * as db from "./db";
import { getCfopAccountFromRequest } from "./services/cfopAccountAuth";
import { registerFeedImageRoute } from "./services/feedImageRoute";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const TOKEN = "abcdefghijklmnopqrstuv";
const MEMBER = 1;
const viewer = vi.mocked(getCfopAccountFromRequest);
const find = vi.mocked(db.findFeedImageForServing);

let server: Server;
let port = 0;

beforeAll(() => {
  const app = express();
  registerFeedImageRoute(app);
  server = createServer(app).listen(0);
  port = (server.address() as AddressInfo).port;
});
afterAll(async () => {
  await new Promise<void>(resolve => server.close(() => resolve()));
});

const get = (headers?: Record<string, string>) => fetch(`http://127.0.0.1:${port}/api/feed-image/${TOKEN}`, { headers });
const signedInAs = (id: number | null) => viewer.mockResolvedValue((id === null ? null : { id }) as never);
/** Bài trong nhóm kín: chỉ thành viên đọc được. */
const membersOnly = () => find.mockImplementation(async (_token, viewerId) => (viewerId === MEMBER ? { image: PNG } : null));

beforeEach(() => {
  vi.clearAllMocks();
  signedInAs(null);
  find.mockResolvedValue({ image: PNG });
});

describe("ảnh trên bảng tin", () => {
  it("ảnh của bài công khai: khách xem được và cache lâu", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(find).toHaveBeenCalledWith(TOKEN, null);
  });

  it("ảnh trong nhóm kín: khách và người ngoài nhóm nhận 404", async () => {
    membersOnly();
    expect((await get()).status).toBe(404);
    signedInAs(2);
    expect((await get()).status).toBe(404);
    // Biết ETag cũng không lấy được 304.
    expect((await get({ "If-None-Match": `"${TOKEN}"` })).status).toBe(404);
  });

  it("thành viên xem được ảnh, trình duyệt phải hỏi lại mỗi lần", async () => {
    membersOnly();
    signedInAs(MEMBER);
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-cache");
    expect((await get({ "If-None-Match": `"${TOKEN}"` })).status).toBe(304);
  });

  it("người bị tác giả chặn không mở được cả ảnh công khai", async () => {
    signedInAs(2);
    find.mockImplementation(async (_token, viewerId) => (viewerId === 2 ? null : { image: PNG }));
    expect((await get()).status).toBe(404);
  });

  it("tải ảnh lỗi thì không kèm header cache lâu", async () => {
    find.mockResolvedValue({ image: "r2:image/png" });
    const response = await get();
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBeNull();
  });
});
