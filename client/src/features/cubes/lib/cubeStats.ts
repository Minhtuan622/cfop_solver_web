/** Ao và PB của từng con khối, tính từ lịch sử bấm giờ. */
import { dayKey } from "@/features/timer/lib/dailyDigest";
import { cubePuzzleOf, type Cube } from "@/lib/cubes";
import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { competitiveEntries, type SolveSession } from "@/lib/solveSessions";
import { bestRollingAverage, meanOfThree, rollingAverage } from "@/lib/timerRecords";
import { normalizeTimerEventId, TIMER_EVENTS, usesMeanOfThree, type TimerEventId } from "@/lib/timerEvents";

export type CubeAverage = {
  key: "mo3" | "ao5" | "ao12";
  /** Trung bình của các lượt mới nhất: undefined khi chưa đủ lượt, null là DNF. */
  current: number | null | undefined;
  best: number | undefined;
};
export type CubeEventStats = { eventId: TimerEventId; count: number; single: number | undefined; averages: CubeAverage[] };

function averageOf(entries: SolveHistoryEntry[], key: CubeAverage["key"]): CubeAverage {
  if (key === "mo3") {
    let best: number | undefined;
    for (let start = 0; start + 3 <= entries.length; start += 1) {
      const value = meanOfThree(entries.slice(start, start + 3));
      if (value !== null && value !== undefined && (best === undefined || value < best)) best = value;
    }
    return { key, current: meanOfThree(entries.slice(0, 3)), best };
  }
  const size = key === "ao5" ? 5 : 12;
  return { key, current: entries.length >= size ? rollingAverage(entries.slice(0, size)) : undefined, best: bestRollingAverage(entries, size) };
}

/** Số liệu theo từng nội dung (không trộn 3x3 với 3x3 OH). Phiên luyện không tính. */
export function cubeStats(cube: Cube, entries: readonly SolveHistoryEntry[], sessions: readonly SolveSession[]): CubeEventStats[] {
  const mine = competitiveEntries(entries, sessions)
    .filter(entry => entry.cubeId === cube.id && cubePuzzleOf(normalizeTimerEventId(entry.eventId)) === cube.puzzle)
    .sort((left, right) => right.createdAt - left.createdAt);
  return TIMER_EVENTS.flatMap(event => {
    const list = mine.filter(entry => normalizeTimerEventId(entry.eventId) === event.id);
    if (!list.length) return [];
    let single: number | undefined;
    for (const entry of list) {
      const value = effectiveTime(entry);
      if (value !== null && (single === undefined || value < single)) single = value;
    }
    const keys: CubeAverage["key"][] = usesMeanOfThree(event.id) ? ["mo3", "ao5"] : ["ao5", "ao12"];
    return [{ eventId: event.id, count: list.length, single, averages: keys.map(key => averageOf(list, key)) }];
  });
}

/** Số ngày từ ngày ghi (YYYY-MM-DD) tới hôm nay, theo giờ máy. */
export function daysSince(day: string, now = Date.now()) {
  const at = (value: string) => {
    const [year, month, date] = value.split("-").map(Number) as [number, number, number];
    return Date.UTC(year, month - 1, date);
  };
  return Math.max(0, Math.round((at(dayKey(now)) - at(day)) / 86_400_000));
}

/** Số lượt đã giải bằng con này kể từ ngày đó (tính cả ngày đó). */
export const solvesSince = (cubeId: string, day: string, entries: readonly SolveHistoryEntry[]) =>
  entries.filter(entry => entry.cubeId === cubeId && dayKey(entry.createdAt) >= day).length;
