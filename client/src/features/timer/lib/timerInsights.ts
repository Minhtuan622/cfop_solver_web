import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { toCentis } from "@shared/wcaAverage";
import { dayKey } from "./dailyDigest";

type TimedEntry = Pick<SolveHistoryEntry, "createdAt" | "elapsedMs" | "penalty">;

export type TimeBin = { fromMs: number; toMs: number; count: number };

function timeOf(entry: TimedEntry) {
  return effectiveTime(entry as SolveHistoryEntry);
}

function validTimes(entries: ReadonlyArray<TimedEntry>) {
  const times: number[] = [];
  for (const entry of entries) {
    const ms = timeOf(entry);
    if (ms !== null) times.push(ms);
  }
  return times;
}

function niceBinWidth(rangeMs: number, target: number) {
  const raw = Math.max(rangeMs / target, 1);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const step of [1, 2, 5, 10]) {
    if (step * magnitude >= raw) return step * magnitude;
  }
  return 10 * magnitude;
}

export function timeDistribution(
  entries: ReadonlyArray<TimedEntry>,
  targetBins = 12
): TimeBin[] {
  const times = validTimes(entries);
  if (!times.length) return [];
  const min = Math.min(...times);
  const max = Math.max(...times);
  const width = niceBinWidth(max - min || 1000, targetBins);
  const start = Math.floor(min / width) * width;
  const count = Math.floor((max - start) / width) + 1;
  const bins: TimeBin[] = Array.from({ length: count }, (_, index) => ({
    fromMs: start + index * width,
    toMs: start + (index + 1) * width,
    count: 0,
  }));
  for (const ms of times) bins[Math.floor((ms - start) / width)].count += 1;
  return bins;
}

export type HeatmapDay = {
  key: string;
  date: number;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
};

export function dailyHeatmap(
  entries: ReadonlyArray<{ createdAt: number }>,
  days = 84,
  now = Date.now()
): HeatmapDay[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const key = dayKey(entry.createdAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  const result: HeatmapDay[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(cursor);
    day.setDate(cursor.getDate() - offset);
    const key = dayKey(day.getTime());
    result.push({
      key,
      date: day.getTime(),
      count: counts.get(key) ?? 0,
      level: 0,
    });
  }
  const peak = Math.max(0, ...result.map(day => day.count));
  for (const day of result) {
    day.level = !day.count
      ? 0
      : (Math.min(4, Math.max(1, Math.ceil((day.count / peak) * 4))) as
          | 1
          | 2
          | 3
          | 4);
  }
  return result;
}

export type SubXStreak = {
  thresholdMs: number;
  current: number;
  best: number;
};

export function subXStreak(
  entries: ReadonlyArray<TimedEntry>,
  thresholdMs: number
): SubXStreak {
  const ordered = [...entries].sort((a, b) => a.createdAt - b.createdAt);
  let current = 0;
  let best = 0;
  for (const entry of ordered) {
    const ms = timeOf(entry);
    if (ms !== null && ms < thresholdMs) {
      current += 1;
      best = Math.max(best, current);
    } else current = 0;
  }
  return { thresholdMs, current, best };
}

export function suggestSubXThresholds(
  entries: ReadonlyArray<TimedEntry>,
  count = 3
): number[] {
  const times = validTimes(entries).sort((a, b) => a - b);
  if (!times.length) return [];
  const median = times[Math.floor(times.length / 2)];
  const step = median >= 60_000 ? 10_000 : median >= 20_000 ? 5_000 : 1_000;
  const base = Math.max(step, Math.floor(times[0] / step) * step + step);
  const limit = Math.ceil(median / step) * step + step * 2;
  const thresholds: number[] = [];
  for (let value = base; thresholds.length < count && value <= limit; value += step)
    thresholds.push(value);
  return thresholds;
}

export type PeriodStats = {
  count: number;
  meanMs: number | null;
  bestMs: number | null;
};
export type PeriodComparison = {
  current: PeriodStats;
  previous: PeriodStats;
  meanDeltaMs: number | null;
};

function periodStats(
  entries: ReadonlyArray<TimedEntry>,
  from: number,
  to: number
): PeriodStats {
  const inRange = entries.filter(
    entry => entry.createdAt >= from && entry.createdAt < to
  );
  const times = validTimes(inRange);
  return {
    count: inRange.length,
    meanMs: times.length
      ? times.reduce((sum, ms) => sum + ms, 0) / times.length
      : null,
    bestMs: times.length ? Math.min(...times) : null,
  };
}

function compare(
  entries: ReadonlyArray<TimedEntry>,
  currentFrom: Date,
  previousFrom: Date,
  now: number
): PeriodComparison {
  const currentStart = currentFrom.getTime();
  const previousStart = previousFrom.getTime();
  // Match the History comparison: two periods of the same elapsed duration,
  // including the current timestamp, capped at the previous period's end.
  // This also handles shortened calendar months and DST offset changes.
  const current = periodStats(entries, currentStart, now + 1);
  const previous = periodStats(
    entries,
    previousStart,
    Math.min(currentStart, previousStart + (now - currentStart) + 1)
  );
  return {
    current,
    previous,
    meanDeltaMs:
      current.meanMs !== null && previous.meanMs !== null
        ? current.meanMs - previous.meanMs
        : null,
  };
}

export function weekComparison(
  entries: ReadonlyArray<TimedEntry>,
  now = Date.now()
) {
  const date = new Date(now);
  const monday = date.getDate() - ((date.getDay() + 6) % 7);
  // Construct local Monday boundaries directly instead of carrying a
  // normalized 01:00 from a day whose midnight was skipped by DST.
  const currentFrom = new Date(date.getFullYear(), date.getMonth(), monday);
  const previousFrom = new Date(date.getFullYear(), date.getMonth(), monday - 7);
  return compare(entries, currentFrom, previousFrom, now);
}

export function monthComparison(
  entries: ReadonlyArray<TimedEntry>,
  now = Date.now()
) {
  const date = new Date(now);
  const currentFrom = new Date(date.getFullYear(), date.getMonth(), 1);
  const previousFrom = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  return compare(entries, currentFrom, previousFrom, now);
}

export const CONSISTENCY_WINDOW = 50;
export const CONSISTENCY_MIN_SAMPLE = 10;
export type ConsistencyWindow = {
  attemptCount: number;
  validCount: number;
  dnfCount: number;
  dnfRate: number | null;
  medianMs: number | null;
  q1Ms: number | null;
  q3Ms: number | null;
  iqrMs: number | null;
};
export type ConsistencyComparison = {
  current: ConsistencyWindow;
  previous: ConsistencyWindow | null;
};

// Type-7 quantile: linearly interpolate between points at index (n - 1) * p.
// The input is sorted, valid WCA times recorded to centiseconds.
function quantile(sorted: readonly number[], p: number) {
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function consistencyWindow(entries: readonly TimedEntry[]): ConsistencyWindow {
  const valid = entries
    .map(timeOf)
    .filter((ms): ms is number => ms !== null)
    .map(ms => toCentis(ms) * 10)
    .sort((a, b) => a - b);
  const dnfCount = entries.length - valid.length;
  const enough = valid.length >= CONSISTENCY_MIN_SAMPLE;
  const q1Ms = enough ? quantile(valid, 0.25) : null;
  const q3Ms = enough ? quantile(valid, 0.75) : null;
  return {
    attemptCount: entries.length,
    validCount: valid.length,
    dnfCount,
    dnfRate: entries.length >= CONSISTENCY_MIN_SAMPLE ? dnfCount / entries.length : null,
    medianMs: enough ? quantile(valid, 0.5) : null,
    q1Ms,
    q3Ms,
    iqrMs: q1Ms !== null && q3Ms !== null ? q3Ms - q1Ms : null,
  };
}

/** The caller passes only the currently selected timed event/session.
 * Two disjoint windows of attempts (not just successful solves); an inspection DNF
 * may have elapsed=0. No cross-event averages or future performance claims.
 * Only compare full 50-attempt windows; each spread also needs 10 valid times.
 */
export function consistencyComparison(
  entries: ReadonlyArray<TimedEntry>,
  now = Date.now(),
): ConsistencyComparison {
  const ordered = entries
    .filter(entry =>
      Number.isFinite(entry.createdAt) && entry.createdAt <= now &&
      Number.isFinite(entry.elapsedMs) && entry.elapsedMs <= Number.MAX_SAFE_INTEGER / 8 &&
      (entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) &&
      (entry.penalty === "none" || entry.penalty === "+2" || entry.penalty === "DNF")
    )
    // Stable sort preserves history order for identical imported timestamps.
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 2 * CONSISTENCY_WINDOW);
  return {
    current: consistencyWindow(ordered.slice(0, CONSISTENCY_WINDOW)),
    previous: ordered.length === 2 * CONSISTENCY_WINDOW
      ? consistencyWindow(ordered.slice(CONSISTENCY_WINDOW))
      : null,
  };
}
