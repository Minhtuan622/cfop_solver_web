import { useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { solveHours } from "../lib/solveHours";
import { EmptyState } from "@/components/ui/StudioFeedback";

const short = (ms: number) => formatSolveTime(ms).replace(/^00:0?/, "").replace(/^0(\d:)/, "$1");

/** Khung giờ hay luyện và giờ giải nhanh nhất, theo giờ của máy. */
export function SolveHoursTile({ entries, className }: { entries: SolveHistoryEntry[]; className?: string }) {
  const { t } = useLanguage();
  const hours = useMemo(() => solveHours(entries), [entries]);
  const top = Math.max(1, ...hours.buckets.map(bucket => bucket.count));
  const fastestMean = hours.fastest === null ? null : hours.buckets[hours.fastest].mean;
  return (
    <section aria-label={t("history.hours.title")} className={cn("flex min-w-0 flex-col rounded-card bg-surface p-5 sm:p-6", className)}>
      <p data-tile-title className="m-0 text-xs font-semibold text-muted">{t("history.hours.title")}</p>
      {hours.busiest === null ? (
        <EmptyState compact title={t("history.hours.empty")} />
      ) : (
        <>
          <p className="m-0 mt-1 text-sm text-ink">{t("history.hours.busiest", { hour: hours.busiest })}</p>
          <div className="mt-4 flex h-28 items-end gap-0.5 sm:h-32" aria-hidden="true">
            {hours.buckets.map(bucket => (
              <span
                key={bucket.hour}
                title={t("history.hours.cell", { hour: bucket.hour, count: bucket.count })}
                className={cn("flex-1 rounded-sm", bucket.hour === hours.fastest ? "bg-primary" : bucket.count ? "bg-primary/40" : "bg-surface-3")}
                style={{ height: `${Math.max(4, (bucket.count / top) * 100)}%` }}
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs tabular-nums text-muted" aria-hidden="true">
            {[0, 6, 12, 18, 23].map(hour => <span key={hour}>{t("history.hours.tick", { hour })}</span>)}
          </div>
          <p className="m-0 mt-3 text-sm text-muted">
            {fastestMean !== null && hours.fastest !== null
              ? t("history.hours.fastest", { hour: hours.fastest, time: short(fastestMean) })
              : t("history.hours.needMore")}
          </p>
        </>
      )}
    </section>
  );
}
