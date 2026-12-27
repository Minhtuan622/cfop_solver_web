import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";

export type WeekStats = { count: number; mean: number | null; best: number | null };
export type WeekCompare = { thisWeek: WeekStats; lastWeek: WeekStats };

/** Thứ Hai 00:00 của tuần chứa `now`, theo giờ máy. */
export function weekStart(now: number) {
  const date = new Date(now);
  // Construct the target Monday directly, as Timer analytics does. If the
  // reference day's local midnight is skipped, normalizing it first can
  // carry 01:00 (rather than 00:00) into the actual Monday boundary.
  const monday = date.getDate() - ((date.getDay() + 6) % 7);
  return new Date(date.getFullYear(), date.getMonth(), monday).getTime();
}

function stats(entries: readonly SolveHistoryEntry[]): WeekStats {
  const times = entries.map(effectiveTime).filter((value): value is number => value !== null);
  return {
    count: entries.length,
    mean: times.length ? times.reduce((sum, value) => sum + value, 0) / times.length : null,
    best: times.length ? times.reduce((low, value) => (value < low ? value : low)) : null,
  };
}

/**
 * So tuần này (từ thứ Hai tới giờ) với tuần trước trong cùng khoảng thời gian (từ thứ Hai tới cùng giờ đó),
 * để sáng thứ Hai không bị so với nguyên một tuần.
 */
export function weekCompare(entries: readonly SolveHistoryEntry[], now = Date.now()): WeekCompare {
  return periodCompare(entries, "week", now);
}

export type ComparePeriod = "week" | "month";

/** Ngày 1 lúc 00:00 của tháng chứa `now`, theo giờ máy. */
export function monthStart(now: number) {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
}

/**
 * Kỳ này so với kỳ trước, cả hai tính từ đầu kỳ tới cùng khoảng thời gian đã trôi qua.
 * Tháng trước ngắn hơn thì dừng ở cuối tháng trước. Kết quả vẫn đặt tên thisWeek/lastWeek cho gọn.
 */
export function periodCompare(entries: readonly SolveHistoryEntry[], period: ComparePeriod, now = Date.now()): WeekCompare {
  const startOf = period === "week" ? weekStart : monthStart;
  const thisStart = startOf(now);
  const lastStart = startOf(thisStart - 1);
  const lastEnd = Math.min(thisStart, lastStart + (now - thisStart) + 1);
  return {
    thisWeek: stats(entries.filter(entry => entry.createdAt >= thisStart && entry.createdAt <= now)),
    lastWeek: stats(entries.filter(entry => entry.createdAt >= lastStart && entry.createdAt < lastEnd)),
  };
}
