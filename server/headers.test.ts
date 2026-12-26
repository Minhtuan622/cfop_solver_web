import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import express from "express";
import compression from "compression";
import { createServer, type Server } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { securityHeaders } from "./_core/securityHeaders";
import { cacheControlForFile } from "./_core/staticCache";

describe("the production header stack", () => {
  let server: Server;
  let port: number;
  const publicDir = path.join(os.tmpdir(), `cfop-headers-${process.pid}`);

  beforeAll(async () => {
    mkdirSync(path.join(publicDir, "assets", "x"), { recursive: true });
    writeFileSync(path.join(publicDir, "assets", "x", "main.a1b2.js"), "console.log(1);" + "x".repeat(2000));
    writeFileSync(path.join(publicDir, "index.html"), "<html></html>");
    writeFileSync(path.join(publicDir, "assets", "search-worker-entry.js"), 'import "./search-worker-entry-w3-ABC12345.js";');
    writeFileSync(path.join(publicDir, "assets", "search-worker-entry-w3-ABC12345.js"), "export {};");
    writeFileSync(path.join(publicDir, "robots.txt"), "User-agent: *\n");

    const app = express();
    app.disable("x-powered-by");
    app.use(securityHeaders());
    app.use(compression());
    app.use(
      express.static(publicDir, {
        setHeaders(res, filePath) {
          const cacheControl = cacheControlForFile(filePath);
          if (cacheControl) {
            res.setHeader("Cache-Control", cacheControl);
          }
        },
      }),
    );
    app.use("/api", (_req, res) => {
      res.status(404).json({ message: "Không tìm thấy." });
    });

    server = createServer(app);
    server.listen(0);
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("advertises no stack and a report-only CSP that names the real origins", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/assets/x/main.a1b2.js`);
    expect(response.headers.get("x-powered-by")).toBeNull();
    const csp = response.headers.get("content-security-policy-report-only");
    expect(csp).not.toBeNull();
    for (const origin of [
      "raw.githubusercontent.com",
      "blob:",
      "wasm-unsafe-eval",
    ]) {
      expect(csp).toContain(origin);
    }
    expect(csp).not.toContain("cdn.jsdelivr.net");
  });

  it("sends no enforced CSP, so nothing is blocked while the policy is report-only", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/assets/x/main.a1b2.js`);
    expect(response.headers.get("content-security-policy")).toBeNull();
    expect(response.headers.get("content-security-policy-report-only")).not.toBeNull();
  });

  it("does not put upgrade-insecure-requests in the report-only policy (browsers ignore it and warn on every response)", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/assets/x/main.a1b2.js`);
    expect(response.headers.get("content-security-policy-report-only")).not.toContain("upgrade-insecure-requests");
  });

  it("lets hashed assets live in the cache for a year", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/assets/x/main.a1b2.js`);
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
  });

  it("revalidates the stable Cubing worker alias while keeping hashed workers immutable", async () => {
    const aliasUrl = `http://127.0.0.1:${port}/assets/search-worker-entry.js`;
    const response = await fetch(aliasUrl);
    expect(response.headers.get("cache-control")).toBe("no-cache");
    const etag = response.headers.get("etag");
    expect(etag).toBeTruthy();
    expect((await fetch(aliasUrl, { headers: { "if-none-match": etag!, "cache-control": "max-age=0" } })).status).toBe(304);
    const hashed = await fetch(`http://127.0.0.1:${port}/assets/search-worker-entry-w3-ABC12345.js`);
    expect(hashed.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  });

  it("sends gzip when the visitor asks for it", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/assets/x/main.a1b2.js`, {
      headers: { "accept-encoding": "gzip" },
    });
    expect(response.headers.get("content-encoding")).toBe("gzip");
  });

  it("asks browsers to revalidate the entry page on every visit", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/index.html`);
    expect(response.headers.get("cache-control")).toBe("no-cache");
  });

  it("does not give non-hashed files the immutable cache", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/robots.txt`);
    expect(response.headers.get("cache-control") ?? "").not.toContain(
      "immutable"
    );
  });

  it("answers unknown /api/* paths with JSON instead of an HTML 200", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/api/nope`);
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ message: "Không tìm thấy." });
  });
});

describe("cacheControlForFile", () => {
  const immutable = "public, max-age=31536000, immutable";

  it("nhận diện file có hash trên đường dẫn POSIX", () => {
    expect(
      cacheControlForFile("/srv/app/dist/public/assets/main.a1b2.js")
    ).toBe(immutable);
  });

  it("nhận diện file có hash trên đường dẫn Windows", () => {
    expect(
      cacheControlForFile("C:\\app\\dist\\public\\assets\\main.a1b2.js")
    ).toBe(immutable);
  });

  it("nhận diện file có hash trên đường dẫn tương đối", () => {
    expect(cacheControlForFile("assets/main.a1b2.js")).toBe(immutable);
  });

  it("trả no-cache riêng cho alias worker không có hash trên cả hai hệ điều hành", () => {
    expect(cacheControlForFile("/srv/app/dist/public/assets/search-worker-entry.js")).toBe("no-cache");
    expect(cacheControlForFile("C:\\app\\dist\\public\\assets\\search-worker-entry.js")).toBe("no-cache");
    expect(cacheControlForFile("assets/search-worker-entry-w3-ABC12345.js")).toBe(immutable);
  });

  it("không nhầm thư mục có tên kết thúc bằng 'assets'", () => {
    expect(
      cacheControlForFile("C:\\app\\dist\\public\\myassets\\main.a1b2.js")
    ).toBeUndefined();
  });

  it("trả no-cache cho index.html ở cả hai hệ điều hành", () => {
    expect(cacheControlForFile("/srv/app/dist/public/index.html")).toBe(
      "no-cache"
    );
    expect(cacheControlForFile("C:\\app\\dist\\public\\index.html")).toBe(
      "no-cache"
    );
  });

  it("không đặt cache cho file không có hash và không phải index.html", () => {
    expect(
      cacheControlForFile("/srv/app/dist/public/robots.txt")
    ).toBeUndefined();
  });
});
