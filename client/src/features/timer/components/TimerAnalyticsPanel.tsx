import { formatSeconds } from "@/lib/formatShortSolveTime";
import { formatDate, localeOf } from "@/lib/locale";
import { useMemo } from "react";
import { ChevronDown } from "@/components/ui/Icon";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type TimerEventId } from "@/lib/timerEvents";
import { progressSeries, solutionEfficiency, TIMER_AVERAGE_SIZES } from "../lib/timerAnalysis";
import { bestRollingAverage } from "@/lib/timerRecords";
import { wcaTimerComparison } from "@/features/wca/lib/wcaTimerComparison";
import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { useLanguage } from "@/contexts/LanguageContext";
import { StatTile } from "@/components/ui/StudioUI";

import { ChartLegend } from "./ChartLegend";
import { EventProgressCard } from "./EventProgressCard";
import { EventWcaComparisonCard } from "./EventWcaComparisonCard";
import { TimerInsightsPanel } from "./TimerInsightsPanel";
import { PracticeCaseTrendCard } from "./PracticeCaseTrendCard";

import type { TimerAverages } from "../lib/useTimerMetrics";
import { EmptyState } from "@/components/ui/StudioFeedback";

export function TimerAnalyticsPanel({
  isMultiBlind,
  eventId,
  eventLabel,
  eventEntries,
  progress,
  eventWcaRows,
  hasWcaId,
  wcaLoading,
  wcaUnavailable,
  hasWcaRecord,
  pb,
  averages,
  totalCount,
  formatMetric,
  latestSolution,
  latestEfficiency,
  hasVideoSolution,
  defaultOpen = false,
  bare = false,
}: {
  /** Trong bảng Phân tích: tiêu đề đã có ở bảng, không lặp lại. */
  bare?: boolean;
  isMultiBlind: boolean;
  eventId: TimerEventId;
  eventLabel: string;
  eventEntries: SolveHistoryEntry[];
  progress: ReturnType<typeof progressSeries>;
  eventWcaRows: ReturnType<typeof wcaTimerComparison>;
  hasWcaId: boolean;
  wcaLoading: boolean;
  wcaUnavailable: boolean;
  hasWcaRecord: boolean;
  pb: number | null | undefined;
  averages: TimerAverages;
  totalCount: number;
  formatMetric: (value: number | null | undefined) => string;
  latestSolution: SolveHistoryEntry | undefined;
  latestEfficiency: ReturnType<typeof solutionEfficiency> | null;
  hasVideoSolution: boolean;
  /** Trong bảng Tùy chọn trên điện thoại: mở sẵn, bỏ khoảng cách phía trên. */
  defaultOpen?: boolean;
}) {
  const { language, t } = useLanguage();
  // Average tốt nhất từng có và trung bình mọi lượt không DNF của phiên đang xem.
  const summary = useMemo(() => {
    const times = eventEntries.map(effectiveTime).filter((time): time is number => time !== null);
    return {
      mean: times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : undefined,
      best: TIMER_AVERAGE_SIZES.map(size => bestRollingAverage(eventEntries, size)),
    };
  }, [eventEntries]);
  return (
    <details
      data-focus-hide
      open={defaultOpen || undefined}
      className={defaultOpen ? "group rounded-card bg-surface" : "group mt-6 rounded-card bg-surface"}
    >
      {bare ? <summary className="hidden" /> : (
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-semibold tracking-tight sm:px-6">
        {t("timer.analyticsTitle")}
        <ChevronDown
          aria-hidden="true"
          className="text-base text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      )}
      <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-6 px-2 pb-6 sm:px-6">
        <div className="col-span-12 rounded-card bg-surface-2 px-4 py-3">
          <table className="w-full border-collapse tabular-nums">
            <caption className="sr-only">{t("timer.stats")}</caption>
            <thead>
              <tr className="text-xs font-semibold text-muted">
                <th scope="col" className="py-1.5 text-left"><span className="sr-only">{t("timer.stats")}</span></th>
                <th scope="col" className="py-1.5 text-right">{t("timer.stats.current")}</th>
                <th scope="col" className="py-1.5 text-right">{t("timer.stats.best")}</th>
              </tr>
            </thead>
            <tbody>
              {(
                // Nhiều khối bịt mắt tính bằng điểm: thời gian từng lượt và average không có nghĩa, chỉ còn điểm tốt nhất.
                isMultiBlind
                  ? ([[t("timer.bestScore"), undefined, pb]] as const)
                  : ([
                      ["Single", eventEntries[0] ? effectiveTime(eventEntries[0]) : undefined, pb],
                      ["Ao5", averages.ao5, summary.best[0]],
                      ["Ao12", averages.ao12, summary.best[1]],
                      ["Ao50", averages.ao50, summary.best[2]],
                      ["Ao100", averages.ao100, summary.best[3]],
                    ] as const)
              ).map(([label, current, best]) => (
                <tr key={label}>
                  <th scope="row" className="py-1.5 text-left text-sm font-semibold text-muted">{label}</th>
                  <td className="py-1.5 text-right text-base font-semibold text-ink">{formatMetric(current)}</td>
                  <td className="py-1.5 text-right text-base font-semibold text-ink">{formatMetric(best)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="m-0 mt-2 text-xs text-muted">
            {t("timer.total")}: {totalCount}
            {isMultiBlind || summary.mean === undefined ? "" : ` · ${t("timer.meanValue", { value: formatMetric(summary.mean) })}`}
          </p>
        </div>
        {!isMultiBlind && (
          <section className="col-span-12">
            <EventProgressCard
              eventLabel={eventLabel}
              entries={eventEntries}
              progress={progress}
            />
          </section>
        )}
        {!isMultiBlind && (
          <section className="col-span-12">
            <EventWcaComparisonCard
              eventId={eventId}
              eventLabel={eventLabel}
              rows={eventWcaRows}
              hasWcaId={hasWcaId}
              loading={wcaLoading}
              unavailable={wcaUnavailable}
              hasRecord={hasWcaRecord}
            />
          </section>
        )}

        <section
          className="col-span-12"
          aria-labelledby="timer-analytics-heading"
        >
          <h2 id="timer-analytics-heading" className="sr-only">
            {t("timer.analyticsTitle")}
          </h2>
          <div className="flex flex-col gap-6">
            {/* Theo bề rộng của khung, không theo màn hình: hộp Phân tích hẹp cả trên máy tính. */}
            <section className="@container grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-6">
              <div className="col-span-12 rounded-card bg-surface p-5 sm:p-6">
                <h3 className="text-sm font-semibold tracking-tight">
                  {t("timer.progress")}
                </h3>
                {totalCount ? (
                  <>
                  <div className="h-72 mt-6">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={progress}>
                        <XAxis
                          dataKey="solve"
                          type="number"
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tickFormatter={value =>
                            `${(Number(value) / 1000).toFixed(0)}s`
                          }
                          axisLine={false}
                          tickLine={false}
                          width={56}
                        />
                        <Tooltip
                          formatter={value => [
                            value == null
                              ? "DNF"
                              : `${formatSeconds(Number(value))}s`,
                          ]}
                        />
                        <Line
                          type="monotone"
                          dataKey="ao5"
                          stroke="var(--chart-1)"
                          strokeWidth={3}
                          dot={false}
                          connectNulls
                          name="Ao5"
                        />
                        <Line
                          type="monotone"
                          dataKey="ao12"
                          stroke="var(--chart-2)"
                          strokeWidth={2}
                          dot={false}
                          connectNulls
                          name="Ao12"
                        />
                        <Line
                          type="monotone"
                          dataKey="ao50"
                          stroke="var(--chart-3)"
                          strokeWidth={2}
                          strokeDasharray="5 3"
                          dot={false}
                          connectNulls
                          name="Ao50"
                        />
                        <Line
                          type="monotone"
                          dataKey="ao100"
                          stroke="var(--chart-4)"
                          strokeWidth={2}
                          strokeDasharray="2 4"
                          dot={false}
                          connectNulls
                          name="Ao100"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <ChartLegend
                    items={([
                      ["ao5", "Ao5", "var(--chart-1)", false],
                      ["ao12", "Ao12", "var(--chart-2)", false],
                      ["ao50", "Ao50", "var(--chart-3)", true],
                      ["ao100", "Ao100", "var(--chart-4)", true],
                    ] as const)
                      .filter(([key]) => progress.some(point => point[key] != null))
                      .map(([, label, color, dashed]) => ({ label, color, dashed }))}
                  />
                  </>
                ) : (
                  <EmptyState compact title={t("timer.chartEmpty")} />
                )}
              </div>
            </section>

            <PracticeCaseTrendCard eventId={eventId} />
            {!isMultiBlind && <TimerInsightsPanel entries={eventEntries} />}

            <section className="rounded-card bg-surface mt-6">
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap justify-between gap-2">
                  <h3 className="text-sm font-semibold tracking-tight mb-0">
                    {t("timer.efficiency")}
                  </h3>
                  {latestSolution && (
                    <span className="text-sm text-muted">
                      {formatDate(
                        latestSolution.createdAt
                      , localeOf(language))}
                    </span>
                  )}
                </div>
                {hasVideoSolution && latestEfficiency ? (
                  <p className="text-xs text-muted mt-2 mb-0">{t("timer.efficiency.videoExcluded")}</p>
                ) : null}
                {latestEfficiency ? (
                  <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-4 mt-1">
                    <div className="col-span-12 md:col-span-6">
                      <StatTile
                        label={t("timer.moves")}
                        value={String(latestEfficiency.moves)}
                        tone="dark"
                      />
                    </div>
                    <div className="col-span-12 md:col-span-6">
                      <StatTile
                        label={t("timer.tps")}
                        value={latestEfficiency.tps.toFixed(2)}
                        tone="dark"
                      />
                    </div>
                    <div className="col-span-12">
                      <StatTile
                        label="RATING"
                        value={latestEfficiency.label}
                        tone="dark"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-panel px-4 py-3 text-sm bg-surface-2 text-ink mt-4 mb-0">
                    {t(hasVideoSolution ? "timer.efficiency.videoOnly" : "timer.noSolutionToAnalyze")}
                  </div>
                )}
              </div>
            </section>
          </div>
        </section>
      </div>
    </details>
  );
}
