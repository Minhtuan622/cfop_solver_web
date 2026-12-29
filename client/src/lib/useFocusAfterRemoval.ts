import { useLayoutEffect, useRef } from "react";

/**
 * Xử lý xong một mục thì mục đó biến khỏi danh sách và trình duyệt bỏ focus về đầu trang. Hook này đưa focus tới mục
 * kế tiếp, hết mục thì tới khung danh sách (đang báo trống). Danh sách tự đổi do người khác xử lý thì không đụng tới.
 * Mỗi mục mang `data-focus-id` và `tabIndex={-1}`; khung danh sách gắn `props`.
 */
export function useFocusAfterRemoval(ids: readonly number[]) {
  const frame = useRef<HTMLDivElement>(null);
  const previous = useRef<readonly number[]>(ids);
  const touched = useRef<number | null>(null);
  const key = ids.join(",");

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = ids;
    const id = touched.current;
    if (id === null || !before.includes(id) || ids.includes(id)) return;
    touched.current = null;
    const active = document.activeElement;
    if (active && active !== document.body && !frame.current?.contains(active)) return;
    const next = before.slice(before.indexOf(id) + 1).find(item => ids.includes(item)) ?? ids.at(-1);
    const target = next === undefined ? frame.current : frame.current?.querySelector<HTMLElement>(`[data-focus-id="${next}"]`);
    target?.focus();
  }, [key]);

  const remember = (event: { target: EventTarget }) => {
    const item = (event.target as Element).closest?.("[data-focus-id]");
    if (item) touched.current = Number(item.getAttribute("data-focus-id"));
  };
  return { ref: frame, tabIndex: -1, onFocusCapture: remember, onClickCapture: remember } as const;
}
