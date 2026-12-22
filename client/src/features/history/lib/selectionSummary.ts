import { effectiveTime, isFmcEntry, type SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";

/** Trung bình cộng và lượt tốt nhất của các lượt đang chọn. null khi không so được: dưới 2 lượt, trộn nhiều loại Rubik, FMC, nhiều khối BLD hoặc toàn DNF. */
export function selectionSummary(entries: readonly SolveHistoryEntry[]): { mean: number; best: number; dnf: number } | null {
  if (entries.length < 2 || entries.some(entry => isFmcEntry(entry) || entry.multiBlind)) return null;
  if (new Set(entries.map(entry => normalizeTimerEventId(entry.eventId))).size > 1) return null;
  const times = entries.map(effectiveTime).filter((value): value is number => value !== null);
  if (!times.length) return null;
  return {
    mean: times.reduce((sum, value) => sum + value, 0) / times.length,
    best: times.reduce((low, value) => Math.min(low, value), Infinity),
    dnf: entries.length - times.length,
  };
}
