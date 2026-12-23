import { describe, expect, it, vi } from "vitest";
import { clientAddress, RateLimiter } from "./infrastructure/rateLimit";

describe("RateLimiter", () => {
  it("allows requests inside the window and rejects the one past the limit", () => {
    const limiter = new RateLimiter();
    const rule = { limit: 3, windowMs: 1_000 };

    expect(limiter.consume("key", rule, 0).allowed).toBe(true);
    expect(limiter.consume("key", rule, 10).allowed).toBe(true);
    expect(limiter.consume("key", rule, 20).allowed).toBe(true);

    const blocked = limiter.consume("key", rule, 30);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBe(970);
  });

  it("starts a fresh window once the previous one expires", () => {
    const limiter = new RateLimiter();
    const rule = { limit: 1, windowMs: 100 };

    expect(limiter.consume("key", rule, 0).allowed).toBe(true);
    expect(limiter.consume("key", rule, 50).allowed).toBe(false);
    expect(limiter.consume("key", rule, 150).allowed).toBe(true);
  });

  it("does not extend the window when a blocked attempt arrives", () => {
    const limiter = new RateLimiter();
    const rule = { limit: 1, windowMs: 1_000 };

    limiter.consume("key", rule, 0);
    expect(limiter.consume("key", rule, 500).allowed).toBe(false);
    expect(limiter.consume("key", rule, 900).allowed).toBe(false);
    expect(limiter.consume("key", rule, 1_000).allowed).toBe(true);
  });

  it("tracks each key independently", () => {
    const limiter = new RateLimiter();
    const rule = { limit: 1, windowMs: 1_000 };

    expect(limiter.consume("a", rule, 0).allowed).toBe(true);
    expect(limiter.consume("b", rule, 0).allowed).toBe(true);
    expect(limiter.consume("a", rule, 10).allowed).toBe(false);
    expect(limiter.consume("b", rule, 10).allowed).toBe(false);
  });

  it("reports the remaining budget without counting an attempt", () => {
    const limiter = new RateLimiter();
    const rule = { limit: 2, windowMs: 1_000 };

    expect(limiter.peek("key", rule, 0).remaining).toBe(2);
    limiter.consume("key", rule, 0);
    expect(limiter.peek("key", rule, 0).remaining).toBe(1);
    limiter.consume("key", rule, 0);
    expect(limiter.peek("key", rule, 0).allowed).toBe(false);
    expect(limiter.peek("key", rule, 0).remaining).toBe(0);
  });

  it("resets a single key or the whole limiter", () => {
    const limiter = new RateLimiter();
    const rule = { limit: 1, windowMs: 1_000 };

    limiter.consume("a", rule, 0);
    limiter.consume("b", rule, 0);
    limiter.reset("a");
    expect(limiter.consume("a", rule, 10).allowed).toBe(true);
    expect(limiter.consume("b", rule, 10).allowed).toBe(false);

    limiter.reset();
    expect(limiter.consume("b", rule, 20).allowed).toBe(true);
  });

  it("evicts expired buckets and stays bounded when every bucket is live", () => {
    const limiter = new RateLimiter(3);
    const rule = { limit: 5, windowMs: 100 };

    limiter.consume("a", rule, 0);
    limiter.consume("b", rule, 0);
    limiter.consume("c", rule, 0);
    limiter.consume("d", rule, 0);
    expect(limiter.consume("a", rule, 0).allowed).toBe(true);
  });

  it("giữ đúng giới hạn với rất nhiều khoá mà không chậm dần", () => {
    const limiter = new RateLimiter(1_000);
    const rule = { limit: 1, windowMs: 60_000 };
    const started = performance.now();
    for (let index = 0; index < 50_000; index += 1) limiter.consume(`ip-${index}`, rule, index);
    expect(limiter.size()).toBe(1_000);
    expect(limiter.consume("ip-49999", rule, 50_000).allowed).toBe(false);
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  it("dọn bucket hết hạn", () => {
    const limiter = new RateLimiter();
    const rule = { limit: 1, windowMs: 100 };
    limiter.consume("a", rule, 0);
    limiter.consume("b", rule, 0);
    limiter.consume("c", rule, 5_000);
    expect(limiter.size()).toBe(1);
  });
});

describe("clientAddress", () => {
  it("đứng sau hai lớp proxy (TRUST_PROXY=2) thì lấy địa chỉ của khách, không lấy máy CDN", () => {
    vi.stubEnv("TRUST_PROXY", "2");
    const at = (forwarded: string) => clientAddress({ headers: { "x-forwarded-for": forwarded } }, true);
    expect(at("203.0.113.7, 152.233.23.1")).toBe("203.0.113.7");
    expect(at("9.9.9.9, 203.0.113.7, 152.233.23.1")).toBe("203.0.113.7");
    // Khách tự gửi nhiều địa chỉ giả: vẫn chỉ tính địa chỉ mà lớp CDN ghi.
    expect(at("1.1.1.1, 2.2.2.2, 203.0.113.7, 152.233.23.1")).toBe("203.0.113.7");
    // Vào thẳng không qua CDN, header giả đã bị bộ định tuyến bỏ: chuỗi chỉ có một địa chỉ thật.
    expect(at("203.0.113.7")).toBe("203.0.113.7");
    vi.unstubAllEnvs();
  });

  const proxied = { socket: { remoteAddress: "10.0.0.1" } };

  it("dùng hop của header khi proxy được tin (TRUST_PROXY bật)", () => {
    expect(
      clientAddress(
        { ...proxied, headers: { "x-forwarded-for": "203.0.113.7" } },
        true
      )
    ).toBe("203.0.113.7");
  });

  it("lấy hop cuối cùng để chuỗi giả không tạo được bucket mới", () => {
    expect(
      clientAddress(
        { ...proxied, headers: { "x-forwarded-for": "1.1.1.1, 198.51.100.2" } },
        true
      )
    ).toBe("198.51.100.2");
  });

  it("bỏ qua header khi proxy không được tin", () => {
    const direct = {
      socket: { remoteAddress: "198.51.100.9" },
      headers: { "x-forwarded-for": "203.0.113.7" },
    };
    expect(clientAddress(direct)).toBe("198.51.100.9");
  });

  it("bỏ qua header giả kể cả khi peer ở mạng nội bộ", () => {
    expect(
      clientAddress({
        ...proxied,
        headers: { "x-forwarded-for": "203.0.113.7" },
      })
    ).toBe("10.0.0.1");
  });

  it("rơi về địa chỉ socket khi thiếu header", () => {
    expect(clientAddress({ ...proxied, headers: {} }, true)).toBe("10.0.0.1");
    expect(
      clientAddress({ ...proxied, headers: { "x-forwarded-for": "  " } }, true)
    ).toBe("10.0.0.1");
  });

  it("rơi về unknown khi không có header lẫn socket", () => {
    expect(clientAddress({ headers: {} })).toBe("unknown");
  });

  it("đọc phần tử đầu khi header đến dạng mảng", () => {
    expect(
      clientAddress(
        { ...proxied, headers: { "x-forwarded-for": ["203.0.113.7"] } },
        true
      )
    ).toBe("203.0.113.7");
  });

  it("dùng req.ip khi proxy được tin nhưng không có header", () => {
    expect(
      clientAddress({ ...proxied, headers: {}, ip: "203.0.113.7" }, true)
    ).toBe("203.0.113.7");
  });
});
