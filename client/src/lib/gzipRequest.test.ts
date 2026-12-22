// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { gunzipSync } from "node:zlib";
import { GZIP_MIN_BODY_CHARS, withGzipBodies } from "./gzipRequest";

describe("withGzipBodies", () => {
  it("nén thân lớn và gắn Content-Encoding", async () => {
    const fetcher = vi.fn(async () => new Response("ok"));
    const body = JSON.stringify({ timer: "R U R' U' ".repeat(GZIP_MIN_BODY_CHARS / 5) });
    await withGzipBodies(fetcher)("/api/trpc/x", { method: "POST", body, headers: { "content-type": "application/json" } });
    const init = fetcher.mock.calls[0][1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get("content-encoding")).toBe("gzip");
    expect(headers.get("content-type")).toBe("application/json");
    const sent = Buffer.from(init.body as ArrayBuffer);
    expect(sent.length).toBeLessThan(body.length / 5);
    expect(gunzipSync(sent).toString("utf8")).toBe(body);
  });

  it("giữ nguyên thân nhỏ", async () => {
    const fetcher = vi.fn(async () => new Response("ok"));
    await withGzipBodies(fetcher)("/api/trpc/x", { method: "POST", body: "{}" });
    expect(fetcher.mock.calls[0][1]).toEqual({ method: "POST", body: "{}" });
  });
});
