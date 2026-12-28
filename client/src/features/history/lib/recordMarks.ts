import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { averagesByEntry, type AveragesAt } from "./averagesAt";

export type RecordMark = "single" | "ao5" | "ao12";

export const RECORD_MARK_LABEL: Record<RecordMark, "history.mark.single" | "history.mark.ao5" | "history.mark.ao12"> = {
  single: "history.mark.single",
  ao5: "history.mark.ao5",
  ao12: "history.mark.ao12",
};

/**
 * Lượt nào từng là kỷ lục lúc giải: single nhanh nhất tới lúc đó, hoặc lượt cuối của một ao5 hay ao12 nhanh nhất tới lúc đó.
 * Tính riêng từng loại Rubik và trên cả lịch sử, để lọc danh sách không làm đổi nhãn. Bỏ qua FMC và nhiều khối bịt mắt.
 */
export function recordMarks(
  entries: readonly SolveHistoryEntry[],
  historicalAverages: ReadonlyMap<string, AveragesAt> = averagesByEntry(entries)
): Map<string, RecordMark[]> {
  const byEvent = new Map<string, SolveHistoryEntry[]>();
  for (const entry of entries) {
    if (entry.multiBlind || entry.fmc) continue;
    const event = normalizeTimerEventId(entry.eventId);
    const list = byEvent.get(event) ?? [];
    list.push(entry);
    byEvent.set(event, list);
  }
  // Use the same stored-session windows as solve detail and CSV. A record
  // can improve across sessions, but it must be an actual average from one.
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
    for (const mark of ["ao5", "ao12"] as const) {
      let bestAverage = Number.POSITIVE_INFINITY;
      for (const entry of ordered) {
        const value = historicalAverages.get(entry.id)?.[mark];
        if (value !== undefined && value !== null && value < bestAverage) {
          bestAverage = value;
          add(entry.id, mark);
        }
      }
    }
  }
  return marks;
}
