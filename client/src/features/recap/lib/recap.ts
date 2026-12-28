/** Số liệu tổng kết một năm, tính từ lịch sử bấm giờ và ngày ôn công thức có trên máy. */
import { dayKey } from "@/features/timer/lib/dailyDigest";
import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { pickStatsEvent, statsEvents } from "@/lib/statsEvent";
import { bestRollingAverage } from "@/lib/timerRecords";
import type { TimerEventId } from "@/lib/timerEvents";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { isYearReportScopeEntry, isYearReportTimedEvent, yearReportSessions } from "./yearlyReport";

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

export function buildRecap(entries: readonly SolveHistoryEntry[], reviewDays: readonly string[], year: number, sessions: readonly SolveSession[] = []): Recap {
  const inYear = entries.filter(entry => new Date(entry.createdAt).getFullYear() === year);
  const days = new Set([
    ...inYear.map(entry => dayKey(entry.createdAt)),
    ...reviewDays.filter(day => day.startsWith(`${year}-`)),
  ]);
  // Activity totals (including case drills and review days) are distinct from
  // comparable full-solve records. Match the annual report's eligibility rules.
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const normalSessions = new Map<TimerEventId, Set<string>>();
  const eligible = inYear.filter(entry => {
    const eventId = entry.eventId ?? "333";
    const sessionId = entry.sessionId ?? DEFAULT_SESSION_ID;
    if (!entry.id || deleted.has(entry.id) || seen.has(entry.id) || !isYearReportTimedEvent(eventId) ||
        !isYearReportScopeEntry(entry, eventId, sessionId)) return false;
    if (!normalSessions.has(eventId)) {
      normalSessions.set(eventId, new Set(yearReportSessions(sessions, eventId).map(session => session.id)));
    }
    if (sessionId !== DEFAULT_SESSION_ID && !normalSessions.get(eventId)!.has(sessionId)) return false;
    seen.add(entry.id);
    return true;
  });
  const event = pickStatsEvent(statsEvents(eligible), null);
  const ofEvent = eligible.filter(entry => (entry.eventId ?? "333") === event);
  const times = ofEvent.map(effectiveTime).filter((value): value is number => value !== null);
  // A best single may come from any normal session, but five consecutive
  // attempts for an Ao5 must belong to the same session, just as in Timer.
  const bySession = new Map<string, SolveHistoryEntry[]>();
  for (const entry of ofEvent) {
    const sessionId = entry.sessionId ?? DEFAULT_SESSION_ID;
    const list = bySession.get(sessionId) ?? [];
    list.push(entry);
    bySession.set(sessionId, list);
  }
  let ao5: number | null = null;
  for (const list of bySession.values()) {
    const candidate = bestRollingAverage(list.sort((a, b) => a.createdAt - b.createdAt), 5);
    if (candidate !== undefined && (ao5 === null || candidate < ao5)) ao5 = candidate;
  }
  return {
    year,
    solves: inYear.length,
    days: days.size,
    streak: longestStreak(days),
    event,
    single: times.length ? Math.min(...times) : null,
    ao5,
  };
}
