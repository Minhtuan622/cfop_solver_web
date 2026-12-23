import { toast } from "sonner";
import type { Translate } from "@/lib/i18n";

/** Việc đã làm ngay mà không hỏi: thông báo có nút Hoàn tác, để lâu hơn thường lệ cho kịp bấm. */
export function toastWithUndo(t: Translate, message: string, undo: () => void) {
  toast(message, { duration: 8000, action: { label: t("history.undo"), onClick: undo } });
}
