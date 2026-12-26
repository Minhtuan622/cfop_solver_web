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
        const content = (
          <>
            <span className="w-7 shrink-0 text-center text-sm font-semibold tabular-nums text-muted">
              {row.rank === 1 ? <Trophy className="inline text-base text-primary" aria-label="1" /> : row.rank ?? "–"}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
              <span className="min-w-0 truncate text-sm font-semibold text-ink sm:flex-1">{row.name}</span>
              <span className="flex flex-wrap gap-x-3 text-xs tabular-nums text-muted sm:justify-end">
                {Array.from({ length: count }, (_, index) => {
                  const attempt = row.attempts[index];
                  return <span key={index} className="sm:w-16 sm:text-right">{attempt ? formatAttempt(attempt) : "–"}</span>;
                })}
              </span>
            </span>
            <span className="flex w-20 shrink-0 flex-col items-end tabular-nums">
              <b className="text-base text-ink">{main}</b>
              {event.format !== "bo3" && entered ? <span className="text-xs text-muted">{`${t("groupComp.best")} ${bestText}`}</span> : null}
            </span>
          </>
        );
        const rowClass = cn("flex w-full items-center gap-3 rounded-panel px-3 py-2.5 text-left", row.rank === 1 ? "bg-primary-soft" : "bg-surface");
        return (
          <li key={row.id}>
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
