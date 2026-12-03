import { afterEach, describe, expect, it, vi } from "vitest";
import { consumeNativeCode, issueNativeCode, nativeRedirect, NATIVE_APP_SCHEME } from "./services/nativeAuth";

afterEach(() => vi.useRealTimers());

describe("mã đăng nhập native", () => {
  it("dùng được đúng một lần", () => {
    const code = issueNativeCode("session-token");
    expect(consumeNativeCode(code)).toBe("session-token");
    expect(consumeNativeCode(code)).toBeNull();
  });

  it("hết hạn sau 60 giây và mã lạ bị từ chối", () => {
    vi.useFakeTimers();
    const code = issueNativeCode("late");
    vi.advanceTimersByTime(61_000);
    expect(consumeNativeCode(code)).toBeNull();
    expect(consumeNativeCode("khong-ton-tai")).toBeNull();
  });

  it("redirect về app chỉ mang mã hoặc lỗi, không mang token phiên", () => {
    expect(nativeRedirect({ code: "abc" })).toBe(`${NATIVE_APP_SCHEME}://auth?code=abc`);
    expect(nativeRedirect({ error: "login" })).toBe(`${NATIVE_APP_SCHEME}://auth?error=login`);
  });
});
