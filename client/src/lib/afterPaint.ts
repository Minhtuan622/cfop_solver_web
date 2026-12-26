/**
 * Chạy `task` sau khi trình duyệt đã vẽ khung hình kế tiếp. Tab ẩn không vẽ nên có hẹn giờ dự phòng.
 */
export function afterPaint(task: () => void) {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    window.clearTimeout(fallback);
    task();
  };
  const fallback = window.setTimeout(run, 100);
  window.requestAnimationFrame(() => window.setTimeout(run, 0));
}
