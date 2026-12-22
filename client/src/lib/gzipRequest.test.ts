// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { gunzipSync } from "node:zlib";
import { GZIP_MIN_BODY_CHARS, resetGzipFallback, withGzipBodies } from "./gzipRequest";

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

  it("gửi lại bản thường nếu thân nén bị từ chối, rồi thôi nén", async () => {
    resetGzipFallback();
    const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
      new Headers(init?.headers).get("content-encoding") === "gzip"
        ? new Response("Unsupported Content-Encoding", { status: 415, headers: { "content-type": "text/html" } })
        : new Response("{}", { headers: { "content-type": "application/json" } }));
    const body = "x".repeat(GZIP_MIN_BODY_CHARS + 1);
    const send = withGzipBodies(fetcher);
    expect((await send("/api/trpc/x", { method: "POST", body })).status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1][1]?.body).toBe(body);
    await send("/api/trpc/x", { method: "POST", body });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls[2][1]?.body).toBe(body);
    resetGzipFallback();
  });

  it("không gửi lại khi máy chủ trả lỗi tRPC dạng JSON", async () => {
    const fetcher = vi.fn(async () => new Response("[]", { status: 400, headers: { "content-type": "application/json" } }));
    await withGzipBodies(fetcher)("/api/trpc/x", { method: "POST", body: "y".repeat(GZIP_MIN_BODY_CHARS + 1) });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
