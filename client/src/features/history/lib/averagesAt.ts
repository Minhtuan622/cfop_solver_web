import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { rollingAverage } from "@/lib/timerRecords";

export type AveragesAt = { ao5: number | null | undefined; ao12: number | null | undefined };

/**
 * Ao5 và Ao12 kết thúc ở đúng lượt này, tính trên các lượt cùng loại Rubik theo thứ tự thời gian.
 * undefined là chưa đủ lượt, null là DNF. FMC và nhiều khối bịt mắt không có trung bình kiểu này.
 */
export function averagesAt(entries: readonly SolveHistoryEntry[], item: SolveHistoryEntry): AveragesAt | null {
  if (item.fmc || item.multiBlind) return null;
  const event = normalizeTimerEventId(item.eventId);
  const ordered = entries
    .filter(entry => !entry.fmc && !entry.multiBlind && normalizeTimerEventId(entry.eventId) === event)
    .sort((left, right) => left.createdAt - right.createdAt);
  const index = ordered.findIndex(entry => entry.id === item.id);
  if (index < 0) return null;
  const windowAt = (size: number) => (index + 1 >= size ? rollingAverage(ordered.slice(index + 1 - size, index + 1)) : undefined);
  return { ao5: windowAt(5), ao12: windowAt(12) };
}
