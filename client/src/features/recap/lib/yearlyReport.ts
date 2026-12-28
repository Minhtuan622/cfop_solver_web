import { dayKey } from "@/features/timer/lib/dailyDigest";
import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { isPracticeSessionId, practiceSessionIds } from "@shared/personalBests";
import { isTimerEventId, TIMER_EVENT_IDS, type TimerEventId } from "@shared/timerEvents";
import { toCentis } from "@shared/wcaAverage";

export const YEAR_REPORT_MIN_MEDIAN = 10;
type Period = { from: number; to: number };

export type YearReportStats = {
  period: Period;
  attempts: number;
  valid: number;
  dnf: number;
  plusTwo: number;
  activeDays: number;
  bestMs: number | null;
  medianMs: number | null;
};
export type YearReport = {
  year: number;
  eventId: TimerEventId;
  sessionScope: "default" | "named_normal";
  partial: boolean;
  current: YearReportStats;
  previous: YearReportStats;
};

export function isYearReportTimedEvent(eventId: unknown): eventId is TimerEventId {
  return isTimerEventId(eventId) && eventId !== "333fm" && eventId !== "333mbf";
}

export function yearReportSessions(sessions: readonly SolveSession[], eventId: TimerEventId) {
  const practice = practiceSessionIds(sessions);
  return sessions.filter(session => session.id !== DEFAULT_SESSION_ID &&
    session.eventId === eventId && session.kind === "normal" &&
    session.deletedAt === undefined && !isPracticeSessionId(session.id, practice));
}

export function yearReportYears(entries: readonly SolveHistoryEntry[], now = Date.now()) {
  const currentYear = new Date(now).getFullYear();
  if (!Number.isFinite(currentYear)) return [];
  const years = new Set([currentYear, currentYear - 1]);
  for (const entry of entries) {
    if (entry.deletedAt !== undefined || !Number.isFinite(entry.createdAt) || entry.createdAt > now) continue;
    const year = new Date(entry.createdAt).getFullYear();
    if (year >= 1000 && year <= currentYear) years.add(year);
  }
  return [...years].sort((a, b) => b - a);
}

/** Local Jan 1 boundaries, with an exclusive end.
 * For the ongoing year, compare the same elapsed milliseconds from prior Jan 1,
 * capped at that year's end. Leap years / DST may change its calendar end date.
 * Completed years compare two complete calendar years (not a fixed 365 days).
 */
export function yearReportPeriods(year: number, now = Date.now()) {
  const currentYear = new Date(now).getFullYear();
  if (!Number.isInteger(year) || !Number.isFinite(currentYear) || year < 1000 || year > currentYear) return null;
  const from = new Date(year, 0, 1).getTime();
  const following = new Date(year + 1, 0, 1).getTime();
  const previousFrom = new Date(year - 1, 0, 1).getTime();
  const partial = year === currentYear;
  const to = partial ? Math.min(now + 1, following) : following;
  const previousTo = partial ? Math.min(from, previousFrom + (to - from)) : from;
  return { partial, current: { from, to }, previous: { from: previousFrom, to: previousTo } };
}

// Same legacy case-tag safety rule used by the full-solve coaching and Ao5
// estimates; old drills without practice metadata are not full timed solves.
const CASE_TAG = /^(?:F2L-\d{2}(?:-(?:FL|BR|BL))?|OLL-\d{2}|PLL-(?:Aa|Ab|[EFHYTVZ]|Ga|Gb|Gc|Gd|Ja|Jb|Na|Nb|Ra|Rb|Ua|Ub)|COLL-(?:AS|Sune|Pi|[LUTH])-\d+|OLLCP-\d{2}-\d+|ZBLL[A-Z]+-\d+|1LLL-\d{2}-\d+)$/i;

export function isYearReportScopeEntry(entry: SolveHistoryEntry, eventId: TimerEventId, sessionId: string) {
  return (entry.eventId ?? "333") === eventId &&
    (entry.sessionId ?? DEFAULT_SESSION_ID) === sessionId &&
    entry.inputKind === "scramble" && entry.source !== "video" && !entry.fmc && !entry.multiBlind &&
    !entry.tags.some(tag => CASE_TAG.test(tag)) &&
    Number.isFinite(entry.createdAt) && Number.isFinite(entry.elapsedMs) &&
    entry.elapsedMs <= Number.MAX_SAFE_INTEGER / 8 &&
    (entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) &&
    (entry.penalty === "none" || entry.penalty === "+2" || entry.penalty === "DNF");
}

function summarize(entries: readonly SolveHistoryEntry[], period: Period): YearReportStats {
  const valid: number[] = [];
  const activeDays = new Set<string>();
  let attempts = 0;
  let plusTwo = 0;
  for (const entry of entries) {
    if (entry.createdAt < period.from || entry.createdAt >= period.to) continue;
    attempts += 1;
    activeDays.add(dayKey(entry.createdAt));
    if (entry.penalty === "+2") plusTwo += 1;
    const time = effectiveTime(entry);
    if (time !== null) valid.push(toCentis(time) * 10);
  }
  valid.sort((a, b) => a - b);
  const mid = Math.floor(valid.length / 2);
  const medianMs = valid.length < YEAR_REPORT_MIN_MEDIAN ? null : valid.length % 2
    ? valid[mid]
    : (valid[mid - 1] + valid[mid]) / 2;
  return {
    period, attempts, valid: valid.length, dnf: attempts - valid.length, plusTwo,
    activeDays: activeDays.size, bestMs: valid[0] ?? null, medianMs,
  };
}

/** Read-only summary of one timed event and one explicitly known normal session.
 * DNF (including inspection DNF with zero elapsed) remains in attempt/day counts,
 * +2-adjusted results use WCA centisecond precision, no raw cross-event mixing.
 */
export function buildYearReport(
  entries: readonly SolveHistoryEntry[], sessions: readonly SolveSession[], year: number,
  eventId: TimerEventId, sessionId: string, now = Date.now(),
): YearReport | null {
  const periods = yearReportPeriods(year, now);
  if (!periods || !isYearReportTimedEvent(eventId) ||
      (sessionId !== DEFAULT_SESSION_ID && !yearReportSessions(sessions, eventId).some(session => session.id === sessionId))) return null;
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const scoped: SolveHistoryEntry[] = [];
  for (const entry of entries) {
    if (!entry.id || seen.has(entry.id) || deleted.has(entry.id) || !isYearReportScopeEntry(entry, eventId, sessionId)) continue;
    if (entry.createdAt < periods.previous.from || entry.createdAt >= periods.current.to) continue;
    seen.add(entry.id);
    scoped.push(entry);
  }
  return {
    year, eventId, sessionScope: sessionId === DEFAULT_SESSION_ID ? "default" : "named_normal",
    partial: periods.partial,
    current: summarize(scoped, periods.current),
    previous: summarize(scoped, periods.previous),
  };
}

/** Relative median change against each event's own prior sample. Reuse the
 * annual report's exact local period and eligibility rules; never mix events
 * or named sessions. Only include events with actual recorded attempts.
 */
export function buildEventYearProgress(
  entries: readonly SolveHistoryEntry[], year: number, now = Date.now(),
) {
  return TIMER_EVENT_IDS.flatMap(eventId => {
    if (!isYearReportTimedEvent(eventId)) return [];
    const report = buildYearReport(entries, [], year, eventId, DEFAULT_SESSION_ID, now);
    if (!report || !(report.current.attempts || report.previous.attempts)) return [];
    const { current, previous } = report;
    const medianChangePercent = current.medianMs !== null && current.medianMs > 0 &&
      previous.medianMs !== null && previous.medianMs > 0
      ? Math.round((current.medianMs / previous.medianMs - 1) * 100)
      : null;
    return [{ eventId, current, previous, medianChangePercent }];
  });
}

const csvHeaders = [
  "period", "year", "event", "session_scope", "comparison", "local_timezone",
  "start_utc_inclusive", "end_utc_exclusive", "attempts", "valid",
  "dnf", "plus2", "active_days", "best_ms", "median_ms",
] as const;

// Quote every field and protect spreadsheet formula prefixes, including future
// callers' timezone strings. Export only aggregated metrics and a generic
// session scope; never export IDs, session names, notes or scrambles.
function csvCell(value: string | number | null) {
  let text = value === null ? "" : String(value);
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function yearReportCsv(report: YearReport, timezone: string) {
  const row = (label: string, year: number, stats: YearReportStats) => [
    label, year, report.eventId, report.sessionScope, report.partial ? "equal_elapsed_to_date" : "full_calendar_year",
    timezone, new Date(stats.period.from).toISOString(), new Date(stats.period.to).toISOString(),
    stats.attempts, stats.valid, stats.dnf, stats.plusTwo, stats.activeDays, stats.bestMs, stats.medianMs,
  ];
  return [csvHeaders, row("selected", report.year, report.current), row("previous", report.year - 1, report.previous)]
    .map(values => values.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
