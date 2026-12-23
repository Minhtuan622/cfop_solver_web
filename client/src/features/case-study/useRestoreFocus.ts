import { useEffect, useRef } from "react";

/**
 * Dừng đồng hồ hay chấm xong thì nút đang cầm tiêu điểm biến mất hoặc bị khoá, tiêu điểm rơi về đầu trang.
 * Khi `step` đổi mà tiêu điểm đã mất, đưa nó về thẻ để bàn phím và trình đọc màn hình đi tiếp từ đó.
 */
export function useRestoreFocus<T extends HTMLElement>(step: string) {
  const ref = useRef<T>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    const active = document.activeElement;
    if (!active || active === document.body || (active as HTMLButtonElement).disabled) ref.current?.focus({ preventScroll: true });
  }, [step]);
  return ref;
}
