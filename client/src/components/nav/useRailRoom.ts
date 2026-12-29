import { useEffect, useState, type RefObject } from "react";

/** Chừa thêm cho viền focus quanh một mục. */
const FOCUS_RING_PX = 8;

/**
 * Cột điều hướng dọc: phần cố định (Trang chủ, tìm kiếm, chuông, tài khoản) còn chừa đủ một mục cho danh sách
 * ở giữa không. Không đủ (màn thấp, chữ phóng to) thì cả cột cuộn chung, không để danh sách co về 0 mà vẫn nhận Tab.
 * Đo theo chiều cao cột và các phần cố định nên kết quả không đổi khi đổi cách cuộn.
 */
export function useRailRoom(rail: RefObject<HTMLElement | null>): boolean {
  const [cramped, setCramped] = useState(false);
  useEffect(() => {
    const nav = rail.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const list = nav.querySelector<HTMLElement>("[data-nav-items]");
      const item = list?.firstElementChild as HTMLElement | null | undefined;
      if (!list || !item) return;
      const style = getComputedStyle(nav);
      const fixed = (Array.from(nav.children) as HTMLElement[]).filter(child => child !== list);
      const used =
        fixed.reduce((sum, child) => sum + child.offsetHeight, 0) +
        (parseFloat(style.rowGap) || 0) * (nav.children.length - 1) +
        (parseFloat(style.paddingTop) || 0) +
        (parseFloat(style.paddingBottom) || 0);
      setCramped(nav.clientHeight - used < item.offsetHeight + FOCUS_RING_PX);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    for (const child of Array.from(nav.children)) observer.observe(child);
    measure();
    return () => observer.disconnect();
  });
  return cramped;
}
