import { useEffect, useRef } from "react";
import { scrollBehavior } from "@/lib/motion";

/**
 * Dừng đồng hồ hay chấm xong thì nút đang cầm tiêu điểm biến mất hoặc bị khoá, tiêu điểm rơi về đầu trang.
 * Khi `step` đổi mà tiêu điểm đã mất, đưa nó về thẻ để bàn phím và trình đọc màn hình đi tiếp từ đó.
 * `step` có dạng `case:trạng thái`: sang case khác mà đầu thẻ đã trôi khỏi màn hình thì cuộn lại đầu thẻ.
 */
export function useRestoreFocus<T extends HTMLElement>(step: string) {
  const ref = useRef<T>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current === step) return;
    const caseOf = (value: string) => value.slice(0, value.lastIndexOf(":"));
    const nextCase = caseOf(previous.current) !== caseOf(step);
    previous.current = step;
    const card = ref.current;
    if (nextCase && card && card.getBoundingClientRect().top < 0) card.scrollIntoView?.({ block: "start", behavior: scrollBehavior() });
    const active = document.activeElement;
    if (!active || active === document.body || (active as HTMLButtonElement).disabled) ref.current?.focus({ preventScroll: true });
  }, [step]);
  return ref;
}
