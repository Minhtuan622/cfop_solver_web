import { useLayoutEffect, useRef } from "react";

/**
 * Bấm Quay lại về một danh sách dài thì về đúng chỗ đang đọc. Trên máy tính phần nội dung cuộn trong khung riêng
 * nên trình duyệt không tự nhớ hộ; điện thoại cuộn cả trang nhưng danh sách dựng lại chậm hơn lúc trình duyệt trả chỗ.
 */
const positions = new Map<string, number>();
const KEEP = 30;
let wentBack = false;

if (typeof window !== "undefined") {
  // Nghe ở pha capture để biết trước khi bộ định tuyến dựng lại trang (React vẽ xen giữa hai trình nghe).
  window.addEventListener("popstate", () => { wentBack = true; }, true);
  // Điều hướng mới (bấm liên kết) thì trang sau mở từ đầu như thường.
  for (const type of ["pointerdown", "keydown"] as const) window.addEventListener(type, () => { wentBack = false; }, true);
}

function frame(): HTMLElement | null {
  const element = document.querySelector<HTMLElement>("[data-page-scroll]");
  return element && /auto|scroll/.test(getComputedStyle(element).overflowY) ? element : null;
}

const read = () => frame()?.scrollTop ?? window.scrollY;

function write(top: number) {
  const element = frame();
  // Trang bật cuộn mượt (index.css); trả về chỗ cũ thì phải tới ngay.
  (element ?? window).scrollTo({ top, left: 0, behavior: "instant" });
}

/** `path` là đường dẫn của trang chứa danh sách; `ready`: danh sách đã có nội dung để cuộn tới. */
export function useReadingPosition(path: string, ready: boolean) {
  const target = useRef<number | null>(null);
  useLayoutEffect(() => {
    target.current = wentBack ? positions.get(path) ?? null : null;
    const save = () => {
      // Đang chờ trả về chỗ cũ thì chưa ghi đè bằng vị trí tạm.
      // Trang đã đổi đường dẫn (đang chờ trang mới tải) thì lần cuộn này không phải của danh sách này.
      if (target.current !== null || window.location.pathname !== path) return;
      positions.delete(path);
      positions.set(path, read());
      if (positions.size > KEEP) positions.delete(positions.keys().next().value!);
    };
    const cancel = () => { target.current = null; };
    window.addEventListener("scroll", save, { capture: true, passive: true });
    for (const type of ["wheel", "touchstart", "pointerdown", "keydown"] as const) window.addEventListener(type, cancel, { capture: true, passive: true });
    return () => {
      window.removeEventListener("scroll", save, true);
      for (const type of ["wheel", "touchstart", "pointerdown", "keydown"] as const) window.removeEventListener(type, cancel, true);
    };
  }, [path]);
  useLayoutEffect(() => {
    if (!ready || target.current === null) return;
    const top = target.current;
    let left = 20;
    let timer = 0;
    // Ảnh và các thẻ phía trên dựng thêm một lúc mới đủ cao, nên thử lại vài nhịp ngắn.
    const step = () => {
      if (target.current === null) return;
      write(top);
      left -= 1;
      if (Math.abs(read() - top) <= 2 || left <= 0) target.current = null;
      else timer = window.setTimeout(step, 50);
    };
    step();
    return () => window.clearTimeout(timer);
  }, [path, ready]);
}
