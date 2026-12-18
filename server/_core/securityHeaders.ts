import helmet from "helmet";

/** Gốc (origin) của máy chủ Umami nếu đã cấu hình, để CSP cho phép tải script và gửi lượt xem. */
export function umamiOrigin(src = process.env.VITE_UMAMI_SRC): string[] {
  try {
    const url = new URL(src ?? "");
    return url.protocol === "https:" ? [url.origin] : [];
  } catch {
    return [];
  }
}

export function securityHeaders() {
  const umami = umamiOrigin();
  return [
    helmet({ contentSecurityPolicy: false }),
    helmet.contentSecurityPolicy({
      reportOnly: true,
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", "https:", "data:"],
        frameAncestors: ["'self'"],
        // blob: cho ảnh nền người dùng tự tải lên (giữ trong IndexedDB rồi vẽ qua blob: URL).
        imgSrc: ["'self'", "data:", "https:", "blob:"],
        // Trang Phân tích video phát file người dùng chọn qua blob: URL (không tải lên máy chủ).
        mediaSrc: ["'self'", "blob:"],
        // Phân tích video nhúng trình phát YouTube (youtube-nocookie) qua IFrame API.
        frameSrc: ["'self'", "https://www.youtube-nocookie.com", "https://www.youtube.com"],
        objectSrc: ["'none'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "'wasm-unsafe-eval'",
          "blob:",
          "https://www.youtube.com",
          ...umami,
        ],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: [
          "'self'",
          "https://raw.githubusercontent.com",
          "https://www.worldcubeassociation.org",
          // Sentry nhận báo lỗi (chỉ khi bản build có VITE_SENTRY_DSN). DSN mới của Sentry
          // trỏ về host theo vùng (o123.ingest.us.sentry.io), không khớp *.ingest.sentry.io.
          "https://*.ingest.sentry.io",
          "https://*.ingest.us.sentry.io",
          "https://*.ingest.de.sentry.io",
          ...umami,
        ],
        workerSrc: ["blob:", "'self'"],
        // Helmet tự thêm `upgrade-insecure-requests`; trình duyệt bỏ qua và báo cảnh báo ở mỗi
        // phản hồi khi chính sách ở chế độ report-only, nên tắt hẳn.
        upgradeInsecureRequests: null,
      },
    }),
  ];
}
