import { FAST_MOVE_NAMES, SOLVED_FAST_STATE, applyFastMoves, isSolvedAnyOrientation, stateFromScramble } from "@/lib/fastCube";
import { MAX_RECORDED_MOVES, type SolveHistoryEntry } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { identifyOll, identifyPll, stateAfter, type IdentifiedCase, type LastLayerCase } from "@/features/timer/lib/solveAnalysis";
import { CROSS_FACES, deriveMarks, isCrossSolved, isLastLayerOriented, marksToSplits, normalizeState, solvedPairCount } from "@/features/timer/lib/solveMarks";
import { analyzeF2LTrace, summarizeF2LInsights, type F2LCatalogCase, type F2LTraceSample, type CoachF2LInsights } from "./coachF2LInsights";
import { coachFullSolveAttempts, completePhaseDurations, isCoachCaseTag } from "./coachAnalysis";

export const COACH_CASE_WINDOW = 120;
export const COACH_CASE_MIN_SAMPLES = 3;
export const COACH_CASE_MIN_PEER_SAMPLES = 5;
export const COACH_CASE_MIN_PEER_CASES = 2;
export const COACH_CASE_MIN_RATIO = 1.3;
export const COACH_CASE_MIN_EXCESS_MS = 400;
const COACH_CASE_LIMIT = 3;
const AUF = ["", "U", "U2", "U'"] as const;
const MOVE_NAMES = new Set(FAST_MOVE_NAMES);

export type CoachCaseFamily = "oll" | "pll";
type CaseCatalog = Record<CoachCaseFamily, readonly LastLayerCase[]> & { f2l?: readonly F2LCatalogCase[] };
export type CoachCaseSample = { family: CoachCaseFamily; id: string; name: string; ms: number };
export type CoachCasePriority = {
  family: CoachCaseFamily;
  id: string;
  name: string;
  samples: number;
  medianMs: number;
  peerSamples: number;
  peerCases: number;
  peerMedianMs: number;
};

export type CoachCaseInsights = {
  candidates: number;
  verifiedTraces: number;
  ollSamples: number;
  pllSamples: number;
  comparableCases: number;
  priorities: CoachCasePriority[];
  f2l?: CoachF2LInsights;
};

/**
 * Only explicit Smart Cube traces from unambiguously regular 3×3 attempts.
 * Unknown session IDs, even without case tags, are not positive evidence.
 */
export function coachCaseCandidates(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  now = Date.now(),
): SolveHistoryEntry[] {
  const normal = new Set(sessions.filter(session => session.kind === "normal" && session.eventId === "333").map(session => session.id));
  return [...coachFullSolveAttempts(entries, sessions, now)]
    .filter(entry => entry.eventId === "333" && entry.inputKind === "scramble" && entry.source === "smartcube" && entry.penalty === "none" &&
      (entry.sessionId === undefined || entry.sessionId === DEFAULT_SESSION_ID || normal.has(entry.sessionId)) &&
      Array.isArray(entry.tags) && !entry.tags.some(isCoachCaseTag) &&
      typeof entry.input === "string" && entry.input.trim().length > 0 &&
      typeof entry.solution === "string" && entry.solution.trim().length > 0 &&
      Array.isArray(entry.moveTimes) && entry.moveTimes.length > 0)
    .sort((left, right) => right.createdAt - left.createdAt || left.id.localeCompare(right.id))
    .slice(0, COACH_CASE_WINDOW);
}

const f2lSolved = (state: string) => isCrossSolved(state) && solvedPairCount(state) === 4;

function verifiedOll(state: string, found: IdentifiedCase | "skip" | null, catalog: CaseCatalog): IdentifiedCase | null {
  if (!found || found === "skip" || isLastLayerOriented(state)) return null;
  const algorithm = catalog.oll.find(item => item.id === found.id)?.algorithm;
  if (!algorithm) return null;
  // The general recognizer may return an orientation-mask fallback. Coach
  // accepts it only when the chosen catalog algorithm actually orients the
  // observed boundary while keeping F2L solved.
  const solved = applyFastMoves(state, [AUF[found.auf], algorithm].filter(Boolean).join(" "));
  return f2lSolved(solved) && isLastLayerOriented(solved) ? found : null;
}

function verifiedPll(state: string, found: IdentifiedCase | "skip" | null, catalog: CaseCatalog): IdentifiedCase | null {
  if (!found || found === "skip" || !isLastLayerOriented(state)) return null;
  const algorithm = catalog.pll.find(item => item.id === found.id)?.algorithm;
  if (!algorithm) return null;
  // A permutation may need adjustment before/after the catalog algorithm.
  return AUF.some(before => AUF.some(after =>
    isSolvedAnyOrientation(applyFastMoves(state, [before, algorithm, after].filter(Boolean).join(" ")))
  )) ? found : null;
}

/**
 * Validate actual recorded data, not a guessed partition of a total time:
 * - move trace replays the independently recorded scramble to solved;
 * - all four saved, positive CFOP marks match a trace-derived CFOP boundary;
 * - boundary states really have Cross/F2L/OLL complete;
 * - the verified boundary is then available for separate catalog checks.
 * A valid trace may still have no identifiable case; no fallback is used.
 */
export function verifiedCoachTrace(entry: SolveHistoryEntry) {
  if (!completePhaseDurations(entry)) return null;
  const moves = entry.solution.trim().split(/\s+/);
  const times = entry.moveTimes;
  if (!times || moves.length !== times.length || !moves.length || moves.length > MAX_RECORDED_MOVES) return null;
  if (moves.some(move => !MOVE_NAMES.has(move))) return null;
  if (times[0] < 0 || times[0] > 2 || times.some((at, index) =>
    !Number.isFinite(at) || at < 0 || (index > 0 && at < times[index - 1])
  )) return null;
  try {
    const initial = stateFromScramble(entry.input);
    if (initial === SOLVED_FAST_STATE || applyFastMoves(initial, moves.join(" ")) !== SOLVED_FAST_STATE) return null;
    const marks = deriveMarks(entry.input, moves);
    if (!marks) return null;
    const derived = marksToSplits(marks, times);
    if (derived.some((split, i) =>
      split.elapsedMs <= 0 ||
      Math.abs(split.markedAtMs - entry.phaseSplits[i].markedAtMs) > 2 ||
      Math.abs(split.elapsedMs - entry.phaseSplits[i].elapsedMs) > 2
    )) return null;
    const cross = normalizeState(stateAfter(entry.input, moves, marks.cross), marks.face);
    const rawF2L = stateAfter(entry.input, moves, marks.pairs[3]);
    const f2l = normalizeState(rawF2L, marks.face);
    const oll = normalizeState(stateAfter(entry.input, moves, marks.oll), marks.face);
    if (!isCrossSolved(cross) || !f2lSolved(f2l) || !f2lSolved(oll) || !isLastLayerOriented(oll)) return null;
    // Do not silently choose a face when a different CFOP face is equally plausible.
    if (CROSS_FACES.filter(face => f2lSolved(normalizeState(rawF2L, face))).length !== 1) return null;
    return { moves, times, marks, derived, f2l, oll };
  } catch {
    return null;
  }
}

export type VerifiedCoachTrace = NonNullable<ReturnType<typeof verifiedCoachTrace>>;

function samplesForTrace(entry: SolveHistoryEntry, catalog: CaseCatalog): { cases: CoachCaseSample[]; f2l: F2LTraceSample | null } | null {
  const verified = verifiedCoachTrace(entry);
  if (!verified) return null;
  const { f2l, oll, derived } = verified;
  try {
    const confirmedOll = verifiedOll(f2l, identifyOll(f2l, catalog.oll), catalog);
    const confirmedPll = verifiedPll(oll, identifyPll(oll, catalog.pll), catalog);
    const samples: CoachCaseSample[] = [];
    if (confirmedOll) samples.push({ family: "oll", id: confirmedOll.id, name: confirmedOll.name, ms: derived[2].elapsedMs });
    if (confirmedPll) samples.push({ family: "pll", id: confirmedPll.id, name: confirmedPll.name, ms: derived[3].elapsedMs });
    return { cases: samples, f2l: catalog.f2l ? analyzeF2LTrace(entry, verified, catalog.f2l) : null };
  } catch {
    return null;
  }
}

function median(values: readonly number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Own same-family comparison, excluding the candidate case from its baseline. */
export function rankCoachCaseSamples(samples: readonly CoachCaseSample[]) {
  const ranked: Array<CoachCasePriority & { score: number }> = [];
  let comparableCases = 0;
  for (const family of ["oll", "pll"] as const) {
    const familySamples = samples.filter(item => item.family === family && Number.isFinite(item.ms) && item.ms > 0);
    const ids = new Set(familySamples.map(item => item.id));
    for (const id of ids) {
      const own = familySamples.filter(item => item.id === id);
      const peers = familySamples.filter(item => item.id !== id);
      const peerCases = new Set(peers.map(item => item.id)).size;
      if (own.length < COACH_CASE_MIN_SAMPLES || peers.length < COACH_CASE_MIN_PEER_SAMPLES || peerCases < COACH_CASE_MIN_PEER_CASES) continue;
      comparableCases += 1;
      const ownMedian = median(own.map(item => item.ms));
      const peerMedian = median(peers.map(item => item.ms));
      if (ownMedian < COACH_CASE_MIN_RATIO * peerMedian || ownMedian - peerMedian < COACH_CASE_MIN_EXCESS_MS) continue;
      ranked.push({ family, id, name: own[0].name, samples: own.length, medianMs: ownMedian,
        peerSamples: peers.length, peerCases, peerMedianMs: peerMedian, score: (ownMedian - peerMedian) * Math.min(own.length, 5) });
    }
  }
  ranked.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return { comparableCases, priorities: ranked.slice(0, COACH_CASE_LIMIT).map(({ score: _score, ...priority }) => priority) };
}

function summarize(candidates: number, verifiedTraces: number, samples: readonly CoachCaseSample[], f2l?: readonly F2LTraceSample[]): CoachCaseInsights {
  return {
    candidates,
    verifiedTraces,
    ollSamples: samples.filter(item => item.family === "oll").length,
    pllSamples: samples.filter(item => item.family === "pll").length,
    ...rankCoachCaseSamples(samples),
    ...(f2l ? { f2l: summarizeF2LInsights(verifiedTraces, f2l) } : {}),
  };
}

export function buildCoachCaseInsights(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  now: number,
  catalog: CaseCatalog,
): CoachCaseInsights {
  const candidates = coachCaseCandidates(entries, sessions, now);
  const samples: CoachCaseSample[] = [];
  const f2l: F2LTraceSample[] = [];
  let verifiedTraces = 0;
  for (const entry of candidates) {
    const found = samplesForTrace(entry, catalog);
    if (found === null) continue;
    verifiedTraces += 1;
    samples.push(...found.cases);
    if (found.f2l) f2l.push(found.f2l);
  }
  return summarize(candidates.length, verifiedTraces, samples, catalog.f2l ? f2l : undefined);
}

/** Yield frequently between bounded replay batches, including on slower phones. */
export async function analyzeCoachCaseCandidates(
  input: readonly SolveHistoryEntry[],
  catalog: CaseCatalog,
  cancelled: () => boolean,
): Promise<CoachCaseInsights | null> {
  const candidates = input.slice(0, COACH_CASE_WINDOW);
  const samples: CoachCaseSample[] = [];
  const f2l: F2LTraceSample[] = [];
  let verifiedTraces = 0;
  // Let the loading state paint before doing the first replay.
  for (let index = 0; index < candidates.length; index += 1) {
    // Last-pair verification checks up to 41 catalog algorithms; yield every
    // trace when enabled rather than doubling the work between paints.
    if (catalog.f2l || index % 2 === 0) await new Promise<void>(resolve => setTimeout(resolve, 0));
    if (cancelled()) return null;
    const found = samplesForTrace(candidates[index], catalog);
    if (found === null) continue;
    verifiedTraces += 1;
    samples.push(...found.cases);
    if (found.f2l) f2l.push(found.f2l);
  }
  return cancelled() ? null : summarize(candidates.length, verifiedTraces, samples, catalog.f2l ? f2l : undefined);
}
