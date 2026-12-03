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
