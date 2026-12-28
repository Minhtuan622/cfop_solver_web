import { useEffect } from "react";
import { useLocation } from "wouter";
import { analyticsPath } from "@shared/telemetry";
import { isNativeApp } from "./nativeApp";
import { telemetryAllowed } from "./webVitals";

type UmamiPayload = Record<string, unknown> & { url?: string; referrer?: string };
type Umami = { track: (payload: (props: UmamiPayload) => UmamiPayload) => void };

declare global {
  interface Window {
    umami?: Umami;
  }
}

/** Cấu hình Umami lúc build; thiếu một trong hai biến thì không tải gì. */
export function umamiConfig(env: Record<string, unknown> = import.meta.env) {
  const src = typeof env.VITE_UMAMI_SRC === "string" ? env.VITE_UMAMI_SRC.trim() : "";
  const websiteId = typeof env.VITE_UMAMI_WEBSITE_ID === "string" ? env.VITE_UMAMI_WEBSITE_ID.trim() : "";
  if (!src || !websiteId) return null;
  try {
    const url = new URL(src);
    if (url.protocol !== "https:") return null;
    return { src: url.href, websiteId };
  } catch {
    return null;
  }
}

const CAMPAIGN_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;

/**
 * Ba nhãn gắn vào link mình tự đăng (`?utm_source=ten-nhom`) để biết bài nào đưa người tới. Mọi tham số
 * khác (scramble, mã đặt lại mật khẩu, fbclid…) bị bỏ, giá trị lạ cũng bỏ.
 */
export function campaignQuery(search: string): string {
  const params = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of CAMPAIGN_KEYS) {
    const value = params.get(key)?.toLowerCase();
    if (value && /^[a-z0-9_-]{1,40}$/.test(value)) kept.set(key, value);
  }
  const query = kept.toString();
  return query ? `?${query}` : "";
}

let started = false;
/** Nhãn của lượt vào đầu tiên, gửi kèm đúng một lượt xem rồi bỏ. */
let campaign = "";

/**
 * Tải script Umami (không cookie, không lưu gì trên máy). Tắt tự đếm của Umami để chỉ gửi đường dẫn
 * đã che mã phòng và ID, không gửi query string (trừ ba nhãn utm ở lượt vào đầu). Bỏ qua khi bật
 * Do Not Track hoặc trong app Android.
 */
export function startUmami() {
  const config = umamiConfig();
  if (started || !config || import.meta.env.DEV || isNativeApp() || !telemetryAllowed()) return;
  started = true;
  // Đọc ngay lúc mở trang, trước khi app đổi địa chỉ.
  campaign = campaignQuery(window.location.search);
  const script = document.createElement("script");
  script.defer = true;
  script.src = config.src;
  script.dataset.websiteId = config.websiteId;
  script.dataset.autoTrack = "false";
  script.dataset.doNotTrack = "true";
  script.dataset.excludeSearch = "true";
  script.dataset.excludeHash = "true";
  script.addEventListener("load", () => trackPageView(window.location.pathname));
  document.head.appendChild(script);
}

export function trackPageView(pathname: string) {
  if (!window.umami) return;
  const url = analyticsPath(pathname) + campaign;
  campaign = "";
  window.umami.track(props => ({ ...props, url }));
}

/** Gửi một lượt xem mỗi khi đổi trang (khi Umami đã tải). */
export function useAnalyticsPageViews() {
  const [location] = useLocation();
  useEffect(() => {
    trackPageView(location);
  }, [location]);
}
