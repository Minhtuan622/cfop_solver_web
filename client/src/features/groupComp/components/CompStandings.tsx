import { attemptCount, formatAttempt, formatCentis, rankStandings, type CompAttempts, type CompEvent } from "@shared/groupComp";
import { Trophy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

export type StandingPerson = { id: number; name: string; attempts: CompAttempts };

/** Bảng xếp hạng một nội dung. Người ghi (có onPick) chạm vào một dòng để nhập giờ. */
export function CompStandings({ event, people, onPick }: {
  event: CompEvent;
  people: readonly StandingPerson[];
  onPick?: (competitorId: number) => void;
}) {
  const { t } = useLanguage();
  const count = attemptCount(event.format);
  const rows = rankStandings(event.format, people);
  return (
    <ol className="m-0 flex list-none flex-col gap-2 p-0">
      {rows.map(row => {
        const { average, best, entered } = row.summary;
        const bestText = best !== null ? formatCentis(best) : entered ? "DNF" : "–";
        const averageText = average === undefined ? "–" : average === null ? "DNF" : formatCentis(average);
        const main = event.format === "bo3" ? bestText : averageText;
        // Điện thoại: tên và kết quả ở hàng trên, các lượt trải hết hàng dưới. Màn rộng: tất cả trên một hàng.
        const content = (
          <>
            <span className="w-7 shrink-0 text-center text-sm font-semibold tabular-nums text-muted max-lg:row-span-2">
              {row.rank === 1 ? <Trophy className="inline text-base text-primary" aria-label="1" /> : row.rank ?? "–"}
            </span>
            <span data-standing-name className="min-w-0 break-words text-sm font-semibold text-ink lg:flex-1">{row.name}</span>
            <span className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(3.25rem,1fr))] gap-1 text-xs tabular-nums text-muted max-lg:col-span-2 max-lg:col-start-2 max-lg:row-start-2 lg:flex lg:gap-2">
              {Array.from({ length: count }, (_, index) => {
                const attempt = row.attempts[index];
                return (
                  <span key={index} data-standing-attempt className="flex flex-wrap items-baseline gap-x-1 lg:block lg:w-16 lg:text-right">
                    {/* Các lượt có thể ngắt hàng nên ghi số thứ tự; hẹp quá thì số nằm trên, giờ nằm dưới. */}
                    <span aria-hidden="true" className="text-[10px] text-muted lg:hidden">{index + 1}</span>
                    <span className="sr-only">{t("groupComp.attemptNumber", { n: index + 1 })}</span>
                    <span className="whitespace-nowrap text-ink lg:text-muted">{attempt ? formatAttempt(attempt) : "–"}</span>
                  </span>
                );
              })}
            </span>
            <span className="flex shrink-0 flex-col items-end text-right tabular-nums lg:whitespace-nowrap max-lg:col-start-3 max-lg:row-start-1 lg:w-28">
              <b className="whitespace-nowrap text-base text-ink">{main}</b>
              {event.format !== "bo3" && entered ? <span className="text-xs text-muted">{`${t("groupComp.best")} ${bestText}`}</span> : null}
            </span>
          </>
        );
        const rowClass = cn("grid w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-panel px-3 py-2.5 text-left lg:flex", row.rank === 1 ? "bg-primary-soft" : "bg-surface");
        return (
          <li key={row.id} data-standing-row={row.id}>
            {onPick ? (
              <button type="button" className={cn(rowClass, "transition hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-primary/20")} onClick={() => onPick(row.id)}>
                {content}
              </button>
            ) : (
              <div className={rowClass}>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
