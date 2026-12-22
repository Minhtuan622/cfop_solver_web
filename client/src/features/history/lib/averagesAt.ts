import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { rollingAverage, slidingAverages } from "@/lib/timerRecords";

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

/** Như averagesAt nhưng cho mọi lượt một lần (xuất file cả chục nghìn lượt). Lượt không có trung bình thì không có trong map. */
export function averagesByEntry(entries: readonly SolveHistoryEntry[]): Map<string, AveragesAt> {
  const byEvent = new Map<string, SolveHistoryEntry[]>();
  for (const entry of entries) {
    if (entry.fmc || entry.multiBlind) continue;
    const event = normalizeTimerEventId(entry.eventId);
    const list = byEvent.get(event);
    if (list) list.push(entry);
    else byEvent.set(event, [entry]);
  }
  const result = new Map<string, AveragesAt>();
  for (const list of byEvent.values()) {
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
