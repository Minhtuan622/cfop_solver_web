import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";

/** Chạy trong app Capacitor (Android/iOS) thay vì trình duyệt. */
export const isNativeApp = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

const TOKEN_KEY = "cfop-native-session-v1";
const configuredBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "") ?? "";

/** Web dùng đường dẫn tương đối; app native cần URL tuyệt đối tới backend. */
export const apiBaseUrl = () => (isNativeApp() ? configuredBase : "");

/**
 * Gốc của link đem đi chia sẻ. Trong app, trang chạy ở https://localhost nên link phải trỏ về web thật,
 * không thì người nhận bấm vào không mở được gì.
 */
export const publicOrigin = () => apiBaseUrl() || window.location.origin;

export const readNativeToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const writeNativeToken = (token: string | null) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* bỏ qua: không có localStorage thì người dùng chỉ phải đăng nhập lại */
  }
};

/** fetch cho tRPC: web giữ cookie, app native gửi/nhận token qua header. */
export function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (!isNativeApp()) return globalThis.fetch(input, { ...(init ?? {}), credentials: "include" });
  const headers = new Headers(init?.headers);
  headers.set("x-cfop-client", "native");
  const token = readNativeToken();
  if (token) headers.set("authorization", `Bearer ${token}`);
  return globalThis.fetch(input, { ...(init ?? {}), headers, credentials: "omit" }).then(response => {
    const issued = response.headers.get("x-cfop-session-token");
    if (issued) writeNativeToken(issued);
    return response;
  });
}

/** Sau khi đăng xuất hoặc phiên bị thu hồi thì bỏ token đã lưu. */
export const clearNativeSession = () => writeNativeToken(null);

export type NativeProvider = "google" | "facebook" | "wca";

/** Mở trang đăng nhập OAuth trong trình duyệt hệ thống; kết quả quay về app qua deep link. */
export async function startNativeSignIn(provider: NativeProvider) {
  await Browser.open({ url: `${apiBaseUrl()}/api/native-auth/start?provider=${provider}` });
}

export const NATIVE_SIGN_IN_FAILED_EVENT = "cfop:native-sign-in-failed";
const announceNativeSignInFailed = () => {
  window.dispatchEvent(new Event(NATIVE_SIGN_IN_FAILED_EVENT));
};

/** Nhận deep link `com.minhtuan622.cubivance://auth?code=…`, đổi mã lấy token phiên rồi gọi `onSignedIn`. */
export async function listenForNativeSignIn(onSignedIn: () => void, onFailed: () => void = announceNativeSignInFailed) {
  if (!isNativeApp()) return;
  await App.addListener("appUrlOpen", async ({ url }) => {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return;
    }
    if (parsed.protocol !== "com.minhtuan622.cubivance:" || parsed.hostname !== "auth") return;
    await Browser.close().catch(() => undefined);
    const code = parsed.searchParams.get("code");
    if (!code) return onFailed();
    try {
      const response = await globalThis.fetch(`${apiBaseUrl()}/api/native-auth/exchange`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-cfop-client": "native" },
        body: JSON.stringify({ code }),
        credentials: "omit",
      });
      if (!response.ok) return onFailed();
      const body = (await response.json()) as { token?: unknown };
      if (typeof body.token !== "string") return onFailed();
      writeNativeToken(body.token);
      onSignedIn();
    } catch {
      // Mạng lỗi: báo ngay trong hộp đăng nhập để người dùng bấm lại.
      onFailed();
    }
  });
}

/** Đổi màu chữ/biểu tượng thanh trạng thái theo giao diện sáng/tối của app (chỉ trong app native). */
export async function syncNativeStatusBar(): Promise<void> {
  if (!isNativeApp()) return;
  const { StatusBar, Style } = await import("@capacitor/status-bar");
  const apply = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
  };
  apply();
  new MutationObserver(apply).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
}
