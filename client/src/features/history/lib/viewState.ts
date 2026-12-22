import { readHistoryView, writeHistoryView } from "@/lib/historyViewState";
import type { HistoryFilter } from "./historyView";

/** Bộ lọc và độ mở của danh sách ở trang Kết quả, giữ lại khi bấm Quay lại. */
export type HistoryViewState = {
  filter: HistoryFilter;
  dayFilter: string | null;
  visibleCount: number;
  listOpen: boolean;
  /** Máy tính: cột danh sách tự cuộn nên trình duyệt không nhớ hộ chỗ cuộn của nó. */
  paneScroll: number;
};

const KEY = "cfopHistoryView";

export const readViewState = () => readHistoryView<HistoryViewState>(KEY);
export const writeViewState = (view: Partial<HistoryViewState>) => writeHistoryView<HistoryViewState>(KEY, view);
