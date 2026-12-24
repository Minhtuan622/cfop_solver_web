/** Số liệu tổng kết một năm, tính từ lịch sử bấm giờ và ngày ôn công thức có trên máy. */
import { dayKey } from "@/features/timer/lib/dailyDigest";
import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { pickStatsEvent, statsEvents } from "@/lib/statsEvent";
import { bestRollingAverage } from "@/lib/timerRecords";
import { normalizeTimerEventId, type TimerEventId } from "@/lib/timerEvents";

/** Tháng 1 vẫn xem tổng kết của năm vừa qua. */
export const recapYear = (now: Date) => now.getFullYear() - (now.getMonth() === 0 ? 1 : 0);

export type Recap = {
  year: number;
  solves: number;
  days: number;
  streak: number;
  event: TimerEventId;
  single: number | null;
  ao5: number | null;
};

/** Chuỗi ngày liền nhau dài nhất; `days` dạng YYYY-MM-DD như `dayKey`. */
export function longestStreak(days: Iterable<string>): number {
  const set = new Set(days);
  let longest = 0;
  for (const day of set) {
    const [year, month, date] = day.split("-").map(Number) as [number, number, number];
    // Giữa trưa để cộng trừ ngày không lệch khi đổi giờ mùa hè.
    const at = new Date(year, month - 1, date - 1, 12);
    if (set.has(dayKey(at.getTime()))) continue;
    let run = 0;
    at.setDate(at.getDate() + 1);
    while (set.has(dayKey(at.getTime()))) {
      run += 1;
      at.setDate(at.getDate() + 1);
    }
    longest = Math.max(longest, run);
  }
  return longest;
}

export function buildRecap(entries: readonly SolveHistoryEntry[], reviewDays: readonly string[], year: number): Recap {
  const inYear = entries.filter(entry => new Date(entry.createdAt).getFullYear() === year);
  const days = new Set([
    ...inYear.map(entry => dayKey(entry.createdAt)),
    ...reviewDays.filter(day => day.startsWith(`${year}-`)),
  ]);
  const event = pickStatsEvent(statsEvents(inYear), null);
  const ofEvent = inYear.filter(entry => normalizeTimerEventId(entry.eventId) === event);
  const times = ofEvent.map(effectiveTime).filter((value): value is number => value !== null);
  return {
    year,
    solves: inYear.length,
    days: days.size,
    streak: longestStreak(days),
    event,
    single: times.length ? Math.min(...times) : null,
    // Lịch sử xếp mới trước; Ao5 trượt tính theo thứ tự thời gian.
    ao5: bestRollingAverage([...ofEvent].sort((a, b) => a.createdAt - b.createdAt), 5) ?? null,
  };
}
