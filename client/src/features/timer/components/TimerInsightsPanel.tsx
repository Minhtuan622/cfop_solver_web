import { formatSeconds } from "@/lib/formatShortSolveTime";
import { formatDate, formatNumber, localeOf } from "@/lib/locale";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Select } from "@/components/ui/Select";
import { StatTile } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { WeakCasesCard } from "./WeakCasesCard";
import {
  consistencyComparison,
  CONSISTENCY_MIN_SAMPLE,
  CONSISTENCY_WINDOW,
  dailyHeatmap,
  monthComparison,
  subXStreak,
  suggestSubXThresholds,
  timeDistribution,
  weekComparison,
  type ConsistencyWindow,
  type HeatmapDay,
  type PeriodComparison,
} from "../lib/timerInsights";
import { EmptyState } from "@/components/ui/StudioFeedback";

const HEATMAP_DAYS = 84;

const LEVEL_CLASS: Record<HeatmapDay["level"], string> = {
  0: "bg-surface-2",
  1: "bg-primary/25",
  2: "bg-primary/50",
  3: "bg-primary/75",
  4: "bg-primary",
};

function seconds(ms: number) {
  return `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1)}s`;
}

function signedSeconds(ms: number) {
  const value = formatSeconds(ms);
  return ms > 0 ? `+${value}s` : `${value}s`;
}

function PeriodRow({
  label,
  comparison,
}: {
  label: string;
  comparison: PeriodComparison;
}) {
  const { t } = useLanguage();
  const time = (ms: number | null) => (ms === null ? "—" : formatSolveTime(ms));
  const delta = comparison.meanDeltaMs;
  return (
    <tr>
      <th scope="row" className="py-2 pr-4 text-left font-semibold">
        {label}
      </th>
      <td className="py-2 pr-4">
        {comparison.current.count} / {comparison.previous.count}
      </td>
      <td className="py-2 pr-4">
        {time(comparison.current.meanMs)} / {time(comparison.previous.meanMs)}
      </td>
      <td className="py-2 pr-4">
        {time(comparison.current.bestMs)} / {time(comparison.previous.bestMs)}
      </td>
      <td
        className={
          delta === null
            ? "py-2 text-muted"
            : delta <= 0
              ? "py-2 font-semibold text-success"
              : "py-2 font-semibold text-danger"
        }
      >
        {delta === null
          ? t("timer.insights.noCompare")
          : `${signedSeconds(delta)} ${delta <= 0 ? t("timer.insights.faster") : t("timer.insights.slower")}`}
      </td>
    </tr>
  );
}

function ConsistencyStats({ summary, label }: { summary: ConsistencyWindow; label: string }) {
  const { language, t } = useLanguage();
  const locale = localeOf(language);
  const time = (ms: number) => {
    // Keep sub-centisecond nonzero spread distinct from an actual zero spread.
    if (ms > 0 && ms < 10) return `<${formatNumber(0.01, locale)}s`;
    return `${formatNumber(ms / 1000, locale, { maximumFractionDigits: 2 })}s`;
  };
  return (
    <div className="min-w-0 rounded-panel bg-surface-2 p-3">
      <h4 className="m-0 text-sm font-semibold text-ink">{label}</h4>
      <p className="m-0 mt-1 text-xs text-muted">
        {t("timer.insights.consistencySample", { valid: summary.validCount, total: summary.attemptCount })}
      </p>
      <dl className="m-0 mt-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <dt className="text-xs text-muted">{t("timer.insights.consistencyMedian")}</dt>
          <dd className="m-0 break-all text-sm font-semibold tabular-nums text-ink">{summary.medianMs === null ? "—" : time(summary.medianMs)}</dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <dt className="text-xs text-muted">{t("timer.insights.consistencyIqr")}</dt>
          <dd className="m-0 break-all text-sm font-semibold tabular-nums text-ink">{summary.iqrMs === null ? "—" : time(summary.iqrMs)}</dd>
        </div>
        {summary.q1Ms !== null && summary.q3Ms !== null ? (
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <dt className="text-xs text-muted">Q1 – Q3</dt>
            <dd className="m-0 break-words text-sm font-semibold tabular-nums text-ink">{time(summary.q1Ms)} – {time(summary.q3Ms)}</dd>
          </div>
        ) : null}
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <dt className="text-xs text-muted">{t("timer.insights.consistencyDnf")}</dt>
          <dd className="m-0 text-sm font-semibold tabular-nums text-ink">
            {summary.dnfRate === null
              ? t("timer.insights.consistencyDnfCount", { count: summary.dnfCount, total: summary.attemptCount })
              : t("timer.insights.consistencyDnfRate", { count: summary.dnfCount, total: summary.attemptCount, percent: Math.round(summary.dnfRate * 100) })}
          </dd>
        </div>
      </dl>
      {summary.validCount < CONSISTENCY_MIN_SAMPLE ? (
        <p className="m-0 mt-3 text-xs text-muted">{t("timer.insights.consistencyNeedValid", { count: CONSISTENCY_MIN_SAMPLE })}</p>
      ) : null}
      {summary.dnfRate === null ? (
        <p className="m-0 mt-2 text-xs text-muted">{t("timer.insights.consistencyNeedAttempts", { count: CONSISTENCY_MIN_SAMPLE })}</p>
      ) : null}
    </div>
  );
}

export function TimerInsightsPanel({
  entries,
}: {
  entries: SolveHistoryEntry[];
}) {
  const { language, t } = useLanguage();
  // FMC is measured in moves, MBLD in points. Do not label either as time consistency.
  const timed = !entries.some(entry => entry.eventId === "333fm" || entry.eventId === "333mbf" || entry.fmc || entry.multiBlind);
  const consistency = useMemo(() => timed ? consistencyComparison(entries) : null, [entries, timed]);
  const bins = useMemo(() => timeDistribution(entries), [entries]);
  const heatmap = useMemo(
    () => dailyHeatmap(entries, HEATMAP_DAYS),
    [entries]
  );
  const thresholds = useMemo(() => suggestSubXThresholds(entries), [entries]);
  const [picked, setPicked] = useState<string>("");
  const threshold = thresholds.includes(Number(picked))
    ? Number(picked)
    : (thresholds[0] ?? 0);
  const streak = useMemo(
    () => (threshold ? subXStreak(entries, threshold) : null),
    [entries, threshold]
  );
  const week = useMemo(() => weekComparison(entries), [entries]);
  const month = useMemo(() => monthComparison(entries), [entries]);
  const locale = localeOf(language);
  const leadingBlanks = heatmap.length
    ? (new Date(heatmap[0].date).getDay() + 6) % 7
    : 0;
  const active = heatmap.filter(day => day.count > 0).reverse();
  const activeDays = active.length;

  if (!entries.length)
    return (
      <EmptyState compact title={t("timer.insights.empty")} />
    );

  return (
    <div className="flex flex-col gap-6">
      {consistency ? (
        <section aria-label={t("timer.insights.consistency")} className="min-w-0 rounded-card bg-surface p-5 sm:p-6">
          <h3 className="m-0 text-sm font-semibold tracking-tight">{t("timer.insights.consistency")}</h3>
          <p className="m-0 mt-1 text-sm text-muted">{t("timer.insights.consistencyHint", { count: CONSISTENCY_WINDOW })}</p>
          <div className="mt-3 flex flex-col gap-2">
            <ConsistencyStats summary={consistency.current} label={t("timer.insights.consistencyRecent", { count: consistency.current.attemptCount })} />
            {consistency.previous ? (
              <ConsistencyStats summary={consistency.previous} label={t("timer.insights.consistencyPrevious", { count: CONSISTENCY_WINDOW })} />
            ) : <p className="m-0 text-xs text-muted">{t("timer.insights.consistencyNoBaseline", { count: CONSISTENCY_WINDOW * 2 })}</p>}
          </div>
          <p className="m-0 mt-3 text-xs leading-relaxed text-muted">{t("timer.insights.consistencyRule")}</p>
        </section>
      ) : null}
      <WeakCasesCard entries={entries} />
      <section className="rounded-card bg-surface p-5 sm:p-6">
        <h3 className="text-sm font-semibold tracking-tight">
          {t("timer.insights.distribution")}
        </h3>
        <p className="mt-1 mb-0 text-sm text-muted">
          {t("timer.insights.distributionHint")}
        </p>
        <div className="h-56 mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bins}>
              <XAxis
                dataKey="fromMs"
                tickFormatter={value => seconds(Number(value))}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                width={32}
              />
              <Tooltip
                labelFormatter={value => {
                  const bin = bins.find(item => item.fromMs === Number(value));
                  return bin
                    ? `${formatSolveTime(bin.fromMs)} – ${formatSolveTime(bin.toMs)}`
                    : "";
                }}
                formatter={value => [
                  t("timer.solveCount", { count: Number(value) }),
                  "",
                ]}
              />
              <Bar
                dataKey="count"
                fill="var(--chart-1)"
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section aria-label={t("timer.insights.heatmap")} className="min-w-0 rounded-card bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold tracking-tight">
            {t("timer.insights.heatmap")}
          </h3>
          <span className="text-sm text-muted">
            {t("timer.insights.activeDays", {
              count: activeDays,
              total: HEATMAP_DAYS,
            })}
          </span>
        </div>
        <div
          role="img"
          aria-label={t("timer.insights.heatmapLabel", {
            count: activeDays,
            total: HEATMAP_DAYS,
          })}
          className="mt-4 grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1"
          style={{ gridAutoColumns: "0.875rem" }}
        >
          {Array.from({ length: leadingBlanks }, (_, index) => (
            <span key={`blank-${index}`} aria-hidden="true" />
          ))}
          {heatmap.map(day => (
            <span
              key={day.key}
              title={t("timer.insights.heatmapCell", {
                date: formatDate(day.date, locale),
                count: day.count,
              })}
              className={`size-3.5 rounded-sm ${LEVEL_CLASS[day.level]}`}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center gap-1 text-xs text-muted">
          {t("timer.insights.less")}
          {([0, 1, 2, 3, 4] as const).map(level => (
            <span
              key={level}
              aria-hidden="true"
              className={`size-3.5 rounded-sm ${LEVEL_CLASS[level]}`}
            />
          ))}
          {t("timer.insights.more")}
        </div>
        <details className="mt-3 min-w-0 rounded-panel bg-surface-2">
          <summary className="min-h-11 cursor-pointer rounded-panel px-3 py-3 text-sm font-semibold text-ink">
            {t("timer.insights.heatmapDetails", { count: activeDays })}
          </summary>
          <div className="px-3 pb-3">
            <p className="m-0 text-xs text-muted">{t("timer.insights.heatmapDetailsHint", { total: HEATMAP_DAYS })}</p>
            {activeDays ? (
              <ul className="m-0 mt-2 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
                {active.map(day => (
                  <li key={day.key} className="min-w-0 break-words text-sm tabular-nums text-ink">
                    {t("timer.insights.heatmapCell", { date: formatDate(day.date, locale), count: day.count })}
                  </li>
                ))}
              </ul>
            ) : <p className="m-0 mt-2 text-sm text-muted">{t("timer.insights.heatmapDetailsEmpty")}</p>}
          </div>
        </details>
      </section>

      <section className="rounded-card bg-surface p-5 sm:p-6">
        <h3 className="text-sm font-semibold tracking-tight">
          {t("timer.insights.subX")}
        </h3>
        {streak && thresholds.length ? (
          <>
            <Select className="mt-3 sm:w-40" aria-label={t("timer.insights.subXThreshold")} value={String(threshold)} onChange={event => setPicked(event.target.value)}>
              {thresholds.map(value => (
                <option key={value} value={String(value)}>{`Sub-${seconds(value)}`}</option>
              ))}
            </Select>
            <div className="grid grid-cols-12 gap-2 mt-4">
              <div className="col-span-6">
                <StatTile
                  label={t("timer.insights.streakCurrent")}
                  value={String(streak.current)}
                />
              </div>
              <div className="col-span-6">
                <StatTile
                  label={t("timer.insights.streakBest")}
                  value={String(streak.best)}
                />
              </div>
            </div>
          </>
        ) : (
          <EmptyState compact title={t("timer.insights.subXEmpty")} />
        )}
      </section>

      <section className="rounded-card bg-surface p-5 sm:p-6">
        <h3 className="text-sm font-semibold tracking-tight">
          {t("timer.insights.compare")}
        </h3>
        <p className="mt-1 mb-0 text-sm text-muted">
          {t("timer.insights.compareHint")}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th scope="col" className="pb-2 pr-4 text-left font-semibold" />
                <th scope="col" className="pb-2 pr-4 text-left font-semibold">
                  {t("timer.insights.colCount")}
                </th>
                <th scope="col" className="pb-2 pr-4 text-left font-semibold">
                  {t("timer.insights.colMean")}
                </th>
                <th scope="col" className="pb-2 pr-4 text-left font-semibold">
                  {t("timer.insights.colBest")}
                </th>
                <th scope="col" className="pb-2 text-left font-semibold">
                  {t("timer.insights.colTrend")}
                </th>
              </tr>
            </thead>
            <tbody>
              <PeriodRow label={t("timer.insights.week")} comparison={week} />
              <PeriodRow label={t("timer.insights.month")} comparison={month} />
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
