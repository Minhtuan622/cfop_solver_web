/**
 * Đặt lại chỗ đang đọc khi nội dung còn dựng dở: ảnh, khối 3D phía trên hiện ra sau sẽ đẩy trang đi, nên thử lại
 * vài nhịp tới khi chỗ đọc đứng yên. Người dùng chạm, cuộn hay gõ phím là thôi ngay, không giành lại trang.
 * `place` trả về `true` khi đã đúng chỗ. Hàm trả về dùng để hủy.
 */
export function settlePosition(place: () => boolean, { step = 50, tries = 50, hold = 12, onDone }: { step?: number; tries?: number; hold?: number; onDone?: () => void } = {}): () => void {
  let timer = 0;
  let left = tries;
  let held = 0;
  let active = true;
  const inputs = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  const stop = () => {
    if (!active) return;
    active = false;
    window.clearTimeout(timer);
    for (const type of inputs) window.removeEventListener(type, stop, true);
    onDone?.();
  };
  const run = () => {
    if (!active) return;
    held = place() ? held + 1 : 0;
    left -= 1;
    if (held >= hold || left <= 0) stop();
    else timer = window.setTimeout(run, step);
  };
  for (const type of inputs) window.addEventListener(type, stop, { capture: true, passive: true });
  run();
  return stop;
}
