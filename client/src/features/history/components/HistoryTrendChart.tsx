import { useLanguage } from "@/contexts/LanguageContext";
import { TrendPlot } from "./lazyPlots";
import { cn } from "@/lib/utils";
import type { HistoryTrendPoint } from "../lib/historyView";

export function HistoryTrendChart({
  chart,
  className,
  chartClassName,
  scope,
}: {
  /** Loại khối mà các số này tính cho, để đọc số không bị nhầm phạm vi. */
  scope?: string;
  chart: HistoryTrendPoint[];
  className?: string;
  chartClassName?: string;
}) {
  const { t } = useLanguage();
  const singles = chart.map(point => point.seconds).filter((value): value is number => value !== null);
  const latestAo5 = chart.at(-1)?.ao5 ?? null;
  const summary = singles.length
    ? [
        scope,
        t("history.trend.summary", { count: chart.length, min: Math.min(...singles).toFixed(2), max: Math.max(...singles).toFixed(2) }),
        latestAo5 === null ? "" : t("history.trend.latestAo5", { value: latestAo5.toFixed(2) }),
      ].filter(Boolean).join(" · ")
    : "";
  return (
    <section className={cn("flex flex-col rounded-card bg-surface p-4 sm:p-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight mb-0">
          {t("history.trendTitle")}
        </h2>
        <div className="flex items-center gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="flex w-4 justify-between" aria-hidden="true">
              <span className="h-0.5 w-1.5 rounded-full bg-primary/60" />
              <span className="h-0.5 w-1.5 rounded-full bg-primary/60" />
            </span>
            {t("history.timeLabel")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-primary" aria-hidden="true" />
            ao5
          </span>
        </div>
      </div>
      {summary ? <p className="m-0 mt-2 text-xs text-muted">{summary}</p> : null}
      <div className={cn("mt-3 h-44 sm:mt-4 sm:h-56", chartClassName)}>
        <TrendPlot chart={chart} />
      </div>
      {singles.length ? (
        <details className="mt-2 text-xs">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-muted focus-visible:ring-4 focus-visible:ring-primary/20">
            {t("history.trend.table")}
          </summary>
          <div className="max-h-48 overflow-y-auto" tabIndex={0} role="region" aria-label={t("history.trend.table")}>
            <table className="w-full text-left tabular-nums">
              <thead>
                <tr className="text-muted">
                  <th scope="col" className="py-1 font-semibold">{t("history.trend.index")}</th>
                  <th scope="col" className="py-1 font-semibold">{t("history.timeLabel")}</th>
                  <th scope="col" className="py-1 font-semibold">ao5</th>
                </tr>
              </thead>
              <tbody className="text-ink">
                {chart.map(point => (
                  <tr key={point.solve}>
                    <th scope="row" className="py-0.5 font-normal">{point.solve}</th>
                    <td>{point.seconds === null ? "DNF" : `${point.seconds.toFixed(2)}s`}</td>
                    <td>{point.ao5 === null ? "—" : `${point.ao5.toFixed(2)}s`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </section>
  );
}
