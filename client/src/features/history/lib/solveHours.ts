import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";

export type HourBucket = { hour: number; count: number; mean: number | null };
export type SolveHours = { buckets: HourBucket[]; busiest: number | null; fastest: number | null };

/** Ít nhất chừng này lượt hợp lệ trong một giờ thì mới xét giờ đó có nhanh nhất không. */
export const HOUR_MIN_SOLVES = 5;

/** Số lượt và thời gian trung bình theo từng giờ trong ngày (giờ của máy). */
export function solveHours(entries: readonly SolveHistoryEntry[]): SolveHours {
  const sums = Array.from({ length: 24 }, () => ({ count: 0, valid: 0, total: 0 }));
  for (const entry of entries) {
    const bucket = sums[new Date(entry.createdAt).getHours()];
    if (!bucket) continue;
    bucket.count += 1;
    const value = effectiveTime(entry);
    if (value !== null) {
      bucket.valid += 1;
      bucket.total += value;
    }
  }
  const buckets = sums.map((sum, hour) => ({ hour, count: sum.count, mean: sum.valid ? sum.total / sum.valid : null }));
  let busiest: number | null = null;
  let fastest: number | null = null;
  for (const [hour, sum] of sums.entries()) {
    if (sum.count && (busiest === null || sum.count > sums[busiest].count)) busiest = hour;
    const mean = buckets[hour].mean;
    if (sum.valid >= HOUR_MIN_SOLVES && mean !== null && (fastest === null || mean < (buckets[fastest].mean ?? Number.POSITIVE_INFINITY))) fastest = hour;
  }
  return { buckets, busiest, fastest };
}
