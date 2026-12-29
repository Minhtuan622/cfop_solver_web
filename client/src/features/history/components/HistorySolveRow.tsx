import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { formatTime, localeOf } from "@/lib/locale";
import { useRef } from "react";
import { SolveActionsMenu } from "@/components/common/SolveActionsMenu";
import { Badge, PenaltyBadge } from "@/components/ui/Badge";
import { Checkbox } from "@/components/ui/Checkbox";
import { useLanguage } from "@/contexts/LanguageContext";
import { type SolveHistoryEntry, type SolvePenalty } from "@/lib/solveHistory";
import { formatShortSolveResult } from "@/lib/formatShortSolveTime";
import { normalizeTimerEventId, timerEventLabel } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";
import { RECORD_MARK_LABEL, type RecordMark } from "../lib/recordMarks";

/** Một dòng trong danh sách Kết quả. Bấm dòng để xem chi tiết, tick để chọn xóa hàng loạt. */
export function HistorySolveRow({
  item,
  showEvent,
  active,
  checked,
  showCheck = true,
  onOpen,
  opensDialog = false,
  onCheck,
  onPenalty,
  onEdit,
  onDelete,
  marks,
  name,
}: {
  item: SolveHistoryEntry;
  /** Tên phân biệt hàng cho trình đọc màn hình, vd "15.32, 16:42, 3×3". */
  name?: string;
  /** Lượt này từng là kỷ lục single, hoặc chốt một ao5 kỷ lục, lúc giải. */
  marks?: RecordMark[];
  /** Hiện nhãn loại Rubik khi đang xem mọi loại. */
  showEvent: boolean;
  active: boolean;
  checked: boolean;
  /** Điện thoại: ô chọn chỉ hiện khi bật chế độ chọn nhiều lượt. */
  showCheck?: boolean;
  opensDialog?: boolean;
  onOpen: (opener: HTMLButtonElement) => void;
  /** range: giữ Shift khi bấm, chọn cả dải từ ô vừa bấm trước đó. */
  onCheck: (range: boolean) => void;
  onPenalty: (item: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) => void;
  onEdit: (item: SolveHistoryEntry) => void;
  onDelete: (item: SolveHistoryEntry) => void;
}) {
  const { language, t } = useLanguage();
  const shift = useRef(false);
  const clock = formatTime(item.createdAt, localeOf(language), {
    hour: "2-digit",
    minute: "2-digit",
  });
  const scramble = item.inputKind === "scramble" && !item.multiBlind ? item.input : "";
  return (
    <li
      className={cn(
        "flex items-center gap-1 rounded-panel pl-2 pr-1 transition-colors",
        active ? "bg-primary-soft" : checked ? "bg-surface-2" : "hover:bg-surface-2"
      )}
    >
      <span className={showCheck ? undefined : "max-sm:hidden"} onClickCapture={event => { shift.current = event.shiftKey; }}>
        <Checkbox checked={checked} onChange={() => onCheck(shift.current)} ariaLabel={name ? t("history.selectSolveNamed", { name }) : t("history.selectSolve")} />
      </span>
      <button
        type="button"
        onClick={event => onOpen(event.currentTarget)}
        aria-haspopup={opensDialog ? "dialog" : undefined}
        aria-current={active ? "true" : undefined}
        className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-panel px-2 py-2.5 text-left focus-visible:ring-4 focus-visible:ring-primary/20"
      >
        <strong
          className={cn(
            "min-w-[4.5rem] shrink-0 text-base font-semibold tabular-nums",
            item.penalty === "DNF" ? "text-danger" : "text-ink"
          )}
        >
          {formatShortSolveResult(item)}
        </strong>
        <span className="shrink-0 text-xs tabular-nums text-muted">{clock}</span>
        <span className="hidden min-w-0 flex-1 truncate font-mono text-xs text-muted md:block" title={scramble || undefined}>
          <ScrambleMoves scramble={scramble} />
        </span>
        {/* Nhiều nhãn PB thì xuống dòng trong hàng, không tràn đè lên nút ⋯. */}
        <span className="flex min-w-min flex-1 flex-wrap items-center justify-end gap-1 md:flex-none">
          {showEvent ? (
            <Badge className="hidden sm:inline-flex">
              {timerEventLabel(normalizeTimerEventId(item.eventId), language)}
            </Badge>
          ) : null}
          {marks?.map(mark => (
            <Badge key={mark} tone="primary">{t(RECORD_MARK_LABEL[mark])}</Badge>
          ))}
          {item.penalty === "+2" ? <PenaltyBadge penalty="+2" /> : null}
        </span>
      </button>
      <SolveActionsMenu label={name ? t("history.solveOptionsNamed", { name }) : undefined} entry={item} onPenalty={onPenalty} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}
