import { useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { weekCompare } from "../lib/weekCompare";

const short = (ms: number) => formatSolveTime(ms).replace(/^00:0?/, "").replace(/^0(\d:)/, "$1");

/** Tuần này so với tuần trước: số lượt, trung bình và lượt tốt nhất, kèm chênh lệch. */
export function WeekCompareTile({ entries, className }: { entries: SolveHistoryEntry[]; className?: string }) {
  const { t } = useLanguage();
  const { thisWeek, lastWeek } = useMemo(() => weekCompare(entries), [entries]);
  const rows = [
    {
      id: "count",
      label: t("history.week.count"),
      now: String(thisWeek.count),
      before: String(lastWeek.count),
      delta: lastWeek.count ? thisWeek.count - lastWeek.count : null,
      better: (delta: number) => delta > 0,
      deltaText: (delta: number) => `${delta > 0 ? "+" : "−"}${Math.abs(delta)}`,
    },
    {
      id: "mean",
      label: t("history.week.mean"),
      now: thisWeek.mean === null ? "—" : short(thisWeek.mean),
      before: lastWeek.mean === null ? "—" : short(lastWeek.mean),
      delta: thisWeek.mean !== null && lastWeek.mean !== null ? thisWeek.mean - lastWeek.mean : null,
      better: (delta: number) => delta < 0,
      deltaText: (delta: number) => `${delta > 0 ? "+" : "−"}${(Math.abs(delta) / 1000).toFixed(2)}s`,
    },
    {
      id: "best",
      label: t("history.week.best"),
      now: thisWeek.best === null ? "—" : short(thisWeek.best),
      before: lastWeek.best === null ? "—" : short(lastWeek.best),
      delta: thisWeek.best !== null && lastWeek.best !== null ? thisWeek.best - lastWeek.best : null,
      better: (delta: number) => delta < 0,
      deltaText: (delta: number) => `${delta > 0 ? "+" : "−"}${(Math.abs(delta) / 1000).toFixed(2)}s`,
    },
  ];
  return (
    <section aria-label={t("history.week.title")} className={cn("min-w-0 rounded-card bg-surface p-5 sm:p-6", className)}>
      <p className="m-0 text-xs font-semibold text-muted">{t("history.week.title")}</p>
      <dl className="m-0 mt-3 grid grid-cols-3 gap-3">
        {rows.map(row => (
          <div key={row.id} className="min-w-0">
            <dt className="text-xs text-muted">{row.label}</dt>
            <dd className="m-0 font-display text-2xl font-bold tabular-nums tracking-tight text-ink">{row.now}</dd>
            <dd className="m-0 text-xs tabular-nums text-muted">
              {t("history.week.before", { value: row.before })}
              {row.delta !== null && row.delta !== 0 ? (
                <span className={cn("ml-1 font-semibold", row.better(row.delta) ? "text-success" : "text-danger")}>{row.deltaText(row.delta)}</span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
