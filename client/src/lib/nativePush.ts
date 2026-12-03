import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { isNativeApp } from "./nativeApp";

export type NativePushPlatform = "android" | "ios";

const TOKEN_KEY = "cfop-native-push-token-v1";

export function nativePushPlatform(): NativePushPlatform | null {
  if (!isNativeApp()) return null;
  const platform = Capacitor.getPlatform();
  return platform === "android" || platform === "ios" ? platform : null;
}

export const nativeEndpointFor = (platform: NativePushPlatform, token: string) => `native:${platform}:${token}`;

function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Endpoint của thiết bị này nếu đã đăng ký push native trước đó. */
export function storedNativeEndpoint() {
  const platform = nativePushPlatform();
  const token = readToken();
  return platform && token ? nativeEndpointFor(platform, token) : null;
}

export function forgetNativePush() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* bỏ qua */
  }
  void PushNotifications.unregister().catch(() => undefined);
}

export async function nativePushDenied() {
  if (!nativePushPlatform()) return false;
  try {
    return (await PushNotifications.checkPermissions()).receive === "denied";
  } catch {
    return false;
  }
}

/** Xin quyền và lấy token thiết bị (FCM trên Android, APNs trên iOS). */
export async function registerForNativePush(): Promise<{ status: "granted"; token: string } | { status: "denied" }> {
  let permission = await PushNotifications.checkPermissions();
  if (permission.receive === "prompt" || permission.receive === "prompt-with-rationale") {
    permission = await PushNotifications.requestPermissions();
  }
  if (permission.receive !== "granted") return { status: "denied" };
  const token = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("push registration timeout")), 15_000);
    void PushNotifications.addListener("registration", result => {
      clearTimeout(timer);
      resolve(result.value);
    });
    void PushNotifications.addListener("registrationError", error => {
      clearTimeout(timer);
      reject(new Error(error.error));
    });
    void PushNotifications.register();
  });
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* bỏ qua */
  }
  return { status: "granted", token };
}

/** Chạm vào thông báo thì mở đúng trang (`url` do server gửi, chỉ nhận đường dẫn nội bộ). */
export async function listenForNativePushTap(navigate: (path: string) => void) {
  if (!nativePushPlatform()) return;
  await PushNotifications.addListener("pushNotificationActionPerformed", action => {
    const url = (action.notification.data as { url?: unknown } | undefined)?.url;
    if (typeof url === "string" && url.startsWith("/") && !url.startsWith("//")) navigate(url);
  });
}
