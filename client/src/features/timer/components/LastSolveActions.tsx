import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry, SolvePenalty } from "@/lib/solveHistory";

/** Sửa nhanh lượt vừa giải ngay dưới đồng hồ, không phải mở danh sách (điện thoại không có Alt+1/2/3). */
export function LastSolveActions({
  entry,
  onPenalty,
  onNote,
  onDelete,
}: {
  entry: SolveHistoryEntry;
  onPenalty: (entry: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) => void;
  onNote: (entry: SolveHistoryEntry) => void;
  onDelete: (entry: SolveHistoryEntry) => void;
}) {
  const { t } = useLanguage();
  return (
    <div data-focus-hide role="group" aria-label={t("timer.last.title")} className="mt-3 flex flex-wrap justify-center gap-2">
      {(["+2", "DNF"] as const).map(penalty => (
        <Button key={penalty} type="button" size="sm" variant={entry.penalty === penalty ? "selected" : "soft"} aria-pressed={entry.penalty === penalty} onClick={() => onPenalty(entry, penalty)}>
          {penalty}
        </Button>
      ))}
      <Button type="button" size="sm" variant="soft" onClick={() => onNote(entry)}>
        {t("timer.last.note")}
      </Button>
      <Button type="button" size="sm" variant="soft" onClick={() => onDelete(entry)}>
        {t("timer.recent.delete")}
      </Button>
    </div>
  );
}
