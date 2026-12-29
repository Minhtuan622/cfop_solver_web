import { useLayoutEffect, useRef } from "react";
import { readHistoryView, writeHistoryView } from "./historyViewState";

/**
 * Bấm Quay lại về một danh sách dài thì về đúng chỗ đang đọc. Trên máy tính phần nội dung cuộn trong khung riêng
 * nên trình duyệt không tự nhớ hộ. Chỗ đọc nằm trong chính mục lịch sử, nên mở lại bằng liên kết vẫn bắt đầu từ đầu.
 */
const KEY = "readingPosition";
type View = { top: number };
const STEP_MS = 50;
/** Ảnh và các thẻ phía trên dựng thêm một lúc mới đủ cao, nên thử tới một giây; tới nơi rồi còn giữ vài nhịp. */
const TRIES = 20;
const HOLD = 6;

function frame(): HTMLElement | null {
  const element = document.querySelector<HTMLElement>("[data-page-scroll]");
  return element && /auto|scroll/.test(getComputedStyle(element).overflowY) ? element : null;
}

const read = () => Math.round(frame()?.scrollTop ?? window.scrollY);

function write(top: number) {
  // Trang bật cuộn mượt (index.css); trả về chỗ cũ thì phải tới ngay.
  (frame() ?? window).scrollTo({ top, left: 0, behavior: "instant" });
}

/** `path` là đường dẫn của trang chứa danh sách; `ready`: danh sách đã có nội dung để cuộn tới. */
export function useReadingPosition(path: string, ready: boolean) {
  const target = useRef<number | null>(null);
  useLayoutEffect(() => {
    target.current = readHistoryView<View>(KEY).top ?? null;
    let timer = 0;
    const save = () => {
      window.clearTimeout(timer);
      // Đang chờ trả về chỗ cũ, hay trang đã đổi đường dẫn mà trang mới chưa dựng xong, thì không ghi.
      if (target.current !== null || window.location.pathname !== path) return;
      const top = read();
      if (top !== (readHistoryView<View>(KEY).top ?? 0)) writeHistoryView<View>(KEY, { top });
    };
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, 150);
    };
    const cancel = () => { target.current = null; };
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    window.addEventListener("scroll", later, { capture: true, passive: true });
    // Bấm vào liên kết thì ghi ngay, trước khi trang đổi.
    window.addEventListener("click", save, true);
    for (const type of inputs) window.addEventListener(type, cancel, { capture: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", later, true);
      window.removeEventListener("click", save, true);
      for (const type of inputs) window.removeEventListener(type, cancel, true);
    };
  }, [path]);
  useLayoutEffect(() => {
    if (!ready || target.current === null) return;
    const top = target.current;
    let tries = 0;
    let held = 0;
    let timer = 0;
    const step = () => {
      if (target.current === null) return;
      if (Math.abs(read() - top) > 2) write(top);
      held = Math.abs(read() - top) <= 2 ? held + 1 : 0;
      tries += 1;
      if (held >= HOLD || tries >= TRIES) target.current = null;
      else timer = window.setTimeout(step, STEP_MS);
    };
    step();
    return () => window.clearTimeout(timer);
  }, [path, ready]);
}
