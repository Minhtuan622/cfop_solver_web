import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: vi.fn(() => false) } }));

import { Capacitor } from "@capacitor/core";
import { apiFetch, clearNativeSession, publicOrigin, readNativeToken, writeNativeToken } from "./nativeApp";

afterEach(() => {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
  vi.unstubAllGlobals();
  clearNativeSession();
});

describe("apiFetch", () => {
  it("web: giữ cookie, không thêm header native", async () => {
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("/api/trpc");
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect(init.credentials).toBe("include");
    expect(init.headers).toBeUndefined();
  });

  it("native: gửi Bearer, lưu token mới từ header phản hồi", async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    writeNativeToken("old");
    const fetchMock = vi.fn(async () => new Response("{}", { headers: { "x-cfop-session-token": "fresh" } }));
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("https://api.example/api/trpc");
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    const headers = init.headers as Headers;
    expect(headers.get("authorization")).toBe("Bearer old");
    expect(headers.get("x-cfop-client")).toBe("native");
    expect(init.credentials).toBe("omit");
    expect(readNativeToken()).toBe("fresh");
  });
});

describe("publicOrigin", () => {
  it("web: link chia sẻ dùng đúng gốc của trang đang mở", () => {
    vi.stubGlobal("window", { location: { origin: "https://cfop.example" } });
    expect(publicOrigin()).toBe("https://cfop.example");
  });

  it("native: dùng địa chỉ backend, không dùng https://localhost của app", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://cfop.example/");
    vi.resetModules();
    const { Capacitor: fresh } = await import("@capacitor/core");
    vi.mocked(fresh.isNativePlatform).mockReturnValue(true);
    vi.stubGlobal("window", { location: { origin: "https://localhost" } });
    const native = await import("./nativeApp");
    expect(native.publicOrigin()).toBe("https://cfop.example");
    vi.unstubAllEnvs();
  });
});
