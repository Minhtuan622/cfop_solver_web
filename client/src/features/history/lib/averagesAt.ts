import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID } from "@/lib/solveSessions";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { rollingAverage, slidingAverages } from "@/lib/timerRecords";

export type AveragesAt = { ao5: number | null | undefined; ao12: number | null | undefined };

/** Historical windows use the stored session identity, not UI fallback for
 * unknown/deleted sessions. Otherwise a delayed sync or a practice drill can
 * silently change a different session's previously recorded average.
 */
function cohortKey(entry: SolveHistoryEntry): string | null {
  const event = normalizeTimerEventId(entry.eventId);
  if (entry.fmc || entry.multiBlind || event === "333fm" || event === "333mbf") return null;
  return JSON.stringify([event, entry.sessionId ?? DEFAULT_SESSION_ID]);
}

function eligibleRows(entries: readonly SolveHistoryEntry[]) {
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  return entries.filter(entry => {
    if (!entry.id || deleted.has(entry.id) || seen.has(entry.id) ||
      !Number.isFinite(entry.createdAt) || !Number.isFinite(entry.elapsedMs) ||
      entry.elapsedMs > Number.MAX_SAFE_INTEGER / 8 ||
      !(entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) ||
      (entry.penalty !== "none" && entry.penalty !== "+2" && entry.penalty !== "DNF") ||
      cohortKey(entry) === null) return false;
    seen.add(entry.id);
    return true;
  });
}

/**
 * Ao5 và Ao12 kết thúc ở đúng lượt này, tính riêng từng nội dung và phiên đã lưu.
 * undefined là chưa đủ lượt, null là DNF. FMC và nhiều khối bịt mắt không có trung bình kiểu này.
 */
export function averagesAt(entries: readonly SolveHistoryEntry[], item: SolveHistoryEntry): AveragesAt | null {
  const key = cohortKey(item);
  if (key === null) return null;
  const ordered = eligibleRows(entries)
    .filter(entry => cohortKey(entry) === key)
    .sort((left, right) => left.createdAt - right.createdAt);
  const index = ordered.findIndex(entry => entry.id === item.id);
  if (index < 0) return null;
  const windowAt = (size: number) => (index + 1 >= size ? rollingAverage(ordered.slice(index + 1 - size, index + 1)) : undefined);
  return { ao5: windowAt(5), ao12: windowAt(12) };
}

/** Same exact historical session windows as averagesAt, evaluated in bulk for CSV. */
export function averagesByEntry(entries: readonly SolveHistoryEntry[]): Map<string, AveragesAt> {
  const byCohort = new Map<string, SolveHistoryEntry[]>();
  for (const entry of eligibleRows(entries)) {
    const key = cohortKey(entry)!;
    const list = byCohort.get(key);
    if (list) list.push(entry);
    else byCohort.set(key, [entry]);
  }
  const result = new Map<string, AveragesAt>();
  for (const list of byCohort.values()) {
    const ordered = list.sort((left, right) => left.createdAt - right.createdAt);
    const values = ordered.map(effectiveTime);
    const ao5 = slidingAverages(values, 5);
    const ao12 = slidingAverages(values, 12);
    ordered.forEach((entry, index) => result.set(entry.id, { ao5: ao5[index - 4], ao12: ao12[index - 11] }));
  }
  return result;
}

/** Lượt này kém PB đơn cùng loại Rubik bao nhiêu ms (0 là chính PB). null khi không so được. */
export function behindBest(entries: readonly SolveHistoryEntry[], item: SolveHistoryEntry): number | null {
  const time = effectiveTime(item);
  if (time === null || item.fmc || item.multiBlind) return null;
  const event = normalizeTimerEventId(item.eventId);
  let best = time;
  for (const entry of entries) {
    if (entry.fmc || entry.multiBlind || normalizeTimerEventId(entry.eventId) !== event) continue;
    const other = effectiveTime(entry);
    if (other !== null && other < best) best = other;
  }
  // Cắt về phần trăm giây như số đang hiện, để không ra "chậm hơn 0.00".
  return (Math.floor(time / 10) - Math.floor(best / 10)) * 10;
}
