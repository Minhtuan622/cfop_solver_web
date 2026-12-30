import type { SolveHistoryEntry, SplitPhase } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { isPracticeSessionId, practiceSessionIds } from "@shared/personalBests";
import { F2L_4WAY_CASES, OLL_CASES, PLL_CASES } from "@/features/cfop/lib/cfopCatalogData";
import { matchesGeneratedPracticeScramble } from "@/features/timer/lib/practiceScrambles";
import { coachEffectiveTime, coachFullSolveAttempts, completePhaseDurations, isCoachCaseTag, isCoachPositiveTime } from "./coachAnalysis";

export const COACH_DRILL_PHASES = ["f2l", "oll", "pll"] as const;
export type CoachDrillPhase = (typeof COACH_DRILL_PHASES)[number];
export const COACH_DRILL_COUNT = 10;
export const COACH_REMEASURE_COUNT = 5;
const BASELINE_MS = 7 * 24 * 60 * 60 * 1_000;
const PHASE_NAME: Record<CoachDrillPhase, SplitPhase> = { f2l: "F2L", oll: "OLL", pll: "PLL" };
const PHASE_INDEX: Record<SplitPhase, number> = { Cross: 0, F2L: 1, OLL: 2, PLL: 3 };
const PHASE_CASE: Record<CoachDrillPhase, RegExp> = {
  f2l: /^F2L-(?:0[1-9]|[1-3]\d|4[01])(?:-(?:FL|BR|BL))?$/,
  oll: /^OLL-(?:0[1-9]|[1-4]\d|5[0-7])$/,
  pll: /^PLL-(?:Aa|Ab|[EFHYTVZ]|Ga|Gb|Gc|Gd|Ja|Jb|Na|Nb|Ra|Rb|Ua|Ub)$/,
};

// The exact same default catalog that Timer uses to draw practice scrambles.
// Index once so the bounded local history scan need not search every case.
const PHASE_CATALOG = {
  f2l: new Map(F2L_4WAY_CASES.map(item => [item.id, item])),
  oll: new Map(OLL_CASES.map(item => [item.id, item])),
  pll: new Map(PLL_CASES.map(item => [item.id, item])),
};

export type CoachDrillCycle = {
  phase: CoachDrillPhase;
  startedAt: number;
  remeasureAt: number | null;
};

export const isCoachDrillPhase = (value: unknown): value is CoachDrillPhase =>
  typeof value === "string" && (COACH_DRILL_PHASES as readonly string[]).includes(value);

export const coachDrillPhaseName = (phase: CoachDrillPhase) => PHASE_NAME[phase];

export function parseCoachDrillCycle(value: unknown, now = Date.now()): CoachDrillCycle | null {
  if (!value || typeof value !== "object" || !Number.isFinite(now)) return null;
  const raw = value as Partial<CoachDrillCycle>;
  const startedAt = raw.startedAt;
  const remeasureAt = raw.remeasureAt;
  if (!isCoachDrillPhase(raw.phase) || typeof startedAt !== "number" || !Number.isSafeInteger(startedAt) || startedAt <= 0 || startedAt > now) return null;
  if (remeasureAt !== null && (typeof remeasureAt !== "number" || !Number.isSafeInteger(remeasureAt) || remeasureAt <= startedAt || remeasureAt > now)) return null;
  return { phase: raw.phase, startedAt, remeasureAt };
}

function recordedTimerEntry(entry: SolveHistoryEntry) {
  return entry.eventId === "333" && entry.inputKind === "scramble" &&
    typeof entry.input === "string" && entry.input.trim().length > 0 &&
    (entry.source === "manual" || entry.source === "bluetooth" || entry.source === "smartcube") &&
    // Timer's typed DNF is saved with zero elapsed time. Count the attempt
    // without crediting a valid practice case or a valid full solve.
    !entry.fmc && !entry.multiBlind &&
    (isCoachPositiveTime(entry.elapsedMs) || (entry.elapsedMs === 0 && entry.penalty === "DNF")) &&
    (entry.penalty === "none" || entry.penalty === "+2" || entry.penalty === "DNF");
}

function timedPractice(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  cycle: CoachDrillCycle,
  now: number,
  requireWholeCycle: boolean,
  exact?: { id: string; algorithm: string },
) {
  const end = cycle.remeasureAt ?? now;
  const practice = practiceSessionIds(sessions);
  const knownSession = new Map(sessions.map(session => [session.id, session]));
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  let attempts = 0;
  let valid = 0;
  for (const entry of entries) {
    if (typeof entry.id !== "string" || !entry.id || deleted.has(entry.id) || seen.has(entry.id)) continue;
    if (!Number.isFinite(entry.createdAt) || entry.createdAt <= cycle.startedAt || entry.createdAt > end || entry.deletedAt !== undefined) continue;
    if (!recordedTimerEntry(entry) || !isPracticeSessionId(entry.sessionId, practice) || !Array.isArray(entry.tags)) continue;
    // Timer stores completion/save time and raw elapsed duration. A known
    // pre-start or exactly-at-start attempt cannot fulfill a newly started
    // cycle; +2 is not elapsed wall time. Rolling exact-case history remains
    // a count of saved attempts rather than an active-cycle commitment.
    if (requireWholeCycle && entry.createdAt - entry.elapsedMs <= cycle.startedAt) continue;
    const metadata = entry.sessionId ? knownSession.get(entry.sessionId) : undefined;
    if (metadata && (metadata.kind !== "practice" || metadata.eventId !== "333")) continue;
    // A practice session, a unique case tag AND the generated scramble are
    // required. Retagging an unrelated practice solve cannot unlock remeasure.
    const caseTags = entry.tags.filter(isCoachCaseTag);
    if (caseTags.length !== 1 || !PHASE_CASE[cycle.phase].test(caseTags[0]) || (exact !== undefined && caseTags[0] !== exact.id)) continue;
    const catalogCase = PHASE_CATALOG[cycle.phase].get(caseTags[0]);
    if (!catalogCase || !matchesGeneratedPracticeScramble(entry.input, catalogCase.algorithm)) continue;
    seen.add(entry.id);
    attempts += 1;
    if (coachEffectiveTime(entry) !== null) valid += 1;
  }
  return { attempts, valid };
}

/** Rolling seven-day count of isolated Timer attempts with both matching
 * case tag and a scramble generated by the actual catalog case + AUF rule.
 * Not a claim that the player solved the case correctly in the physical cube. */
export function countCoachExactCasePractice(entries: readonly SolveHistoryEntry[], sessions: readonly SolveSession[], phase: CoachDrillPhase, id: string, now: number) {
  if (!PHASE_CASE[phase].test(id)) return { attempts: 0, valid: 0 };
  const exact = PHASE_CATALOG[phase].get(id);
  if (!exact) return { attempts: 0, valid: 0 };
  return timedPractice(entries, sessions, { phase, startedAt: now - BASELINE_MS, remeasureAt: null }, now, false, exact);
}

type PhaseMethod = "manual" | "smartcube";
type Measurement = {
  valid: number;
  meanMs: number | null;
  phaseSamples: Record<PhaseMethod, number[]>;
};
function measure(entries: Iterable<SolveHistoryEntry>, phase: SplitPhase, normalSessions: ReadonlySet<string>): Measurement {
  const times: number[] = [];
  const phaseSamples: Measurement["phaseSamples"] = { manual: [], smartcube: [] };
  for (const entry of entries) {
    // Conservative re-measurement: require unambiguous Timer-origin full solves,
    // even if a previously tagged practice solve was reassigned to a normal session.
    if (!recordedTimerEntry(entry) || !Array.isArray(entry.tags) || entry.tags.some(isCoachCaseTag)) continue;
    if (entry.sessionId !== undefined && entry.sessionId !== DEFAULT_SESSION_ID && !normalSessions.has(entry.sessionId)) continue;
    const time = coachEffectiveTime(entry);
    if (time === null) continue;
    times.push(time);
    if (entry.source !== "manual" && entry.source !== "smartcube") continue;
    const durations = completePhaseDurations(entry);
    if (durations) phaseSamples[entry.source].push(durations[PHASE_INDEX[phase]]);
  }
  return {
    valid: times.length,
    meanMs: times.length >= COACH_REMEASURE_COUNT ? times.reduce((sum, time) => sum + time, 0) / times.length : null,
    phaseSamples,
  };
}

type CoachPhaseComparison = {
  method: PhaseMethod;
  beforeMs: number;
  afterMs: number;
  beforeCount: number;
  afterCount: number;
};

export type CoachDrillProgress = {
  practiceAttempts: number;
  practiceValid: number;
  beforeValid: number;
  afterValid: number;
  beforeMeanMs: number | null;
  afterMeanMs: number | null;
  beforePhaseCount: number;
  afterPhaseCount: number;
  phaseCounts: Record<PhaseMethod, { before: number; after: number }>;
  /** Strongest same-method comparison retained for existing readiness logic. */
  phaseComparison: CoachPhaseComparison | null;
  /** Every independently qualified method, never a pooled phase average. */
  phaseComparisons: CoachPhaseComparison[];
};

/**
 * Evidence from current saved history, not a causal experiment. Compare phase
 * durations only within the same measurement method (manual taps vs Smart Cube).
 * No stored snapshots of solve data; deletions/edits change the observed counts.
 */
export function buildCoachDrillProgress(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  cycle: CoachDrillCycle,
  now = Date.now(),
): CoachDrillProgress {
  const validated = parseCoachDrillCycle(cycle, now);
  if (!validated) return { practiceAttempts: 0, practiceValid: 0, beforeValid: 0, afterValid: 0, beforeMeanMs: null, afterMeanMs: null, beforePhaseCount: 0, afterPhaseCount: 0, phaseCounts: { manual: {before:0,after:0}, smartcube:{before:0,after:0} }, phaseComparison: null, phaseComparisons: [] };
  const practice = timedPractice(entries, sessions, validated, now, true);
  return { ...practiceAsProgress(practice), ...measureCoachPhaseRemeasurement(entries, sessions, PHASE_NAME[validated.phase], validated.startedAt, validated.remeasureAt, practice.valid >= COACH_DRILL_COUNT, now) };
}

const practiceAsProgress = (practice: { attempts: number; valid: number }) => ({
  practiceAttempts: practice.attempts, practiceValid: practice.valid,
});

/** Re-use the exact normal-full-solve and same-measurement-method policy for
 * independently tracked Cross practice. Never compare Cross-only drill times
 * to normal full-solve phase times. */
export function measureCoachPhaseRemeasurement(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  phase: SplitPhase,
  startedAt: number,
  remeasureAt: number | null,
  practiceReady: boolean,
  now: number,
): Omit<CoachDrillProgress, "practiceAttempts" | "practiceValid"> {
  // A missing non-default session may be an older practice session whose
  // metadata is not synced. Require explicit normal 333 identity for this
  // conservative comparison, including known normal tombstones.
  const normalSessions = new Set(sessions.filter(session => session.kind === "normal" && session.eventId === "333").map(session => session.id));
  const before = measure(coachFullSolveAttempts(entries, sessions, startedAt - 1, startedAt - BASELINE_MS), phase, normalSessions);
  function* afterEntries() {
    if (remeasureAt === null || !practiceReady) return;
    for (const entry of coachFullSolveAttempts(entries, sessions, now, remeasureAt + 1)) {
      // Timer creation time is the saved result time; subtracting raw duration
      // conservatively excludes attempts that may have been running already.
      if (entry.createdAt - entry.elapsedMs > remeasureAt) yield entry;
    }
  }
  const after = measure(afterEntries(), phase, normalSessions);
  const phaseComparisons: CoachPhaseComparison[] = [];
  let phaseComparison: CoachPhaseComparison | null = null;
  for (const method of ["manual", "smartcube"] as const) {
    const earlier = before.phaseSamples[method];
    const later = after.phaseSamples[method];
    if (earlier.length < COACH_REMEASURE_COUNT || later.length < COACH_REMEASURE_COUNT) continue;
    const comparison: CoachPhaseComparison = {
      method,
      beforeCount: earlier.length, afterCount: later.length,
      beforeMs: earlier.reduce((sum, value) => sum + value, 0) / earlier.length,
      afterMs: later.reduce((sum, value) => sum + value, 0) / later.length,
    };
    phaseComparisons.push(comparison);
    // Preserve original readiness and tie-breaking; display all methods.
    if (!phaseComparison || Math.min(phaseComparison.beforeCount, phaseComparison.afterCount) < Math.min(earlier.length, later.length)) {
      phaseComparison = comparison;
    }
  }
  return {
    beforeValid: before.valid, afterValid: after.valid,
    beforeMeanMs: before.meanMs, afterMeanMs: after.meanMs,
    beforePhaseCount: before.phaseSamples.manual.length + before.phaseSamples.smartcube.length,
    afterPhaseCount: after.phaseSamples.manual.length + after.phaseSamples.smartcube.length,
    phaseCounts: {
      manual: { before: before.phaseSamples.manual.length, after: after.phaseSamples.manual.length },
      smartcube: { before: before.phaseSamples.smartcube.length, after: after.phaseSamples.smartcube.length },
    },
    phaseComparison,
    phaseComparisons,
  };
}
