import { useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { effectiveTime, formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { average, isSameDay, type HistoryTrendPoint } from "../lib/historyView";
import { HistoryTrendChart } from "./HistoryTrendChart";
import { PracticeCalendarTile } from "./PracticeCalendarTile";
import { RecordJourneyTile } from "./RecordJourneyTile";
import { SolveHoursTile } from "./SolveHoursTile";
import { WeekCompareTile } from "./WeekCompareTile";
import { SubXTile } from "./SubXTile";

const PHASES = [
  { id: "Cross", text: "text-phase-cross", bar: "bg-phase-cross" },
  { id: "F2L", text: "text-phase-f2l", bar: "bg-phase-f2l" },
  { id: "OLL", text: "text-phase-oll", bar: "bg-phase-oll" },
  { id: "PLL", text: "text-phase-pll", bar: "bg-phase-pll" },
] as const;

const COMPARE_WINDOW = 12;
const BINS = 9;

const tile = "min-w-0 rounded-card p-5 sm:p-6";
const labelClass = "m-0 text-xs font-semibold";
const bigNumber = "m-0 mt-2 font-display font-bold tabular-nums tracking-tight";

function short(ms: number) {
  return formatSolveTime(ms).replace(/^00:/, "");
}

function distribution(valid: number[]) {
  if (valid.length < 5) return null;
  const sorted = [...valid].sort((a, b) => a - b);
  // Bỏ 5% chậm nhất để vài lượt rất chậm không ép cả biểu đồ dồn về bên trái.
  const lo = sorted[0];
  const hi = sorted[Math.max(0, Math.floor(sorted.length * 0.95) - 1)];
  const step = Math.max(1, (hi - lo) / BINS);
  const counts = Array.from({ length: BINS }, () => 0);
  for (const value of sorted) counts[Math.min(BINS - 1, Math.floor((value - lo) / step))] += 1;
  const peak = counts.indexOf(Math.max(...counts));
  return { counts, peak, from: lo + peak * step, to: lo + (peak + 1) * step };
}

function phaseAverages(entries: SolveHistoryEntry[]) {
  const sums = new Map<string, { total: number; count: number }>();
  for (const entry of entries) {
    for (const split of entry.phaseSplits) {
      if (split.elapsedMs <= 0) continue;
      const current = sums.get(split.phase) ?? { total: 0, count: 0 };
      sums.set(split.phase, { total: current.total + split.elapsedMs, count: current.count + 1 });
    }
  }
  const rows = PHASES.map(phase => {
    const sum = sums.get(phase.id);
    return { ...phase, value: sum ? sum.total / sum.count : null };
  });
  return rows.some(row => row.value !== null) ? rows : null;
}

/** Bảng ô bento đầu trang Kết quả: biểu đồ lớn, kỷ lục, so sánh, phân bố, giai đoạn, hôm nay. */
export function HistoryBento({
  filtered,
  valid,
  chart,
  narrow = false,
  onShowDay,
  calendarEntries,
}: {
  filtered: SolveHistoryEntry[];
  /** Lịch luyện tập đếm mọi loại Rubik dù số liệu chỉ tính cho một loại; mặc định là filtered. */
  calendarEntries?: SolveHistoryEntry[];
  valid: number[];
  chart: HistoryTrendPoint[];
  /** Nằm trong cột hẹp (bố cục máy tính một màn hình): lưới 6 cột để ô số không bị bóp. */
  narrow?: boolean;
  /** Bấm "Xem các lượt" ở một ngày trên lịch luyện tập: lọc danh sách theo ngày đó. */
  onShowDay?: (dayKey: string) => void;
}) {
  const { t } = useLanguage();
  const best = valid.length ? valid.reduce((low, value) => (value < low ? value : low)) : null;
  const mean = valid.length ? average(valid) : null;
  const times = filtered.map(effectiveTime);
  const recent = times.slice(0, COMPARE_WINDOW).filter((value): value is number => value !== null);
  const before = times.slice(COMPARE_WINDOW, COMPARE_WINDOW * 2).filter((value): value is number => value !== null);
  const delta = recent.length >= 3 && before.length >= 3 ? average(recent) - average(before) : null;
  const dist = distribution(valid);
  const phases = phaseAverages(filtered.slice(0, 100));
  const phaseTotal = phases?.reduce((sum, row) => sum + (row.value ?? 0), 0) ?? 0;
  const today = filtered.filter(entry => isSameDay(entry.createdAt, Date.now()));
  const todayValid = today.map(effectiveTime).filter((value): value is number => value !== null);
  const dnf = filtered.filter(item => item.penalty === "DNF").length;
  const plusTwo = filtered.filter(item => item.penalty === "+2").length;
  const calendarSource = calendarEntries ?? filtered;
  const createdAt = useMemo(() => calendarSource.map(entry => entry.createdAt), [calendarSource]);

  /** Cách chia cột của từng ô: lưới 12 cột khi rộng cả trang, 6 cột khi nằm trong cột hẹp.
   *  Cột hẹp (máy tính) xếp so sánh, phân bố và giai đoạn chung một hàng để cả khối vừa một màn, không phải cuộn. */
  const span = narrow
    ? { chart: "lg:col-span-4 lg:row-span-2", stat: "lg:col-span-2", half: "lg:col-span-2", phase: "lg:col-span-2" }
    : { chart: "lg:col-span-8 lg:row-span-2", stat: "lg:col-span-2", half: "lg:col-span-4", phase: "lg:col-span-4 pad:lg:col-span-8" };

  return (
    <section aria-label={t("history.metricsLabel")} className={cn("grid grid-cols-2 gap-3 lg:gap-4", narrow ? "lg:grid-cols-6" : "lg:grid-cols-12")}>
      <HistoryTrendChart
        chart={chart}
        className={cn("col-span-2", span.chart)}
        chartClassName="sm:h-64 lg:h-auto lg:min-h-64 lg:flex-1"
      />
      <div className={cn(tile, "bg-ink text-canvas", span.stat)}>
        <p className={cn(labelClass, "text-canvas/75")}>{t("history.bestSingle")}</p>
        <p className={cn(bigNumber, "text-3xl sm:text-4xl lg:text-2xl xl:text-3xl 2xl:text-4xl")}>{best === null ? "—" : short(best)}</p>
      </div>
      <div className={cn(tile, "bg-surface", span.stat)}>
        <p className={cn(labelClass, "text-muted")}>{t("history.filteredAverage")}</p>
        <p className={cn(bigNumber, "text-3xl text-ink sm:text-4xl lg:text-2xl xl:text-3xl 2xl:text-4xl")}>{mean === null ? "—" : short(mean)}</p>
      </div>
      <div className={cn(tile, "col-span-2 flex items-center justify-between gap-4 bg-tile-yellow text-on-tile-light", narrow && "lg:flex-col lg:items-start", span.half)}>
        <div>
          <p className={labelClass}>{t("history.bento.compare", { count: COMPARE_WINDOW })}</p>
          <p className="m-0 mt-1 text-sm">
            {delta === null ? t("history.bento.compareEmpty") : delta <= 0 ? t("history.bento.faster") : t("history.bento.slower")}
          </p>
        </div>
        <p className={cn(bigNumber, "mt-0 shrink-0 text-4xl sm:text-5xl", narrow && "lg:text-4xl")}>
          {delta === null ? "—" : `${delta <= 0 ? "−" : "+"}${(Math.abs(delta) / 1000).toFixed(2)}s`}
        </p>
      </div>

      <div className={cn(tile, "col-span-2 flex flex-col bg-surface", span.half)}>
        <p className={cn(labelClass, "text-muted")}>{t("history.bento.distribution")}</p>
        {dist ? (
          <>
            <div className={cn("mt-4 flex h-32 items-end gap-1.5 sm:h-40", narrow && "lg:h-28")} aria-hidden="true">
              {dist.counts.map((count, index) => (
                <span
                  key={index}
                  className={cn("flex-1 rounded-lg", index === dist.peak ? "bg-primary" : "bg-surface-3")}
                  style={{ height: `${Math.max(6, (count / dist.counts[dist.peak]) * 100)}%` }}
                />
              ))}
            </div>
            <p className="m-0 mt-3 text-sm text-muted">
              {t("history.bento.peak", { from: (dist.from / 1000).toFixed(1), to: (dist.to / 1000).toFixed(1) })}
            </p>
          </>
        ) : (
          <p className="m-0 mt-3 text-sm text-muted">{t("history.bento.needMore")}</p>
        )}
      </div>

      <div className={cn(tile, "col-span-2 bg-surface", span.phase)}>
        <p className={cn(labelClass, "text-muted")}>{phases ? t("history.bento.phases") : t("history.validSolves")}</p>
        {phases ? (
          <>
            <dl className="m-0 mt-3 grid grid-cols-4 gap-2 lg:grid-cols-2 lg:gap-x-4 xl:grid-cols-4">
              {phases.map(row => (
                <div key={row.id}>
                  <dt className="text-xs font-semibold text-muted">{row.id}</dt>
                  <dd className={cn("m-0 font-display text-2xl font-bold tabular-nums tracking-tight", row.text)}>
                    {row.value === null ? "—" : (row.value / 1000).toFixed(2)}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex gap-1.5" aria-hidden="true">
              {phases.map(row => (
                <span key={row.id} className={cn("h-3 rounded-full", row.bar)} style={{ flexGrow: row.value ?? 0 }} />
              ))}
            </div>
            {phaseTotal ? (
              <p className="m-0 mt-3 text-sm text-muted">
                {t("history.bento.f2lShare", { percent: Math.round(((phases[1].value ?? 0) / phaseTotal) * 100) })}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className={cn(bigNumber, "text-4xl text-ink")}>{`${valid.length}/${filtered.length}`}</p>
            <p className="m-0 mt-2 text-sm text-muted">{`${t("history.penalties")}: +2 ${plusTwo} · DNF ${dnf}`}</p>
          </>
        )}
      </div>

      {/* Trên điện thoại, máy tính bảng và cột hẹp máy tính, dòng "Hôm nay" đầu danh sách lượt giải đã có số lượt và lượt tốt nhất, ẩn thẻ này để khỏi trùng. */}
      <div className={cn(tile, "col-span-2 flex flex-col justify-between bg-tile-blue text-on-tile max-md:hidden short:hidden pad:hidden", narrow && "lg:hidden", span.half)}>
        <p className={labelClass}>{t("history.today")}</p>
        <div className="mt-4 flex items-end justify-between gap-4">
          <p className={cn(bigNumber, "text-4xl sm:text-5xl")}>{t("history.bento.solves", { count: today.length })}</p>
          <p className="m-0 text-right text-sm font-semibold">
            {todayValid.length ? t("history.bento.todayBest", { time: short(Math.min(...todayValid)) }) : t("history.bento.todayEmpty")}
          </p>
        </div>
      </div>

      <WeekCompareTile entries={filtered} className={cn("col-span-2", narrow ? "lg:col-span-6" : "lg:col-span-12")} />
      <SubXTile entries={filtered} className={cn("col-span-2", narrow ? "lg:col-span-6" : "lg:col-span-12")} />
      <RecordJourneyTile entries={filtered} className="col-span-2 lg:col-span-6" />
      <SolveHoursTile entries={filtered} className="col-span-2 lg:col-span-6" />
      <PracticeCalendarTile createdAt={createdAt} onShowDay={onShowDay} className={cn("col-span-2", narrow ? "lg:col-span-6" : "lg:col-span-12")} />
    </section>
  );
}
