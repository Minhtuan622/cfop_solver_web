import type { HistoryFilter } from "./historyView";

/**
 * Bộ lọc và độ mở của danh sách, cất vào `history.state` của chính mục lịch sử trình duyệt:
 * bấm Quay lại thì thấy đúng chỗ đang xem, còn mở trang mới từ menu vẫn bắt đầu sạch.
 */
export type HistoryViewState = {
  filter: HistoryFilter;
  dayFilter: string | null;
  visibleCount: number;
  listOpen: boolean;
  /** Máy tính: cột danh sách tự cuộn nên trình duyệt không nhớ hộ chỗ cuộn của nó. */
  paneScroll: number;
};

const KEY = "cfopHistoryView";

export function readViewState(): Partial<HistoryViewState> {
  return (window.history.state as Record<string, unknown> | null)?.[KEY] as Partial<HistoryViewState> | undefined ?? {};
}

export function writeViewState(view: Partial<HistoryViewState>) {
  window.history.replaceState({ ...(window.history.state as object | null), [KEY]: { ...readViewState(), ...view } }, "");
}
