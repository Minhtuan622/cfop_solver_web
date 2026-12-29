import { useMemo, useState } from "react";
import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { type SolveHistoryEntry } from "@/lib/solveHistory";
import { formatShortSolveTime, formatSeconds } from "@/lib/formatShortSolveTime";
import { cn } from "@/lib/utils";
import { periodEvidenceLabels } from "@/lib/periodEvidenceLabels";
import { PERIOD_MIN_VALID_TIMES } from "@/lib/observedPeriodStats";
import { periodCompare, type ComparePeriod } from "../lib/weekCompare";


/** Tuần này so với tuần trước: số lượt, trung bình và lượt tốt nhất, kèm chênh lệch. */
export function WeekCompareTile({ entries, className }: { entries: SolveHistoryEntry[]; className?: string }) {
  const { t } = useLanguage();
  const [period, setPeriod] = useState<ComparePeriod>("week");
  const { thisWeek, lastWeek } = useMemo(() => periodCompare(entries, period), [entries, period]);
  const key = period === "week" ? "history.week" : "history.month";
  const evidence = periodEvidenceLabels(thisWeek.evidence, lastWeek.evidence, t);
  const rows = [
    {
      id: "count",
      evidenceLine: evidence?.count,
      label: t("history.week.count"),
      now: String(thisWeek.count),
      before: String(lastWeek.count),
      delta: lastWeek.count ? thisWeek.count - lastWeek.count : null,
      better: (delta: number) => delta > 0,
      deltaText: (delta: number) => `${delta > 0 ? "+" : "−"}${Math.abs(delta)}`,
    },
    {
      id: "mean",
      evidenceLine: evidence?.median,
      label: t("history.week.mean"),
      now: thisWeek.mean === null ? "—" : formatShortSolveTime(thisWeek.mean),
      before: lastWeek.mean === null ? "—" : formatShortSolveTime(lastWeek.mean),
      delta: thisWeek.mean !== null && lastWeek.mean !== null ? thisWeek.mean - lastWeek.mean : null,
      better: (delta: number) => delta < 0,
      deltaText: (delta: number) => t(delta < 0 ? "history.delta.faster" : "history.delta.slower", { value: formatSeconds(Math.abs(delta)) }),
    },
    {
      id: "best",
      evidenceLine: evidence?.iqr,
      label: t("history.week.best"),
      now: thisWeek.best === null ? "—" : formatShortSolveTime(thisWeek.best),
      before: lastWeek.best === null ? "—" : formatShortSolveTime(lastWeek.best),
      delta: thisWeek.best !== null && lastWeek.best !== null ? thisWeek.best - lastWeek.best : null,
      better: (delta: number) => delta < 0,
      deltaText: (delta: number) => t(delta < 0 ? "history.delta.faster" : "history.delta.slower", { value: formatSeconds(Math.abs(delta)) }),
    },
  ];
  return (
    <section aria-label={t(`${key}.title`)} className={cn("min-w-0 rounded-card bg-surface p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p data-tile-title className="m-0 text-xs font-semibold text-muted">{t(`${key}.title`)}</p>
        <Select aria-label={t("history.compare.period")} className="w-28" value={period} onChange={event => setPeriod(event.target.value as ComparePeriod)}>
          <option value="week">{t("history.compare.week")}</option>
          <option value="month">{t("history.compare.month")}</option>
        </Select>
      </div>
      <dl className="m-0 mt-3 grid grid-cols-3 gap-3">
        {rows.map(row => (
          <div key={row.id} className="min-w-0">
            <dt className="text-xs text-muted">{row.label}</dt>
            <dd className="m-0 font-display text-2xl font-bold tabular-nums tracking-tight text-ink">{row.now}</dd>
            <dd className="m-0 text-xs tabular-nums text-muted">
              {t(`${key}.before`, { value: row.before })}
              {row.delta !== null && row.delta !== 0 ? (
                <span className={cn("ml-1 font-semibold", row.better(row.delta) ? "text-success" : "text-danger")}>{row.deltaText(row.delta)}</span>
              ) : null}
            </dd>
            {row.evidenceLine ? <dd className="m-0 mt-1 break-words text-xs text-muted">{row.evidenceLine}</dd> : null}
          </div>
        ))}
      </dl>
      {evidence ? <p className="m-0 mt-3 text-xs text-muted">{t("history.period.evidenceNote", { min: PERIOD_MIN_VALID_TIMES })}</p> : null}
    </section>
  );
}
