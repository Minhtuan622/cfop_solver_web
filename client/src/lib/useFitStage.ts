import { useEffect, useState, type RefObject } from "react";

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
        const limit = tabTop - 12;
        const bottom = element.getBoundingClientRect().bottom + window.scrollY;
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
