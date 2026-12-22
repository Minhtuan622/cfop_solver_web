import { readStoredValue, writeStoredValue } from "./browserStorage";
import { isFmcEntry, type SolveHistoryEntry } from "./solveHistory";
import { DEFAULT_TIMER_EVENT, normalizeTimerEventId, type TimerEventId } from "./timerEvents";

/** Loại Rubik đang xem số liệu ở Trang chủ và Hồ sơ, riêng cho từng máy. */
const KEY = "cfop-stats-event-v1";

/** Các loại Rubik có lượt bấm giờ, nhiều lượt nhất đứng trước. FMC và nhiều khối BLD không tính bằng thời gian nên bỏ qua. */
export function statsEvents(entries: readonly SolveHistoryEntry[]): TimerEventId[] {
  const counts = new Map<TimerEventId, number>();
  for (const entry of entries) {
    if (isFmcEntry(entry) || entry.multiBlind) continue;
    const event = normalizeTimerEventId(entry.eventId);
    counts.set(event, (counts.get(event) ?? 0) + 1);
  }
  return Array.from(counts.keys()).sort((left, right) => (counts.get(right) ?? 0) - (counts.get(left) ?? 0));
}

/** Loại đã chọn lần trước nếu còn lượt; không thì 3x3; chưa giải 3x3 thì loại giải nhiều nhất. */
export function pickStatsEvent(events: readonly TimerEventId[], stored: string | null = readStoredValue(KEY)): TimerEventId {
  const chosen = events.find(event => event === stored);
  if (chosen) return chosen;
  return events.includes(DEFAULT_TIMER_EVENT) || !events.length ? DEFAULT_TIMER_EVENT : events[0];
}

export function writeStatsEvent(event: TimerEventId) {
  writeStoredValue(KEY, event);
}
