import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import express from "express";
import { createServer, type Server } from "node:http";
import { gzipSync } from "node:zlib";
import { FEED_IMAGE_MAX_BYTES } from "../shared/feed";
import { CHAT_BODY_LIMIT, DEFAULT_BODY_LIMIT, FEED_BODY_LIMIT, LARGE_BODY_LIMIT, applyBodyLimits, jsonBodyLimit } from "./_core/bodyLimits";

describe("the body limit of a request path", () => {
  it("stays small for every route that carries no user content", () => {
    expect(jsonBodyLimit("/api/trpc/cfopAccount.login")).toBe(DEFAULT_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/wca.competitions")).toBe(DEFAULT_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc")).toBe(DEFAULT_BODY_LIMIT);
    expect(jsonBodyLimit("/avatar-upload")).toBe(DEFAULT_BODY_LIMIT);
    expect(jsonBodyLimit(undefined)).toBe(DEFAULT_BODY_LIMIT);
  });

  it("raises the limit for the procedures that carry user content", () => {
    expect(jsonBodyLimit("/api/trpc/cfopAccount.cloudState.save")).toBe(LARGE_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/cfopAccount.background.save")).toBe(LARGE_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/cfopAccount.avatar.save")).toBe(LARGE_BODY_LIMIT);
  });

  it("leaves room for four photos when posting or editing a post", () => {
    expect(jsonBodyLimit("/api/trpc/feed.create")).toBe(FEED_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/feed.edit")).toBe(FEED_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/feed.comment")).toBe(DEFAULT_BODY_LIMIT);
  });

  it("leaves room for the photo of a chat message", () => {
    expect(jsonBodyLimit("/api/trpc/chat.send")).toBe(CHAT_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/chat.send,chat.markRead")).toBe(CHAT_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/chat.send,feed.create")).toBe(FEED_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/chat.edit")).toBe(DEFAULT_BODY_LIMIT);
  });

  it("raises the limit when a batched call names one large procedure", () => {
    expect(jsonBodyLimit("/api/trpc/cfopAccount.cloudState.save,cfopAccount.me")).toBe(LARGE_BODY_LIMIT);
    expect(jsonBodyLimit("/api/trpc/cfopAccount.login,cfopAccount.me")).toBe(DEFAULT_BODY_LIMIT);
  });
});

describe("the body parser of the API", () => {
  let server: Server;
  let port: number;

  beforeAll(() => {
    const app = express();
    applyBodyLimits(app);
    app.post("/api/trpc/cfopAccount.login", (_req, res) => {
      res.json({ ok: true });
    });
    app.post("/api/trpc/cfopAccount.cloudState.save", (req, res) => {
      res.json({ length: JSON.stringify(req.body).length });
    });
    app.use("/api/trpc", (_req, res) => {
      res.json({ ok: true });
    });
    server = createServer(app);
    server.listen(0);
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  });

  it("answers a 30 MB anonymous login packet with 413 and one JSON sentence", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/api/trpc/cfopAccount.login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ padding: "x".repeat(30 * 1024 * 1024) }),
    });
    expect(response.status).toBe(413);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.text()).resolves.not.toContain("x".repeat(1024));
  });

  it("still reads a body the default limit allows", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/api/trpc/cfopAccount.login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "a@example.com" }),
    });
    expect(response.status).toBe(200);
  });

  it("refuses a 5 MB packet on the login path the large procedures only reserve", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/api/trpc/cfopAccount.login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ padding: "y".repeat(5 * 1024 * 1024) }),
    });
    expect(response.status).toBe(413);
  });

  it("reads a chat message carrying the largest photo the validator accepts", async () => {
    const dataUrl = `data:image/webp;base64,${Buffer.alloc(FEED_IMAGE_MAX_BYTES, 1).toString("base64")}`;
    const send = (image: string) => fetch(`http://127.0.0.1:${port}/api/trpc/chat.send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ json: { conversationId: 1, content: "ữ".repeat(2000), image: { dataUrl: image, width: 1600, height: 1600 } } }),
    });
    expect((await send(dataUrl)).status).toBe(200);
    expect((await send(dataUrl + "A".repeat(200_000))).status).toBe(413);
  });

  it("reads a gzip body for cloud sync, and still limits its unzipped size", async () => {
    const payload = JSON.stringify({ timer: "R U R' U' F2 ".repeat(200_000) });
    const response = await fetch(`http://127.0.0.1:${port}/api/trpc/cfopAccount.cloudState.save`, {
      method: "POST",
      headers: { "content-type": "application/json", "content-encoding": "gzip" },
      body: gzipSync(payload),
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ length: payload.length });

    const bomb = gzipSync(JSON.stringify({ padding: "z".repeat(6 * 1024 * 1024) }));
    const refused = await fetch(`http://127.0.0.1:${port}/api/trpc/cfopAccount.cloudState.save`, {
      method: "POST",
      headers: { "content-type": "application/json", "content-encoding": "gzip" },
      body: bomb,
    });
    expect(bomb.length).toBeLessThan(100_000);
    expect(refused.status).toBe(413);
  });
});
