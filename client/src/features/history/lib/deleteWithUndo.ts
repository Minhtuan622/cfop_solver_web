import { toast } from "sonner";
import type { Translate } from "@/lib/i18n";
import { toastWithUndo } from "@/lib/toastWithUndo";
import { deleteSolveHistory, restoreSolveHistory, SolveHistoryStorageError, type SolveHistoryEntry } from "@/lib/solveHistory";

/**
 * Xoá một lượt ngay, không hỏi: thông báo có nút Hoàn tác, để lâu hơn thường lệ cho kịp bấm.
 * Dùng chung cho trang Kết quả và Bấm giờ. Xoá nhiều lượt hay cả phiên thì vẫn hỏi.
 */
export function deleteWithUndo(entry: SolveHistoryEntry, setEntries: (entries: SolveHistoryEntry[]) => void, t: Translate) {
  const save = (operation: () => SolveHistoryEntry[]) => {
    try {
      setEntries(operation());
      return true;
    } catch (error) {
      if (!(error instanceof SolveHistoryStorageError)) throw error;
      toast.error(t("timer.historySaveFailed"));
      return false;
    }
  };
  if (!save(() => deleteSolveHistory(entry.id))) return false;
  toastWithUndo(t, t("history.deletedToast", { count: 1 }), () => save(() => restoreSolveHistory([entry])));
  return true;
}
