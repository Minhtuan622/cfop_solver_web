import type { Translate } from "@/lib/i18n";
import { toastWithUndo } from "@/lib/toastWithUndo";
import { deleteSolveHistory, restoreSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";

/**
 * Xoá một lượt ngay, không hỏi: thông báo có nút Hoàn tác, để lâu hơn thường lệ cho kịp bấm.
 * Dùng chung cho trang Kết quả và Bấm giờ. Xoá nhiều lượt hay cả phiên thì vẫn hỏi.
 */
export function deleteWithUndo(entry: SolveHistoryEntry, setEntries: (entries: SolveHistoryEntry[]) => void, t: Translate) {
  setEntries(deleteSolveHistory(entry.id));
  toastWithUndo(t, t("history.deletedToast", { count: 1 }), () => setEntries(restoreSolveHistory([entry])));
}
