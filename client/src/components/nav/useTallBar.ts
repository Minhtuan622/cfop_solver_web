import { useEffect, useState, type RefObject } from "react";

/** Thanh ngang được chiếm nhiều nhất từng này phần chiều cao màn khi dính cố định. */
const MAX_SHARE = 1 / 3;

/**
 * Chữ phóng to làm các mục của thanh ngang xuống nhiều hàng, có khi che gần hết màn thấp.
 * Cao quá thì thanh thôi dính (hoặc tự cuộn khi nằm dưới). Đo phần ruột nên kết quả không đổi khi đổi cách dính.
 */
export function useTallBar(bar: RefObject<HTMLElement | null>): boolean {
  const [tall, setTall] = useState(false);
  useEffect(() => {
    const inner = bar.current?.firstElementChild as HTMLElement | null | undefined;
    if (!inner || typeof ResizeObserver === "undefined") return;
    const measure = () => setTall(inner.offsetHeight > window.innerHeight * MAX_SHARE);
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [bar]);
  return tall;
}
