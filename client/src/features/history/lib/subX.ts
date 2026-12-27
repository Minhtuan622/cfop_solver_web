import { DEFAULT_TIMER_EVENT, isTimerEventId } from "@shared/timerEvents";
import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";

/** Số lượt mỗi cửa sổ khi tính tỉ lệ sub-X. */
export const SUBX_WINDOW = 100;

export type SubXWindow = { under: number; total: number };
export type SubXStats = { target: number; recent: SubXWindow; previous: SubXWindow | null; allUnder: number };

/** Retain attempted timed results only. History already chooses one
 * event; direct callers must not mix unlike events or score units. */
function observedSubXAttempts(entries: readonly SolveHistoryEntry[], now: number): SolveHistoryEntry[] | null {
  if (!Number.isFinite(now)) return null;
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const rows: SolveHistoryEntry[] = [];
  const events = new Set<string>();
  for (const entry of entries) {
    if (!entry.id || deleted.has(entry.id) || seen.has(entry.id) ||
        !Number.isFinite(entry.createdAt) || entry.createdAt > now ||
        !Number.isFinite(entry.elapsedMs) || entry.elapsedMs > Number.MAX_SAFE_INTEGER / 8 ||
        !(entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) ||
        (entry.penalty !== "none" && entry.penalty !== "+2" && entry.penalty !== "DNF")) continue;
    const event = entry.eventId ?? DEFAULT_TIMER_EVENT;
    if (!isTimerEventId(event) || event === "333fm" || event === "333mbf" || entry.fmc || entry.multiBlind) return null;
    events.add(event);
    if (events.size > 1) return null;
    seen.add(entry.id);
    rows.push(entry);
  }
  return rows;
}

/** Mốc mặc định: số giây nguyên ngay dưới trung bình của 100 lượt gần nhất (trung bình 13.67 thì là sub-13). */
export function defaultSubXTarget(entries: readonly SolveHistoryEntry[], now = Date.now()): number | null {
  const attempts = observedSubXAttempts(entries, now);
  if (!attempts) return null;
  const times: number[] = [];
  for (const entry of attempts) {
    const time = effectiveTime(entry);
    if (time !== null) times.push(time);
    if (times.length >= SUBX_WINDOW) break;
  }
  if (!times.length) return null;
  const mean = times.reduce((sum, value) => sum + value, 0) / times.length;
  return Math.max(1, Math.floor(mean / 1000));
}

function windowOf(entries: readonly SolveHistoryEntry[], limitMs: number): SubXWindow {
  let under = 0;
  for (const entry of entries) {
    const time = effectiveTime(entry);
    if (time !== null && time < limitMs) under += 1;
  }
  return { under, total: entries.length };
}

/** entries xếp mới nhất trước. DNF tính vào số lượt nhưng không bao giờ là sub-X. */
export function subXStats(entries: readonly SolveHistoryEntry[], targetSeconds: number, now = Date.now()): SubXStats | null {
  const attempts = observedSubXAttempts(entries, now);
  if (!attempts) return null;
  const limitMs = targetSeconds * 1000;
  const previous = attempts.slice(SUBX_WINDOW, SUBX_WINDOW * 2);
  return {
    target: targetSeconds,
    recent: windowOf(attempts.slice(0, SUBX_WINDOW), limitMs),
    previous: previous.length >= SUBX_WINDOW / 2 ? windowOf(previous, limitMs) : null,
    allUnder: windowOf(attempts, limitMs).under,
  };
}

export const percent = ({ under, total }: SubXWindow) => (total ? Math.round((under / total) * 100) : 0);
