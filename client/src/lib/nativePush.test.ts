import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { handlers, push } = vi.hoisted(() => {
  const handlers = new Map<string, (payload: never) => void>();
  const push = {
    checkPermissions: vi.fn(async () => ({ receive: "granted" })),
    requestPermissions: vi.fn(async () => ({ receive: "granted" })),
    register: vi.fn(async () => undefined),
    unregister: vi.fn(async () => undefined),
    addListener: vi.fn(async (name: string, handler: (payload: never) => void) => {
      handlers.set(name, handler);
    }),
  };
  return { handlers, push };
});

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: vi.fn(() => true), getPlatform: () => "ios" } }));
vi.mock("@capacitor/push-notifications", () => ({ PushNotifications: push }));

import {
  forgetNativePush,
  listenForNativePushTap,
  nativeEndpointFor,
  registerForNativePush,
  storedNativeEndpoint,
} from "./nativePush";

beforeEach(() => {
  handlers.clear();
  localStorage.clear();
  push.checkPermissions.mockResolvedValue({ receive: "granted" });
  push.register.mockImplementation(async () => {
    handlers.get("registration")?.({ value: "device-token" } as never);
  });
});

afterEach(() => vi.clearAllMocks());

describe("push native phía app", () => {
  it("xin quyền khi cần, lấy token thiết bị và nhớ endpoint", async () => {
    push.checkPermissions.mockResolvedValue({ receive: "prompt" });
    const result = await registerForNativePush();
    expect(push.requestPermissions).toHaveBeenCalled();
    expect(result).toEqual({ status: "granted", token: "device-token" });
    expect(storedNativeEndpoint()).toBe(nativeEndpointFor("ios", "device-token"));
    expect(storedNativeEndpoint()).toBe("native:ios:device-token");
  });

  it("người dùng từ chối quyền thì không đăng ký và không lưu token", async () => {
    push.checkPermissions.mockResolvedValue({ receive: "denied" });
    expect(await registerForNativePush()).toEqual({ status: "denied" });
    expect(push.register).not.toHaveBeenCalled();
    expect(storedNativeEndpoint()).toBeNull();
  });

  it("quên đăng ký: xóa token đã lưu và hủy đăng ký với hệ điều hành", async () => {
    await registerForNativePush();
    forgetNativePush();
    expect(storedNativeEndpoint()).toBeNull();
    expect(push.unregister).toHaveBeenCalled();
  });

  it("chạm thông báo chỉ điều hướng tới đường dẫn nội bộ", async () => {
    const navigate = vi.fn();
    await listenForNativePushTap(navigate);
    const tap = handlers.get("pushNotificationActionPerformed")!;
    tap({ notification: { data: { url: "/daily" } } } as never);
    tap({ notification: { data: { url: "//evil.example" } } } as never);
    tap({ notification: { data: { url: "https://evil.example" } } } as never);
    tap({ notification: { data: {} } } as never);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/daily");
  });
});
