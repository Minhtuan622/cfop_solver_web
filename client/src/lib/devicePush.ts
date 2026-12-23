import { nativePushPlatform, storedNativeEndpoint } from "@/lib/nativePush";

/** Endpoint thông báo đẩy đang có trên thiết bị này, hoặc null; không chờ service worker nếu chưa đăng ký. */
export async function registeredPushEndpoint(): Promise<string | null> {
  if (nativePushPlatform()) return storedNativeEndpoint();
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager?.getSubscription())?.endpoint ?? null;
}
