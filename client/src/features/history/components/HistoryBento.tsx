import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useResolvedDirectPracticeEntries } from "@/features/coach/lib/useResolvedDirectPracticeEntries";
import { ChevronDown } from "@/components/ui/Icon";
import { periodCompare } from "../lib/weekCompare";
import { defaultSubXTarget, percent, subXStats } from "../lib/subX";
import { recordJourney } from "../lib/recordJourney";
import { solveHours } from "../lib/solveHours";
import { practiceCalendar } from "../lib/practiceCalendar";
import { phaseComposition } from "../lib/phaseComposition";
import type { SolveSession } from "@/lib/solveSessions";
import { useLanguage } from "@/contexts/LanguageContext";
import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { formatShortSolveTime, formatSeconds } from "@/lib/formatShortSolveTime";
import { cn } from "@/lib/utils";
import { normalizeTimerEventId, timerEventLabel } from "@/lib/timerEvents";
import { average, isSameDay, type HistoryTrendPoint } from "../lib/historyView";
import { HistoryTrendChart } from "./HistoryTrendChart";
import { PracticeCalendarTile } from "./PracticeCalendarTile";
import { RecordJourneyTile } from "./RecordJourneyTile";
import { SolveHoursTile } from "./SolveHoursTile";
import { WeekCompareTile } from "./WeekCompareTile";
import { storedSubXTarget, SubXTile } from "./SubXTile";

/** Một dòng phân tích: tên, con số chính; bấm mới dựng cả thẻ. */
function Row({ title, value, children }: { title: string; value: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("min-w-0 rounded-card bg-surface", open && "lg:col-span-full")}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full flex-wrap items-center gap-x-3 gap-y-1 border-0 bg-transparent px-5 py-3 text-left">
        <span className="min-w-min flex-1 text-sm font-semibold text-muted">{title}</span>
        <span className="ml-auto shrink-0 font-display text-xl font-bold tabular-nums tracking-tight text-ink">{value}</span>
        <ChevronDown aria-hidden="true" className={cn("shrink-0 text-base text-muted transition-transform", open && "rotate-180")} />
      </button>
      {/* Dòng trên đã ghi tên thẻ: ẩn tiêu đề và khoảng đệm trên của thẻ bên trong để khỏi lặp. */}
      {open ? <div className="[&_[data-tile-title]]:sr-only [&>section]:pt-0">{children}</div> : null}
    </div>
  );
}

const PHASES = [
  { id: "Cross", text: "text-phase-cross", bar: "bg-phase-cross" },
  { id: "F2L", text: "text-phase-f2l", bar: "bg-phase-f2l" },
  { id: "OLL", text: "text-phase-oll", bar: "bg-phase-oll" },
  { id: "PLL", text: "text-phase-pll", bar: "bg-phase-pll" },
] as const;

const COMPARE_WINDOW = 12;
const BINS = 9;
const EMPTY_SESSIONS: readonly SolveSession[] = [];

const tile = "min-w-0 rounded-card p-5 sm:p-6";
const labelClass = "m-0 text-xs font-semibold";
const bigNumber = "m-0 mt-2 font-display font-bold tabular-nums tracking-tight";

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

/** Bảng ô bento đầu trang Kết quả: biểu đồ lớn, kỷ lục, so sánh, phân bố, giai đoạn, hôm nay. */
export function HistoryBento({
  filtered,
  valid,
  chart,
  narrow = false,
  onShowDay,
  calendarEntries,
  phaseSessions = EMPTY_SESSIONS,
}: {
  filtered: SolveHistoryEntry[];
  /** Lịch luyện tập đếm mọi loại Rubik dù số liệu chỉ tính cho một loại; mặc định là filtered. */
  calendarEntries?: SolveHistoryEntry[];
  /** Includes tombstones so historical practice sessions remain classified. */
  phaseSessions?: readonly SolveSession[];
  valid: number[];
  chart: HistoryTrendPoint[];
  /** Nằm trong cột hẹp (bố cục máy tính một màn hình): lưới 6 cột để ô số không bị bóp. */
  narrow?: boolean;
  /** Bấm "Xem các lượt" ở một ngày trên lịch luyện tập: lọc danh sách theo ngày đó. */
  onShowDay?: (dayKey: string) => void;
}) {
  const { t, language } = useLanguage();
  const events = new Set(filtered.map(entry => normalizeTimerEventId(entry.eventId)));
  const scopeLabel = events.size === 1 ? timerEventLabel(Array.from(events)[0], language) : undefined;
  const best = valid.length ? valid.reduce((low, value) => (value < low ? value : low)) : null;
  const mean = valid.length ? average(valid) : null;
  const times = filtered.map(effectiveTime);
  const recent = times.slice(0, COMPARE_WINDOW).filter((value): value is number => value !== null);
  const before = times.slice(COMPARE_WINDOW, COMPARE_WINDOW * 2).filter((value): value is number => value !== null);
  const delta = recent.length >= 3 && before.length >= 3 ? average(recent) - average(before) : null;
  const dist = distribution(valid);
  const phaseEntries = useMemo(() => filtered.slice(0,100), [filtered]);
  const phaseNow = useMemo(() => Date.now(),[phaseEntries, phaseSessions]);
  const phaseEvidence = useResolvedDirectPracticeEntries(phaseEntries,phaseSessions,phaseNow,Number.NEGATIVE_INFINITY,true);
  const measuredPhases = phaseEvidence.state === "ready" ? phaseComposition(phaseEvidence.entries, phaseSessions,phaseNow) : null;
  const phases = measuredPhases?.map((row, index) => ({ ...PHASES[index], value: row.value })) ?? null;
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

  // Con số ở đầu mỗi dòng: tính riêng để mở trang không phải dựng cả thẻ.
  const heads = useMemo(
    () => ({
      week: periodCompare(filtered, "week").thisWeek.mean,
      subTarget: defaultSubXTarget(filtered),
      record: recordJourney(filtered)?.single.at(-1) ?? null,
      fastestHour: solveHours(filtered).fastest,
    }),
    [filtered]
  );
  const practiceDays = useMemo(() => practiceCalendar(createdAt).activeDays, [createdAt]);
  const [chosenTarget, setChosenTarget] = useState<number | null>(storedSubXTarget);
  const subTarget = chosenTarget ?? heads.subTarget;
  const subx = subTarget === null ? null : subXStats(filtered, subTarget);

  return (
    <section aria-label={t("history.metricsLabel")} className={cn("grid grid-cols-2 gap-3 lg:gap-4", narrow ? "lg:grid-cols-6" : "lg:grid-cols-12")}>
      <HistoryTrendChart
        chart={chart}
        scope={scopeLabel}
        className={cn("col-span-2", span.chart)}
        chartClassName="sm:h-64 lg:h-auto lg:min-h-64 lg:flex-1"
      />
      <div className={cn(tile, "bg-ink text-canvas", span.stat)}>
        <p className={cn(labelClass, "text-canvas/75")}>{t("history.bestSingle")}</p>
        <p className={cn(bigNumber, "text-3xl sm:text-4xl lg:text-2xl xl:text-3xl 2xl:text-4xl")}>{best === null ? "—" : formatShortSolveTime(best)}</p>
      </div>
      <div className={cn(tile, "bg-surface", span.stat)}>
        <p className={cn(labelClass, "text-muted")}>{t("history.filteredAverage")}</p>
        <p className={cn(bigNumber, "text-3xl text-ink sm:text-4xl lg:text-2xl xl:text-3xl 2xl:text-4xl")}>{mean === null ? "—" : formatShortSolveTime(mean)}</p>
      </div>
      <div className={cn(tile, "col-span-2 flex items-center justify-between gap-4 bg-tile-yellow text-on-tile-light", narrow ? "lg:col-span-6" : span.half)}>
        <div>
          <p className={labelClass}>{t("history.bento.compare", { count: COMPARE_WINDOW })}</p>
          <p className="m-0 mt-1 text-sm">
            {delta === null ? t("history.bento.compareEmpty") : delta <= 0 ? t("history.bento.faster") : t("history.bento.slower")}
          </p>
        </div>
        <p className={cn(bigNumber, "mt-0 shrink-0 text-4xl sm:text-5xl", narrow && "lg:text-4xl")}>
          {delta === null ? "—" : `${delta <= 0 ? "−" : "+"}${formatSeconds(Math.abs(delta))}s`}
        </p>
      </div>

      {/* Trên điện thoại, máy tính bảng và cột hẹp máy tính, dòng "Hôm nay" đầu danh sách lượt giải đã có số lượt và lượt tốt nhất, ẩn thẻ này để khỏi trùng. */}
      <div className={cn(tile, "col-span-2 flex flex-col justify-between bg-tile-blue text-on-tile max-md:hidden short:hidden pad:hidden", narrow && "lg:hidden", span.half)}>
        <p className={labelClass}>{t("history.today")}</p>
        <div className="mt-4 flex items-end justify-between gap-4">
          <p className={cn(bigNumber, "text-4xl sm:text-5xl")}>{t("history.bento.solves", { count: today.length })}</p>
          <p className="m-0 text-right text-sm font-semibold">
            {todayValid.length ? t("history.bento.todayBest", { time: formatShortSolveTime(Math.min(...todayValid)) }) : t("history.bento.todayEmpty")}
          </p>
        </div>
      </div>

      <div className={cn("col-span-2 grid grid-cols-1 items-start gap-2 lg:gap-3", narrow ? "lg:col-span-6 lg:grid-cols-2" : "lg:col-span-12 lg:grid-cols-3")}>
        <Row title={t("history.bento.distribution")} value={dist ? `${(dist.from / 1000).toFixed(1)}–${(dist.to / 1000).toFixed(1)}s` : "—"}>
          <div className="px-5 pb-5">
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
        </Row>
        <Row title={t(phaseEvidence.state !== "ready" || phases ? "history.bento.phases" : "history.validSolves")} value={phaseEvidence.state !== "ready" ? "—" : phases ? formatShortSolveTime(phaseTotal) : `${valid.length}/${filtered.length}`}>
          <div className="px-5 pb-5">
            {phaseEvidence.state !== "ready" ? <>
              <p role="status" className="m-0 text-sm text-muted">{t(`coach.directEvidence.${phaseEvidence.state}`)}</p>
              {phaseEvidence.state === "error" ? <Button variant="soft" onClick={phaseEvidence.retry}>{t("coach.directEvidence.retry")}</Button> : null}
            </> : phases ? (
              <>
            <dl className="m-0 mt-3 grid grid-cols-4 gap-2 lg:grid-cols-2 lg:gap-x-4 xl:grid-cols-4">
                {phases.map(row => (
                  <div key={row.id}>
                    <dt className="text-xs font-semibold text-muted">{row.id}</dt>
                    <dd className={cn("m-0 font-display text-2xl font-bold tabular-nums tracking-tight", row.text)}>
                      {row.value === null ? "—" : formatSeconds(row.value)}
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
              <p className="m-0 text-sm text-muted">{`${t("history.penalties")}: +2 ${plusTwo} · DNF ${dnf}`}</p>
            )}
          </div>
        </Row>
        <Row title={t("history.week.title")} value={heads.week === null ? "—" : formatShortSolveTime(heads.week)}>
          <WeekCompareTile entries={filtered} />
        </Row>
        {subx ? (
          <Row title={`Sub-${subTarget}`} value={subx.recent.total ? `${percent(subx.recent)}%` : "—"}>
            <SubXTile entries={filtered} onTargetChange={setChosenTarget} />
          </Row>
        ) : null}
        <Row title={t("history.records.title")} value={heads.record ? formatShortSolveTime(heads.record.value) : "—"}>
          <RecordJourneyTile entries={filtered} />
        </Row>
        <Row title={t("history.hours.title")} value={heads.fastestHour === null ? "—" : `${String(heads.fastestHour).padStart(2, "0")}:00`}>
          <SolveHoursTile entries={filtered} />
        </Row>
        <Row title={t("history.calendar.title")} value={t("welcome.stat.days", { count: practiceDays })}>
          <PracticeCalendarTile createdAt={createdAt} onShowDay={onShowDay} />
        </Row>
      </div>
    </section>
  );
}
