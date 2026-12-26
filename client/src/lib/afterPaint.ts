/**
 * Chạy `task` sau khi trình duyệt đã vẽ khung hình kế tiếp. Tab ẩn không vẽ nên có hẹn giờ dự phòng;
 * đóng tab hay chuyển ứng dụng ngay lúc đó thì chạy luôn, để việc đang chờ (lưu lượt giải) không mất.
 */
export function afterPaint(task: () => void) {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    window.clearTimeout(fallback);
    window.removeEventListener("pagehide", run);
    document.removeEventListener("visibilitychange", runWhenHidden);
    task();
  };
  const runWhenHidden = () => {
    if (document.visibilityState === "hidden") run();
  };
  window.addEventListener("pagehide", run);
  document.addEventListener("visibilitychange", runWhenHidden);
  const fallback = window.setTimeout(run, 100);
  window.requestAnimationFrame(() => window.setTimeout(run, 0));
}
