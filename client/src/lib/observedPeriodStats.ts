import { DEFAULT_TIMER_EVENT, isTimerEventId } from "@shared/timerEvents";
import { toCentis } from "@shared/wcaAverage";
import { effectiveTime, type SolveHistoryEntry } from "./solveHistory";

export type ObservedPeriodAttempt = Pick<SolveHistoryEntry, "createdAt" | "elapsedMs" | "penalty"> &
  Partial<Pick<SolveHistoryEntry, "id" | "deletedAt" | "eventId" | "fmc" | "multiBlind">>;
export type PeriodBounds = { from: number; to: number };
export const PERIOD_MIN_VALID_TIMES = 10;
export type PeriodSampleEvidence = {
  validCount: number;
  dnfCount: number;
  medianMs: number | null;
  iqrMs: number | null;
};
export type ObservedPeriodStats = {
  count: number;
  meanMs: number | null;
  bestMs: number | null;
  /** Null when both periods are not one comparable timed event. */
  evidence: PeriodSampleEvidence | null;
};

// Type-7 quantiles: interpolate at (n - 1) * p, as Timer consistency does.
function quantile(sorted: readonly number[], p: number) {
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

/** One eligibility/scope policy for History and Timer matched-period reports.
 * Keep genuine DNFs (including explicit zero elapsed) and scored events in
 * activity counts, but never present moves/points or mixed events as times.
 * Historical rows without IDs remain distinct if passed by a legacy caller.
 */
export function observedPeriodComparison(
  entries: readonly ObservedPeriodAttempt[],
  current: PeriodBounds,
  previous: PeriodBounds,
  now: number,
): { current: ObservedPeriodStats; previous: ObservedPeriodStats } {
  const deleted = new Set(entries.filter(entry => entry.id && entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const currentRows: ObservedPeriodAttempt[] = [];
  const previousRows: ObservedPeriodAttempt[] = [];
  const inRange = (entry: ObservedPeriodAttempt, period: PeriodBounds) =>
    entry.createdAt >= period.from && entry.createdAt < period.to;
  for (const entry of entries) {
    if (!Number.isFinite(now) || !Number.isFinite(entry.createdAt) || entry.createdAt > now ||
        entry.deletedAt !== undefined || (entry.id && (deleted.has(entry.id) || seen.has(entry.id))) ||
        !Number.isFinite(entry.elapsedMs) || entry.elapsedMs > Number.MAX_SAFE_INTEGER / 8 ||
        !(entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) ||
        (entry.penalty !== "none" && entry.penalty !== "+2" && entry.penalty !== "DNF")) continue;
    const target = inRange(entry, current) ? currentRows : inRange(entry, previous) ? previousRows : null;
    if (!target) continue;
    if (entry.id) seen.add(entry.id);
    target.push(entry);
  }
  const both = [...currentRows, ...previousRows];
  const events = new Set(both.map(entry => entry.eventId ?? DEFAULT_TIMER_EVENT));
  const event = events.values().next().value;
  const comparable = events.size === 1 && isTimerEventId(event) && event !== "333fm" && event !== "333mbf" &&
    both.every(entry => !entry.fmc && !entry.multiBlind);
  const summarize = (rows: readonly ObservedPeriodAttempt[]): ObservedPeriodStats => {
    const times = comparable ? rows.map(entry => effectiveTime(entry as SolveHistoryEntry)).filter((time): time is number => time !== null) : [];
    const enough = times.length >= PERIOD_MIN_VALID_TIMES;
    // Keep existing raw effective mean/best unchanged; robust quantiles
    // use WCA recorded centisecond precision.
    const sorted = enough ? times.map(time => toCentis(time) * 10).sort((a, b) => a - b) : [];
    return {
      count: rows.length,
      meanMs: times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : null,
      bestMs: times.length ? times.reduce((best, time) => Math.min(best, time)) : null,
      evidence: comparable ? {
        validCount: times.length,
        dnfCount: rows.length - times.length,
        medianMs: enough ? quantile(sorted, 0.5) : null,
        iqrMs: enough ? quantile(sorted, 0.75) - quantile(sorted, 0.25) : null,
      } : null,
    };
  };
  return { current: summarize(currentRows), previous: summarize(previousRows) };
}
