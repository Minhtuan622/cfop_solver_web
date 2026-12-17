import { scrubErrorMessage, telemetryRoute } from "./telemetry";

/**
 * Phần của sự kiện Sentry mà app đụng tới. Giữ kiểu tối giản để dùng chung cho `@sentry/browser` và `@sentry/node`
 * mà không kéo SDK vào `shared/`.
 */
export type ScrubbableEvent = {
  message?: string;
  user?: unknown;
  server_name?: string;
  extra?: unknown;
  request?: { url?: string; cookies?: unknown; headers?: unknown; data?: unknown; query_string?: unknown; env?: unknown };
  exception?: { values?: Array<{ value?: string }> };
  breadcrumbs?: Array<{ category?: string; message?: string; data?: Record<string, unknown> }>;
};

function routeOf(url: string): string {
  try {
    return telemetryRoute(new URL(url, "http://localhost").pathname);
  } catch {
    return "/";
  }
}

/**
 * Bỏ mọi thứ có thể chỉ ra người dùng trước khi một lỗi rời máy: không người dùng, không cookie, header, body hay
 * query string; URL chỉ còn đoạn đường dẫn đầu (giống telemetry), thông báo lỗi bỏ URL, email và dãy số dài.
 * Breadcrumb chỉ giữ chuyển trang, cũng rút về đoạn đường dẫn đầu.
 */
export function scrubSentryEvent<T extends ScrubbableEvent>(event: T): T {
  delete event.user;
  delete event.server_name;
  delete event.extra;
  if (event.request) {
    const url = event.request.url;
    event.request = url ? { url: routeOf(url) } : {};
  }
  if (event.message) event.message = scrubErrorMessage(event.message);
  for (const value of event.exception?.values ?? []) {
    if (value.value) value.value = scrubErrorMessage(value.value);
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .filter(crumb => crumb.category === "navigation")
      .map(crumb => ({
        category: "navigation",
        data: {
          from: routeOf(String(crumb.data?.from ?? "/")),
          to: routeOf(String(crumb.data?.to ?? "/")),
        },
      }));
  }
  return event;
}
