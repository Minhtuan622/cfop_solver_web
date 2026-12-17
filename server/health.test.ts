import express from "express";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { checkDatabase, registerHealthRoutes } from "./_core/health";

let close: (() => void) | undefined;
afterEach(() => close?.());

async function serve(probe: () => Promise<boolean>) {
  const app = express();
  registerHealthRoutes(app, probe);
  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  close = () => server.close();
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe("/healthz", () => {
  it("trả 200 khi cơ sở dữ liệu trả lời", async () => {
    const base = await serve(async () => true);
    const res = await fetch(`${base}/healthz`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, server: { ok: true }, database: { ok: true } });
  });

  it("trả 503 khi cơ sở dữ liệu hỏng, máy chủ vẫn báo còn sống", async () => {
    const base = await serve(async () => false);
    const res = await fetch(`${base}/healthz`);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, server: { ok: true }, database: { ok: false } });
    expect((await fetch(`${base}/_app/health`)).status).toBe(200);
    expect((await fetch(`${base}/_app/ready`)).status).toBe(503);
  });

  it("coi cơ sở dữ liệu treo quá lâu là không sẵn sàng", async () => {
    const result = await checkDatabase(() => new Promise(() => undefined), 20);
    expect(result.ok).toBe(false);
  });

  it("coi lỗi khi hỏi cơ sở dữ liệu là không sẵn sàng", async () => {
    const result = await checkDatabase(() => Promise.reject(new Error("boom")));
    expect(result.ok).toBe(false);
  });
});
