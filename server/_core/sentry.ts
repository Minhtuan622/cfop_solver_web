import * as Sentry from "@sentry/node";
import type { Express } from "express";
import { scrubSentryEvent } from "../../shared/sentryScrub";

let enabled = false;

/**
 * Bật Sentry phía máy chủ khi có `SENTRY_DSN`. Chỉ bắt lỗi (không đo hiệu năng, không gửi dữ liệu cá nhân), để
 * nằm gọn trong gói miễn phí. Không có DSN thì không làm gì.
 */
export function initServerSentry(env: NodeJS.ProcessEnv = process.env): boolean {
  const dsn = env.SENTRY_DSN?.trim();
  if (!dsn) return false;
  Sentry.init({
    dsn,
    environment: env.SENTRY_ENVIRONMENT || env.RAILWAY_ENVIRONMENT_NAME || "production",
    release: env.RAILWAY_GIT_COMMIT_SHA || undefined,
    // Không thu gì định danh người dùng; scrubSentryEvent còn lọc thêm một lần trước khi gửi.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    tracesSampleRate: 0,
    defaultIntegrations: false,
    integrations: [
      Sentry.onUncaughtExceptionIntegration(),
      Sentry.onUnhandledRejectionIntegration(),
      Sentry.linkedErrorsIntegration(),
      Sentry.dedupeIntegration(),
      Sentry.functionToStringIntegration(),
    ],
    beforeSend: event => scrubSentryEvent(event),
  });
  enabled = true;
  console.log("[Sentry] Error reporting enabled.");
  return true;
}

/** Gửi một lỗi máy chủ lên Sentry (không làm gì khi Sentry tắt). */
export function captureServerError(error: unknown, tags?: Record<string, string>) {
  if (!enabled) return;
  Sentry.withScope(scope => {
    if (tags) scope.setTags(tags);
    Sentry.captureException(error);
  });
}

/** Gắn bộ bắt lỗi Express cuối chuỗi middleware để lỗi chưa xử lý cũng tới Sentry. */
export function registerSentryErrorHandler(app: Express) {
  if (!enabled) return;
  Sentry.setupExpressErrorHandler(app);
}
