// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

const original = Object.getOwnPropertyDescriptor(window, "localStorage")!;

afterEach(() => {
  Object.defineProperty(window, "localStorage", original);
  vi.resetModules();
});

describe("storageFallback", () => {
  it("bộ nhớ dùng được thì giữ nguyên", async () => {
    const before = window.localStorage;
    expect((await import("./storageFallback")).storageBlocked).toBe(false);
    expect(window.localStorage).toBe(before);
  });

  it("bộ nhớ bị chặn thì thay bằng bộ nhớ tạm", async () => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    expect((await import("./storageFallback")).storageBlocked).toBe(true);
    window.localStorage.setItem("a", "1");
    expect(window.localStorage.getItem("a")).toBe("1");
  });
});
