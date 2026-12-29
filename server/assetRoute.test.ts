import express from "express";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isAssetPath, serveStatic } from "./_core/vite";

const root = path.resolve(import.meta.dirname, "..");

describe("đường dẫn /assets", () => {
  it("nhận diện đúng các đường dẫn asset", () => {
    expect(isAssetPath("/assets")).toBe(true);
    expect(isAssetPath("/assets/")).toBe(true);
    expect(isAssetPath("/assets/solver_wasm_bg-abc.wasm")).toBe(true);
    expect(isAssetPath("/assets/nested/file.js")).toBe(true);
  });

  it("không nhận nhầm các đường dẫn khác", () => {
    expect(isAssetPath("/")).toBe(false);
    expect(isAssetPath("/profile")).toBe(false);
    expect(isAssetPath("/diagrams/cfop/F2L-01.svg")).toBe(false);
    expect(isAssetPath("/assets-other/file.js")).toBe(false);
  });

  it("cả hai đường gọi trả về index.html đều chặn /assets", () => {
    const source = readFileSync(path.join(root, "server", "_core", "vite.ts"), "utf8");
    const guards = source.match(/isAssetPath\(req\.originalUrl\.split\("\?"\)\[0\]\)/g) ?? [];
    expect(guards.length).toBe(2);
  });
});

describe("serveStatic với một asset không tồn tại", () => {
  let server: Server;
  let port = 0;

  beforeAll(() => {
    const app = express();
    serveStatic(app);
    server = createServer(app);
    server.listen(0);
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
  });

  it("trả 404 JSON, không trả index.html", async () => {
    const response = await fetch(
      `http://127.0.0.1:${port}/assets/solver_wasm_bg-old.wasm?v=1`
    );
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
  });
});

describe("serveStatic trả trang cho đường dẫn của app", () => {
  let server: Server;
  let base = "";
  const dist = mkdtempSync(path.join(tmpdir(), "cfop-dist-"));

  beforeAll(() => {
    writeFileSync(path.join(dist, "index.html"), readFileSync(path.join(root, "client", "index.html"), "utf8"));
    const app = express();
    serveStatic(app, dist);
    server = createServer(app);
    server.listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
    rmSync(dist, { recursive: true, force: true });
  });

  const title = async (url: string) => {
    const response = await fetch(base + url, { headers: { "accept-language": "vi" } });
    expect(response.status, url).toBe(200);
    return /<title[^>]*>([^<]*)<\/title>/.exec(await response.text())?.[1];
  };

  it("mỗi trang mang tiêu đề của mình, không phải của trang chủ", async () => {
    const home = await title("/");
    expect(await title("/privacy")).not.toBe(home);
    expect(await title("/community/tag/3x3oh")).toContain("#3x3oh");
  });

  it("địa chỉ có mã % hỏng vẫn mở được app", async () => {
    await title("/community/tag/%E0%A4%A");
  });
});
