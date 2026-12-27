import { removeStoredValue, writeStoredValue } from "@/lib/browserStorage";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { coachTimerOwner } from "@/lib/coachTimerLink";
import { signalCoachPlanChanged } from "./coachPlanSignal";
import { storageBlocked } from "@/lib/storageFallback";

export const CROSS_PRACTICE_LIMIT = 30;
export const CROSS_PRACTICE_MIN_MEDIAN = 5;
export const CROSS_PRACTICE_MAX_MS = 10 * 60 * 1000;
export type CrossPracticeAttempt = {
  id: string;
  createdAt: number;
  /** Added compatibly for cycle chronology; older records remain in the local log. */
  startedAt?: number;
  elapsedMs: number;
  outcome: "correct" | "DNF";
};

export function crossPracticeKey() {
  return `cfop-coach-cross-v1:${coachTimerOwner()}`;
}

export function normalizeCrossPractice(raw: unknown, now = Date.now()): CrossPracticeAttempt[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.filter((item): item is CrossPracticeAttempt => {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id ||
      !Number.isSafeInteger(item.createdAt) || item.createdAt <= 0 || item.createdAt > now ||
      !Number.isSafeInteger(item.elapsedMs) || item.elapsedMs <= 0 || item.elapsedMs > CROSS_PRACTICE_MAX_MS ||
      (item.outcome !== "correct" && item.outcome !== "DNF") || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  }).map(({ id, createdAt, startedAt, elapsedMs, outcome }) => ({ id, createdAt, elapsedMs, outcome,
    ...(typeof startedAt === "number" && Number.isSafeInteger(startedAt) && startedAt > 0 &&
      startedAt <= createdAt && Math.abs(createdAt - startedAt - elapsedMs) <= Math.max(250, elapsedMs * 0.05)
      ? { startedAt } : {}),
  })).sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id)).slice(0, CROSS_PRACTICE_LIMIT);
}

/** Verify ownership with a real storage read; a transient read failure is not
 * evidence that the active account is the guest. */
export function ownerCanAccessCrossPractice(key: string) {
  try {
    const owner = Number(window.localStorage.getItem(ACCOUNT_OWNER_KEY) ?? 0);
    return key === `cfop-coach-cross-v1:${Number.isSafeInteger(owner) && owner > 0 ? String(owner) : "guest"}`;
  } catch { return false; }
}

export function readCrossPractice(key: string): CrossPracticeAttempt[] {
  if (!ownerCanAccessCrossPractice(key)) return [];
  try {
    return normalizeCrossPractice(JSON.parse(window.localStorage.getItem(key) ?? "[]"));
  } catch { return []; }
}

export function saveCrossPractice(key: string, attempt: CrossPracticeAttempt): CrossPracticeAttempt[] | null {
  if (storageBlocked || !ownerCanAccessCrossPractice(key) || !normalizeCrossPractice([attempt]).length) return null;
  try {
    // Do not replace an unreadable log with a new single-entry log.
    const raw = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(raw)) return null;
    const next = normalizeCrossPractice([attempt, ...normalizeCrossPractice(raw)]);
    if (!next.some(item => item.id === attempt.id) || !ownerCanAccessCrossPractice(key) || !writeStoredValue(key, JSON.stringify(next))) return null;
    signalCoachPlanChanged();
    return next;
  } catch { return null; }
}

export function clearCrossPractice(key: string) {
  const saved = !storageBlocked && ownerCanAccessCrossPractice(key) && removeStoredValue(key);
  if (saved) signalCoachPlanChanged();
  return saved;
}

export function summarizeCrossPractice(entries: readonly CrossPracticeAttempt[]) {
  const valid = entries.filter(entry => entry.outcome === "correct").map(entry => entry.elapsedMs).sort((a, b) => a - b);
  const middle = Math.floor(valid.length / 2);
  return {
    attempts: entries.length,
    correct: valid.length,
    dnf: entries.length - valid.length,
    medianMs: valid.length < CROSS_PRACTICE_MIN_MEDIAN ? null : valid.length % 2 ? valid[middle] : (valid[middle - 1] + valid[middle]) / 2,
  };
}
