import { useEffect, useState, type RefObject } from "react";
import { scrollContainerOf } from "./historyViewState";

/**
 * Chỉnh chiều cao khung 3D để khối nội dung kết thúc ngay trên thanh tab dưới đáy,
 * nhờ vậy màn trên điện thoại nằm gọn, không phải cuộn. Ngoài điện thoại thì giữ `base`.
 */
export function useFitStage(
  contentRef: RefObject<HTMLElement | null>,
  { enabled, base, min, max }: { enabled: boolean; base: number; min: number; max: number }
) {
  const [stage, setStage] = useState(base);

  useEffect(() => {
    if (!enabled) {
      setStage(base);
      return;
    }
    const element = contentRef.current;
    if (!element || typeof window === "undefined") return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const tabBar = document.querySelector<HTMLElement>("[data-bottom-tabbar]");
        const tabTop = tabBar && tabBar.offsetParent !== null ? tabBar.getBoundingClientRect().top : window.innerHeight;
        // Phần đệm dưới đáy của các khung cha cũng làm trang cuộn, nên chừa luôn khoảng đó.
        let trailing = 0;
        for (let node = element.parentElement; node && node !== document.documentElement; node = node.parentElement) {
          const style = getComputedStyle(node);
          trailing += parseFloat(style.paddingBottom) || 0;
          trailing += parseFloat(style.marginBottom) || 0;
        }
        trailing += parseFloat(getComputedStyle(element).marginBottom) || 0;
        const limit = Math.min(tabTop - 12, window.innerHeight - trailing - 1);
        // Máy tính cuộn trong khung riêng, không phải cả trang.
        const pane = scrollContainerOf(element);
        const bottom = element.getBoundingClientRect().bottom + window.scrollY + (pane === document.documentElement ? 0 : pane.scrollTop);
        const delta = limit - bottom;
        setStage(previous => {
          const next = Math.round(Math.min(max, Math.max(min, previous + delta)));
          return Math.abs(next - previous) < 2 ? previous : next;
        });
      });
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [enabled, base, min, max, contentRef]);

  return enabled ? stage : base;
}
