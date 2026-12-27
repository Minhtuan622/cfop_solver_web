import { removeStoredValue, writeStoredValue } from "@/lib/browserStorage";
import { signalCoachPlanChanged } from "./coachPlanSignal";
import { storageBlocked } from "@/lib/storageFallback";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { crossPracticeKey, normalizeCrossPractice, ownerCanAccessCrossPractice, type CrossPracticeAttempt } from "./coachCrossPractice";
import { COACH_DRILL_COUNT, measureCoachPhaseRemeasurement } from "./coachDrillCycle";

export type CrossCycle = { id: string; startedAt: number; remeasureAt: number | null };

export function parseCrossCycle(raw: unknown, now = Date.now()): CrossCycle | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Partial<CrossCycle>;
  if (typeof item.id !== "string" || !item.id ||
      typeof item.startedAt !== "number" || !Number.isSafeInteger(item.startedAt) || item.startedAt <= 0 || item.startedAt > now ||
      (item.remeasureAt !== null && (typeof item.remeasureAt !== "number" || !Number.isSafeInteger(item.remeasureAt) ||
        item.remeasureAt <= item.startedAt || item.remeasureAt > now))) return null;
  return { id: item.id, startedAt: item.startedAt, remeasureAt: item.remeasureAt };
}

const cycleKey = (practiceKey: string) => practiceKey.replace("cfop-coach-cross-v1:", "cfop-coach-cross-cycle-v1:");

export function readCrossCycle(practiceKey: string): CrossCycle | null {
  if (!ownerCanAccessCrossPractice(practiceKey)) return null;
  try {
    return parseCrossCycle(JSON.parse(window.localStorage.getItem(cycleKey(practiceKey)) ?? "null"));
  } catch { return null; }
}

/** Version-checked local preference only. Never overwrite a different tab's cycle. */
export function writeCrossCycle(practiceKey: string, expected: CrossCycle | null, next: CrossCycle | null): boolean {
  if (storageBlocked || practiceKey !== crossPracticeKey() || !ownerCanAccessCrossPractice(practiceKey)) return false;
  try {
    const current = parseCrossCycle(JSON.parse(window.localStorage.getItem(cycleKey(practiceKey)) ?? "null"));
    if (JSON.stringify(current) !== JSON.stringify(expected)) return false;
    if (!ownerCanAccessCrossPractice(practiceKey)) return false;
    const saved = next === null ? removeStoredValue(cycleKey(practiceKey)) : Boolean(parseCrossCycle(next)) && writeStoredValue(cycleKey(practiceKey), JSON.stringify(next));
    if (saved) signalCoachPlanChanged();
    return saved;
  } catch { return false; }
}

export function buildCrossCycleProgress(
  practice: readonly CrossPracticeAttempt[],
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  cycle: CrossCycle,
  now: number,
) {
  const valid = parseCrossCycle(cycle, now);
  if (!valid) return null;
  const end = valid.remeasureAt ?? now;
  // Old entries without a measured start timestamp, or attempts that straddle
  // the beginning/end of the cycle, cannot be credited.
  const timed = normalizeCrossPractice(practice, now).filter(item =>
    item.startedAt !== undefined && item.startedAt > valid.startedAt && item.createdAt <= end);
  const correct = timed.filter(item => item.outcome === "correct").length;
  return {
    practiceAttempts: timed.length,
    practiceValid: correct,
    ...measureCoachPhaseRemeasurement(entries, sessions, "Cross", valid.startedAt, valid.remeasureAt, correct >= COACH_DRILL_COUNT, now, true),
  };
}
