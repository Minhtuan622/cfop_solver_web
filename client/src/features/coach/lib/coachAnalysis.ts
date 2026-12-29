import { MAX_RECORDED_MOVES, type SolveHistoryEntry, type SplitPhase } from "@/lib/solveHistory";
import { recordedPhaseBoundariesAgree } from "@/features/timer/lib/solveMarks";
import { F2L_4WAY_CASES, OLL_CASES, PLL_CASES, COLL_CASES, OLLCP_CASES } from "@/features/cfop/lib/cfopCatalogData";
import { matchesGeneratedPracticeScramble } from "@/features/timer/lib/practiceScrambles";
import type { SolveSession } from "@/lib/solveSessions";

const DAY_MS = 24 * 60 * 60 * 1000;
export const COACH_WINDOW_DAYS = 30;
export const COACH_TREND_DAYS = 7;
export const COACH_MIN_VALID_SOLVES = 5;
export const COACH_MIN_PHASE_SAMPLES = 5;
export const COACH_MIN_TREND_SAMPLES = 5;
export const COACH_MIN_PENALTY_ATTEMPTS = 10;
export const COACH_PENALTY_RATE = 0.2;

/**
 * A heuristic, not a skill standard or measured population benchmark.
 * Same indicative phase proportions used by the Timer's pace.ts fallback.
 */
export const COACH_PHASE_REFERENCE: Readonly<Record<SplitPhase, number>> = {
  Cross: 0.12,
  F2L: 0.50,
  OLL: 0.16,
  PLL: 0.22,
};
export const COACH_FOCUS_RATIO = 1.25;

const PHASES = ["Cross", "F2L", "OLL", "PLL"] as const satisfies readonly SplitPhase[];
const PHASE_RECOMMENDATION = {
  Cross: "cross",
  F2L: "f2l",
  OLL: "oll",
  PLL: "pll",
} as const;

export type CoachRecommendation = "collect" | "penalty" | "measure" | "cross" | "f2l" | "oll" | "pll" | "consistency";

type PhaseMeasurementMethod = "manual" | "smartcube";
type PhaseStats = Array<{ phase: SplitPhase; meanMs: number; share: number }>;

export type CoachAnalysis = {
  solveCount: number;
  validCount: number;
  dnfCount: number;
  plusTwoCount: number;
  meanMs: number | null;
  recentMeanMs: number | null;
  priorMeanMs: number | null;
  recentValidCount: number;
  priorValidCount: number;
  phaseSampleCount: number;
  phases: PhaseStats;
  /** Source counts over exactly the same complete split cohort as phases. */
  phaseSourceCounts: Record<PhaseMeasurementMethod | "other", number>;
  /** Descriptive within-method averages, only with adequate known-method evidence. */
  phaseByMethod: Array<{ method: PhaseMeasurementMethod; count: number; phases: PhaseStats }>;
  recommendation: CoachRecommendation;
  focusPhase: SplitPhase | null;
};

/**
 * The app used case IDs as tags before durable practice session IDs.
 * In a known normal session, a tag alone can be a harmless user annotation.
 */
const PRACTICE_TAG = /^(?:F2L-\d{2}(?:-(?:FL|BR|BL))?|OLL-\d{2}|PLL-(?:Aa|Ab|[EFHYTVZ]|Ga|Gb|Gc|Gd|Ja|Jb|Na|Nb|Ra|Rb|Ua|Ub)|COLL-(?:AS|Sune|Pi|[LUTH])-\d+|OLLCP-\d{2}-\d+|ZBLL[A-Z]+-\d+|1LLL-\d{2}-\d+)$/i;

export const isCoachPositiveTime = (value: number) =>
  Number.isFinite(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER - 2_000;

export const isCoachCaseTag = (tag: unknown): boolean => typeof tag === "string" && PRACTICE_TAG.test(tag);

// The ordinary CFOP practice catalogs share the existing catalog module.
// Match the same generated inverse+AUF sequence; do not treat an ordinary
// scramble with a manually assigned case label as evidence of practice.
// Keep the larger direct last-layer catalogs lazy as before.
const COACH_PRACTICE_ALGORITHMS = new Map(
  [...F2L_4WAY_CASES, ...OLL_CASES, ...PLL_CASES, ...COLL_CASES, ...OLLCP_CASES].map(item => [item.id, item.algorithm]),
);

function isRecordedCoachPractice(entry: SolveHistoryEntry) {
  return typeof entry.input === "string" && Array.isArray(entry.tags) &&
    entry.tags.some(tag => {
      const algorithm = COACH_PRACTICE_ALGORITHMS.get(tag);
      return algorithm !== undefined && matchesGeneratedPracticeScramble(entry.input, algorithm);
    });
}

const mean = (values: readonly number[]) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

/** Shared session/provenance filter for comparisons of ordinary 3×3
 * attempts. This intentionally does not impose Coach's source or time window. */
export function coachOrdinarySessionPredicate(sessions: readonly SolveSession[]) {
  // A deleted practice session still identifies past practice solves.
  const practiceIds = new Set(sessions.filter(session => session.kind === "practice").map(session => session.id));
  const knownIds = new Set(sessions.map(session => session.id));
  const otherEventSessionIds = new Set(sessions.filter(session => session.eventId !== "333").map(session => session.id));
  return (entry: SolveHistoryEntry) => {
    if (entry.sessionId !== undefined && typeof entry.sessionId !== "string") return false;
    // Backup restore/sync can retain mismatched event metadata. Missing
    // metadata alone does not erase a legacy ordinary solve.
    if (entry.sessionId && otherEventSessionIds.has(entry.sessionId)) return false;
    if (entry.sessionId?.startsWith("practice:") || (entry.sessionId && practiceIds.has(entry.sessionId))) return false;
    if ((!entry.sessionId || !knownIds.has(entry.sessionId)) && Array.isArray(entry.tags) && entry.tags.some(isCoachCaseTag)) return false;
    // Merging a practice session into a normal one preserves exact scramble
    // and case tag, which remain positive evidence of isolated practice.
    return !isRecordedCoachPractice(entry);
  };
}

function isEligibleFullSolve(
  entry: SolveHistoryEntry,
  ordinarySession: (entry: SolveHistoryEntry) => boolean,
) {
  // Missing eventId is a legacy 3×3 record (the same convention as personalBests).
  // Explicit invalid IDs are not normalized into 3×3.
  if (entry.eventId !== undefined && entry.eventId !== "333") return false;
  // Timer and csTimer record scrambles. Reconstructed video has no persisted
  // confidence/provenance yet, so it is not evidence for this coaching MVP.
  if (entry.inputKind !== "scramble" || entry.source === "video" || entry.fmc || entry.multiBlind) return false;
  if (!ordinarySession(entry)) return false;
  // A recorded DNF may have no elapsed time (including Timer's explicit
  // typed DNF). It remains a failed attempt in the denominator, never a
  // valid zero-time solve. Other zero, negative and non-finite times are invalid.
  return (isCoachPositiveTime(entry.elapsedMs) || (entry.elapsedMs === 0 && entry.penalty === "DNF")) &&
    (entry.penalty === "none" || entry.penalty === "+2" || entry.penalty === "DNF");
}

/**
 * Accept only complete measured phase records. No estimates from total time, and
 * no penalty-adjusted or DNF phase samples. Zero-length phases (e.g. skips or
 * missing marks filled by older Smart Cube fallbacks) are ambiguous and cannot
 * be compared fairly. The cumulative and per-phase times must agree within
 * rounding tolerance. A short measured stop delay can remain outside the phases.
 */
export function completePhaseDurations(entry: SolveHistoryEntry): number[] | null {
  if (entry.penalty !== "none" || entry.phaseSplits?.length !== PHASES.length) return null;
  const durations: number[] = [];
  let previous = 0;
  for (let index = 0; index < PHASES.length; index += 1) {
    const split = entry.phaseSplits[index];
    if (!split || split.phase !== PHASES[index]) return null;
    const { markedAtMs, elapsedMs } = split;
    if (!isCoachPositiveTime(markedAtMs) || !isCoachPositiveTime(elapsedMs) || markedAtMs <= previous) return null;
    if (Math.abs(markedAtMs - previous - elapsedMs) > 2) return null;
    durations.push(elapsedMs);
    previous = markedAtMs;
  }
  // A >500ms or >5% unexplained tail, or mark beyond the solve time
  // (except for rounding), signals an incomplete or inconsistent sample.
  if (previous - entry.elapsedMs > 2 || entry.elapsedMs - previous > Math.min(500, entry.elapsedMs * 0.05)) return null;
  // Old storage compaction can drop move timestamps; retain the existing
  // coherent historical measurement policy in that case. When the trace
  // remains, however, contradictory phase boundaries cannot be evidence.
  if (entry.source === "smartcube" && entry.moveTimes !== undefined) {
    const moves = entry.solution.trim().split(/\s+/);
    if (moves.length > MAX_RECORDED_MOVES ||
        !recordedPhaseBoundariesAgree(entry.input, moves, entry.moveTimes, entry.phaseSplits)) return null;
  }
  return durations;
}

/**
 * Shared eligible attempt selection for Coach views. It keeps DNF attempts so
 * consistency/penalty metrics never silently remove unsuccessful solves.
 */
export function* coachFullSolveAttempts(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  now: number,
  since = now - COACH_WINDOW_DAYS * DAY_MS,
): Generator<SolveHistoryEntry> {
  const ordinarySession = coachOrdinarySessionPredicate(sessions);
  const deletedIds = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  for (const entry of entries) {
    if (typeof entry.id !== "string" || !entry.id || deletedIds.has(entry.id) || seen.has(entry.id)) continue;
    if (!Number.isFinite(now) || !Number.isFinite(entry.createdAt) || entry.createdAt < since || entry.createdAt > now) continue;
    if (!isEligibleFullSolve(entry, ordinarySession)) continue;
    seen.add(entry.id);
    yield entry;
  }
}

export function coachEffectiveTime(entry: SolveHistoryEntry): number | null {
  return entry.penalty === "DNF" ? null : entry.elapsedMs + (entry.penalty === "+2" ? 2_000 : 0);
}

function summarizePhaseTotals(totals: readonly number[], count: number): PhaseStats {
  if (!count) return [];
  const total = totals.reduce((sum, duration) => sum + duration, 0);
  return PHASES.map((phase, index) => ({ phase, meanMs: totals[index] / count, share: totals[index] / total }));
}

/** Pure 30-day coaching aggregation. No storage, network, or derived guesses. */
export function buildCoachAnalysis(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  now: number = Date.now(),
): CoachAnalysis {
  const recentStart = now - COACH_TREND_DAYS * DAY_MS;
  const priorStart = recentStart - COACH_TREND_DAYS * DAY_MS;
  const validTimes: number[] = [];
  const recentTimes: number[] = [];
  const priorTimes: number[] = [];
  const phaseTotals = PHASES.map(() => 0);
  const phaseSourceCounts = { manual: 0, smartcube: 0, other: 0 };
  const methodTotals = { manual: PHASES.map(() => 0), smartcube: PHASES.map(() => 0) };
  let solveCount = 0;
  let dnfCount = 0;
  let plusTwoCount = 0;
  let phaseSampleCount = 0;

  for (const entry of coachFullSolveAttempts(entries, sessions, now)) {
    solveCount += 1;
    const effectiveMs = coachEffectiveTime(entry);
    if (effectiveMs === null) {
      dnfCount += 1;
      continue;
    }
    if (entry.penalty === "+2") plusTwoCount += 1;
    validTimes.push(effectiveMs);
    if (entry.createdAt >= recentStart) recentTimes.push(effectiveMs);
    else if (entry.createdAt >= priorStart) priorTimes.push(effectiveMs);

    const durations = completePhaseDurations(entry);
    if (!durations) continue;
    phaseSampleCount += 1;
    // Match remeasurement's known method classification. Legacy or Bluetooth
    // records can retain coherent splits without proving either method.
    const method = entry.source === "manual" || entry.source === "smartcube" ? entry.source : "other";
    phaseSourceCounts[method] += 1;
    for (let index = 0; index < PHASES.length; index += 1) {
      phaseTotals[index] += durations[index];
      if (method !== "other") methodTotals[method][index] += durations[index];
    }
  }

  // Keep the original pooled recommendation and add descriptive coverage,
  // not a second recommendation engine or another replay pass.
  const phases = summarizePhaseTotals(phaseTotals, phaseSampleCount);
  const phaseByMethod = (["manual", "smartcube"] as const).flatMap(method => {
    const count = phaseSourceCounts[method];
    return count >= COACH_MIN_PHASE_SAMPLES ? [{ method, count, phases: summarizePhaseTotals(methodTotals[method], count) }] : [];
  });

  let recommendation: CoachRecommendation = validTimes.length < COACH_MIN_VALID_SOLVES ? "collect" : "measure";
  let focusPhase: SplitPhase | null = null;
  // With enough attempts, frequent penalties are actionable even without
  // splits. This says nothing about the cause of the penalties.
  if (validTimes.length >= COACH_MIN_VALID_SOLVES &&
      solveCount >= COACH_MIN_PENALTY_ATTEMPTS &&
      (dnfCount + plusTwoCount) / solveCount >= COACH_PENALTY_RATE) {
    recommendation = "penalty";
  } else if (validTimes.length >= COACH_MIN_VALID_SOLVES && phaseSampleCount >= COACH_MIN_PHASE_SAMPLES) {
    recommendation = "consistency";
    let highestRatio = COACH_FOCUS_RATIO;
    for (const { phase, share } of phases) {
      // Compare with reference share, not absolute duration (F2L is usually
      // longest). Deterministic tie-break: the normal CFOP phase order.
      const ratio = share / COACH_PHASE_REFERENCE[phase];
      if (ratio >= COACH_FOCUS_RATIO && (focusPhase === null || ratio > highestRatio)) {
        focusPhase = phase;
        highestRatio = ratio;
      }
    }
    if (focusPhase) recommendation = PHASE_RECOMMENDATION[focusPhase];
  }

  return {
    solveCount,
    validCount: validTimes.length,
    dnfCount,
    plusTwoCount,
    meanMs: mean(validTimes),
    recentMeanMs: mean(recentTimes),
    priorMeanMs: mean(priorTimes),
    recentValidCount: recentTimes.length,
    priorValidCount: priorTimes.length,
    phaseSampleCount,
    phases,
    phaseSourceCounts,
    phaseByMethod,
    recommendation,
    focusPhase,
  };
}
