/**
 * Đăng ký service worker của PWA. Tự làm thay cho registerSW.js của vite-plugin-pwa vì file đó không bắt lỗi:
 * trình dựng trang của máy tìm kiếm hay trình duyệt chặn lưu trữ từ chối đăng ký thì thành lỗi gửi về Sentry.
 * Không có service worker thì web vẫn chạy, chỉ không dùng được khi mất mạng.
 */
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  });
}
