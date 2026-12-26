/**
 * Chạy `task` sau khi trình duyệt đã vẽ khung hình kế tiếp. Tab ẩn không vẽ nên có hẹn giờ dự phòng;
 * đóng tab hay chuyển ứng dụng ngay lúc đó thì chạy luôn, để việc đang chờ (lưu lượt giải) không mất.
 */
export function afterPaint(task: () => void) {
  // Giữ đúng đối tượng đã đăng ký callback, thay vì đọc lại global khi callback chạy.
  const host = window;
  const doc = document;
  let done = false;
  let fallback: number | undefined;
  let frame: number | undefined;
  let paintTimer: number | undefined;
  const run = () => {
    if (done) return;
    done = true;
    if (fallback !== undefined) host.clearTimeout(fallback);
    if (frame !== undefined) host.cancelAnimationFrame(frame);
    if (paintTimer !== undefined) host.clearTimeout(paintTimer);
    host.removeEventListener("pagehide", run);
    doc.removeEventListener("visibilitychange", runWhenHidden);
    task();
  };
  const runWhenHidden = () => {
    if (doc.visibilityState === "hidden") run();
  };
  host.addEventListener("pagehide", run);
  doc.addEventListener("visibilitychange", runWhenHidden);
  fallback = host.setTimeout(run, 100);
  frame = host.requestAnimationFrame(() => {
    // Nếu pagehide/visibilitychange đã chạy task, không tạo thêm timeout sau đó.
    if (!done) paintTimer = host.setTimeout(run, 0);
  });
}
