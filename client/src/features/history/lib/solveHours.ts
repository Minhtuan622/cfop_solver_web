import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";

export type HourBucket = { hour: number; count: number; mean: number | null };
export type SolveHours = { buckets: HourBucket[]; busiest: number | null; fastest: number | null };

/** Ít nhất chừng này lượt hợp lệ trong một giờ thì mới xét giờ đó có nhanh nhất không. */
export const HOUR_MIN_SOLVES = 5;

/** Số lượt và thời gian trung bình theo từng giờ trong ngày (giờ của máy). */
export function solveHours(entries: readonly SolveHistoryEntry[], now = Date.now()): SolveHours {
  const sums = Array.from({ length: 24 }, () => ({ count: 0, valid: 0, total: 0 }));
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const events = new Set<string>();
  for (const entry of entries) {
    if (!entry.id || deleted.has(entry.id) || seen.has(entry.id) ||
        !Number.isFinite(now) || !Number.isFinite(entry.createdAt) || entry.createdAt > now ||
        !Number.isFinite(entry.elapsedMs) || entry.elapsedMs > Number.MAX_SAFE_INTEGER / 8 ||
        !(entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) ||
        (entry.penalty !== "none" && entry.penalty !== "+2" && entry.penalty !== "DNF")) continue;
    const bucket = sums[new Date(entry.createdAt).getHours()];
    if (!bucket) continue;
    seen.add(entry.id);
    const event = normalizeTimerEventId(entry.eventId);
    events.add(event);
    // Keep genuine failed and scored-event attempts in the activity chart.
    // Moves/points (and legacy records of those events) are not solve times.
    bucket.count += 1;
    if (event === "333fm" || event === "333mbf" || entry.fmc || entry.multiBlind) continue;
    const value = effectiveTime(entry);
    if (value !== null) {
      bucket.valid += 1;
      bucket.total += value;
    }
  }
  // History already selects one event for speed statistics; never mix raw
  // times across events even if a caller passes an unscoped collection.
  const comparable = events.size === 1;
  const buckets = sums.map((sum, hour) => ({ hour, count: sum.count, mean: comparable && sum.valid ? sum.total / sum.valid : null }));
  let busiest: number | null = null;
  let fastest: number | null = null;
  for (const [hour, sum] of sums.entries()) {
    if (sum.count && (busiest === null || sum.count > sums[busiest].count)) busiest = hour;
    const mean = buckets[hour].mean;
    if (sum.valid >= HOUR_MIN_SOLVES && mean !== null && (fastest === null || mean < (buckets[fastest].mean ?? Number.POSITIVE_INFINITY))) fastest = hour;
  }
  return { buckets, busiest, fastest };
}
