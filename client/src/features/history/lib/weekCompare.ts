import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";

export type WeekStats = { count: number; mean: number | null; best: number | null };
export type WeekCompare = { thisWeek: WeekStats; lastWeek: WeekStats };

/** Thứ Hai 00:00 của tuần chứa `now`, theo giờ máy. */
export function weekStart(now: number) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date.getTime();
}

function stats(entries: readonly SolveHistoryEntry[]): WeekStats {
  const times = entries.map(effectiveTime).filter((value): value is number => value !== null);
  return {
    count: entries.length,
    mean: times.length ? times.reduce((sum, value) => sum + value, 0) / times.length : null,
    best: times.length ? Math.min(...times) : null,
  };
}

/**
 * So tuần này (từ thứ Hai tới giờ) với tuần trước trong cùng khoảng thời gian (từ thứ Hai tới cùng giờ đó),
 * để sáng thứ Hai không bị so với nguyên một tuần.
 */
export function weekCompare(entries: readonly SolveHistoryEntry[], now = Date.now()): WeekCompare {
  const thisStart = weekStart(now);
  const lastStart = weekStart(thisStart - 1);
  return {
    thisWeek: stats(entries.filter(entry => entry.createdAt >= thisStart && entry.createdAt <= now)),
    lastWeek: stats(entries.filter(entry => entry.createdAt >= lastStart && entry.createdAt < Math.min(thisStart, lastStart + (now - thisStart)) + 1)),
  };
}
