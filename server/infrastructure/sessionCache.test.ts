import { describe, expect, it } from "vitest";
import { SessionCache } from "./sessionCache";

describe("SessionCache", () => {
  it("trả lại tài khoản trong thời hạn và hết hạn theo ttl hoặc theo phiên", () => {
    const cache = new SessionCache<string>({ ttlMs: 1_000, maxEntries: 10 });
    cache.set("a", 1, "an", 10_000, cache.generation(), 0);
    expect(cache.get("a", 500)).toBe("an");
    expect(cache.get("a", 1_000)).toBeUndefined();

    cache.set("b", 2, "bình", 300, cache.generation(), 0);
    expect(cache.get("b", 299)).toBe("bình");
    expect(cache.get("b", 300)).toBeUndefined();
  });

  it("xoá mọi phiên của một tài khoản khi tài khoản đổi", () => {
    const cache = new SessionCache<string>({ ttlMs: 60_000, maxEntries: 10 });
    cache.set("a1", 1, "an", 100_000, cache.generation(), 0);
    cache.set("a2", 1, "an", 100_000, cache.generation(), 0);
    cache.set("b1", 2, "bình", 100_000, cache.generation(), 0);
    cache.invalidateAccount(1);
    expect(cache.get("a1", 1)).toBeUndefined();
    expect(cache.get("a2", 1)).toBeUndefined();
    expect(cache.get("b1", 1)).toBe("bình");
  });

  it("không ghi giá trị đọc trước khi có thay đổi", () => {
    const cache = new SessionCache<string>({ ttlMs: 60_000, maxEntries: 10 });
    const readAt = cache.generation();
    cache.invalidateToken("a");
    cache.set("a", 1, "cũ", 100_000, readAt, 0);
    expect(cache.get("a", 1)).toBeUndefined();
  });

  it("giữ số mục trong giới hạn, bỏ mục dùng lâu nhất", () => {
    const cache = new SessionCache<string>({ ttlMs: 60_000, maxEntries: 2 });
    cache.set("a", 1, "an", 100_000, cache.generation(), 0);
    cache.set("b", 2, "bình", 100_000, cache.generation(), 0);
    expect(cache.get("a", 1)).toBe("an");
    cache.set("c", 3, "chi", 100_000, cache.generation(), 0);
    expect(cache.size()).toBe(2);
    expect(cache.get("b", 1)).toBeUndefined();
    expect(cache.get("a", 1)).toBe("an");
  });
});
