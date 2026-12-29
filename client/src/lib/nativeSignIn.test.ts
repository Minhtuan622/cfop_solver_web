import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { listeners, browser } = vi.hoisted(() => ({
  listeners: [] as Array<(event: { url: string }) => unknown>,
  browser: { open: vi.fn(async (_options?: { url: string }) => undefined), close: vi.fn(async () => undefined) },
}));

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: vi.fn(() => true), getPlatform: () => "android" } }));
vi.mock("@capacitor/browser", () => ({ Browser: browser }));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: vi.fn(async (_name: string, handler: (event: { url: string }) => unknown) => {
      listeners.push(handler);
    }),
  },
}));

import { clearNativeSession, listenForNativeSignIn, readNativeToken, startNativeSignIn } from "./nativeApp";

const deliver = async (url: string) => {
  for (const handler of listeners) await handler({ url });
};

beforeEach(() => {
  listeners.length = 0;
  browser.open.mockClear();
  browser.close.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearNativeSession();
});

describe("đăng nhập OAuth trong app", () => {
  it("mở trình duyệt hệ thống tới /api/native-auth/start với đúng nhà cung cấp", async () => {
    await startNativeSignIn("google");
    expect(browser.open).toHaveBeenCalledTimes(1);
    expect(browser.open.mock.calls[0]![0]!.url).toContain("/api/native-auth/start?provider=google");
  });

  it("đổi mã ở deep link lấy token, lưu lại rồi báo đã đăng nhập", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ token: "tok-1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onSignedIn = vi.fn();
    await listenForNativeSignIn(onSignedIn);
    await deliver("com.minhtuan622.cubivance://auth?code=abc123");
    expect(browser.close).toHaveBeenCalled();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/api/native-auth/exchange");
    expect(JSON.parse(String(init.body))).toEqual({ code: "abc123" });
    expect(readNativeToken()).toBe("tok-1");
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it("bỏ qua deep link của app khác, thiếu mã hoặc server từ chối", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    const onSignedIn = vi.fn();
    const onFailed = vi.fn();
    await listenForNativeSignIn(onSignedIn, onFailed);
    await deliver("https://evil.example/auth?code=x");
    await deliver("com.other.app://auth?code=x");
    expect(onFailed).not.toHaveBeenCalled();
    await deliver("com.minhtuan622.cubivance://auth");
    expect(fetchMock).not.toHaveBeenCalled();
    await deliver("com.minhtuan622.cubivance://auth?code=bad");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readNativeToken()).toBeNull();
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it("lỗi mạng khi đổi mã không làm app sập và không lưu token", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    const onSignedIn = vi.fn();
    const onFailed = vi.fn();
    await listenForNativeSignIn(onSignedIn, onFailed);
    await deliver("com.minhtuan622.cubivance://auth?code=abc");
    expect(readNativeToken()).toBeNull();
    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onSignedIn).not.toHaveBeenCalled();
  });
});
