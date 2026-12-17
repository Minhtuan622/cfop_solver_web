import { scrubSentryEvent } from "../../../shared/sentryScrub";
import { isInAppBrowserNoise, telemetryAllowed } from "./webVitals";

/**
 * Bật Sentry cho trình duyệt khi bản build có `VITE_SENTRY_DSN`. Không có DSN, hoặc người dùng bật Do Not Track /
 * Global Privacy Control, thì SDK không được tải về. Không đo hiệu năng, không ghi phiên, không gửi dữ liệu cá nhân.
 */
export async function startSentry(): Promise<boolean> {
  const dsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim();
  if (!dsn || import.meta.env.DEV || !telemetryAllowed()) return false;
  const Sentry = await import("@sentry/browser");
  Sentry.init({
    dsn,
    environment: (import.meta.env.VITE_SENTRY_ENVIRONMENT as string | undefined) || "production",
    // Không thu gì định danh người dùng; scrubSentryEvent còn lọc thêm một lần trước khi gửi.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    tracesSampleRate: 0,
    maxBreadcrumbs: 20,
    beforeBreadcrumb: crumb => (crumb.category === "navigation" ? crumb : null),
    beforeSend: event => {
      const message = event.exception?.values?.[0]?.value ?? event.message ?? "";
      if (isInAppBrowserNoise(message)) return null;
      return scrubSentryEvent(event);
    },
  });
  return true;
}
