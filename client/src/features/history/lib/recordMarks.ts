import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { slidingAverages } from "@/lib/timerRecords";

export type RecordMark = "single" | "ao5";

/**
 * Lượt nào từng là kỷ lục lúc giải: single nhanh nhất tới lúc đó, hoặc lượt cuối của một ao5 nhanh nhất tới lúc đó.
 * Tính riêng từng loại Rubik và trên cả lịch sử, để lọc danh sách không làm đổi nhãn. Bỏ qua FMC và nhiều khối bịt mắt.
 */
export function recordMarks(entries: readonly SolveHistoryEntry[]): Map<string, RecordMark[]> {
  const byEvent = new Map<string, SolveHistoryEntry[]>();
  for (const entry of entries) {
    if (entry.multiBlind || entry.fmc) continue;
    const event = normalizeTimerEventId(entry.eventId);
    const list = byEvent.get(event) ?? [];
    list.push(entry);
    byEvent.set(event, list);
  }
  const marks = new Map<string, RecordMark[]>();
  const add = (id: string, mark: RecordMark) => marks.set(id, [...(marks.get(id) ?? []), mark]);
  for (const list of byEvent.values()) {
    const ordered = [...list].sort((a, b) => a.createdAt - b.createdAt);
    const values = ordered.map(effectiveTime);
    let bestSingle = Number.POSITIVE_INFINITY;
    values.forEach((value, index) => {
      if (value !== null && value < bestSingle) {
        bestSingle = value;
        add(ordered[index].id, "single");
      }
    });
    let bestAverage = Number.POSITIVE_INFINITY;
    slidingAverages(values, 5).forEach((value, start) => {
      if (value !== null && value < bestAverage) {
        bestAverage = value;
        add(ordered[start + 4].id, "ao5");
      }
    });
  }
  return marks;
}
