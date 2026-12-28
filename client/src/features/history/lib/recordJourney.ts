import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID } from "@/lib/solveSessions";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { toCentis, wcaAverage } from "@shared/wcaAverage";

export type RecordStep = { time: number; value: number; gain: number | null };
export type RecordJourney = { single: RecordStep[]; ao5: RecordStep[] };

function push(steps: RecordStep[], time: number, value: number) {
  const before = steps.at(-1)?.value;
  if (before !== undefined && value >= before) return;
  steps.push({ time, value, gain: before === undefined ? null : before - value });
}

/** Các lần phá kỷ lục single và ao5 theo thời gian. Chỉ tính khi các lượt cùng một loại Rubik (không phải FMC hay nhiều khối bịt mắt). */
export function recordJourney(entries: readonly SolveHistoryEntry[], now = Date.now()): RecordJourney | null {
  // A tombstone wins even if a duplicate live copy is still present.
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const usable = entries.filter(entry => {
    const event = normalizeTimerEventId(entry.eventId);
    if (!entry.id || deleted.has(entry.id) || seen.has(entry.id) ||
      event === "333fm" || event === "333mbf" || entry.multiBlind || entry.fmc ||
      !Number.isFinite(entry.createdAt) || entry.createdAt > now ||
      !Number.isFinite(entry.elapsedMs) || entry.elapsedMs > Number.MAX_SAFE_INTEGER / 8 ||
      !(entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) ||
      (entry.penalty !== "none" && entry.penalty !== "+2" && entry.penalty !== "DNF")) return false;
    const value = effectiveTime(entry);
    if (value !== null && toCentis(value) === 0) return false;
    seen.add(entry.id);
    return true;
  });
  if (!usable.length) return null;
  const events = new Set(usable.map(entry => normalizeTimerEventId(entry.eventId)));
  if (events.size !== 1) return null;
  const ordered = [...usable].sort((a, b) => a.createdAt - b.createdAt);
  const single: RecordStep[] = [];
  const average: RecordStep[] = [];
  // Compare records globally across the selected event, but form each Ao5
  // from consecutive attempts in one *stored* session. Unknown/deleted session
  // IDs stay distinct; legacy undefined and explicit default share a cohort.
  const sessionWindows = new Map<string, (number | null)[]>();
  for (const entry of ordered) {
    const value = effectiveTime(entry);
    // Same recorded precision as Timer; sub-centisecond differences do not
    // constitute a new single record.
    if (value !== null) push(single, entry.createdAt, toCentis(value) * 10);
    const sessionId = entry.sessionId ?? DEFAULT_SESSION_ID;
    const window = sessionWindows.get(sessionId) ?? [];
    if (!sessionWindows.has(sessionId)) sessionWindows.set(sessionId, window);
    window.push(value);
    if (window.length > 5) window.shift();
    if (window.length === 5) {
      const mean = wcaAverage(window);
      if (mean !== null) push(average, entry.createdAt, mean);
    }
  }
  return { single, ao5: average };
}
