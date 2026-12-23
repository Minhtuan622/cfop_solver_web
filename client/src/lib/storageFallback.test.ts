import { describe, expect, it } from "vitest";
import { ensureStorage, memoryStorage } from "./storageFallback";

describe("ensureStorage", () => {
  it("thay bộ nhớ tạm khi trình duyệt chặn lưu trữ", () => {
    const target = {} as Window;
    Object.defineProperty(target, "localStorage", { configurable: true, get: () => { throw new Error("denied"); } });
    Object.defineProperty(target, "sessionStorage", { configurable: true, value: null });
    ensureStorage(target);
    target.localStorage.setItem("a", "1");
    expect(target.localStorage.getItem("a")).toBe("1");
    expect(target.sessionStorage.getItem("a")).toBeNull();
  });

  it("giữ nguyên bộ nhớ đang dùng được", () => {
    const real = memoryStorage();
    const target = { localStorage: real, sessionStorage: real };
    ensureStorage(target);
    expect(target.localStorage).toBe(real);
  });
});
