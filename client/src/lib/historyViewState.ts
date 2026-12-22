/**
 * Chỗ đang xem của một trang (bộ lọc, nhóm đang mở, chỗ cuộn), cất vào `history.state` của chính mục lịch sử:
 * bấm Quay lại thì thấy đúng chỗ cũ, còn mở trang mới từ menu vẫn bắt đầu sạch.
 */
export function readHistoryView<T>(key: string): Partial<T> {
  return ((window.history.state as Record<string, unknown> | null)?.[key] ?? {}) as Partial<T>;
}

export function writeHistoryView<T>(key: string, patch: Partial<T>) {
  const view = { ...readHistoryView<T>(key), ...patch };
  window.history.replaceState({ ...(window.history.state as object | null), [key]: view }, "");
}

/** Phần tử đang cuộn chứa `element`: trên máy tính là khung bên trong trang, trên điện thoại là cả trang. */
export function scrollContainerOf(element: HTMLElement): Element {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return document.documentElement;
}
