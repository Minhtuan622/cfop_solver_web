import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { isCrossSolved, normalizeState, solvedPairSlots, F2L_SLOTS, type F2LSlot } from "@/features/timer/lib/solveMarks";
import { stateAfter } from "@/features/timer/lib/solveAnalysis";
import type { VerifiedCoachTrace } from "./coachCaseInsights";

const AUF = ["", "U", "U2", "U'"] as const;
const CENTER_INDICES = [4,13,22,31,40,49] as const;
export const F2L_MIN_PAIR_TRACES = 5;
export const F2L_MIN_CASE_SAMPLES = 3;
export const F2L_MIN_PEER_SAMPLES = 5;
export const F2L_MIN_PEER_CASES = 2;
export const F2L_CASE_RATIO = 1.3;
export const F2L_CASE_EXCESS_MS = 400;

export type F2LCatalogCase = { id: string; name: string; group: string; algorithm?: string };
export type F2LTraceSample = { pairMs: [number, number, number, number]; lastCase: {id: string; slot: F2LSlot} | null };
export type F2LCasePriority = {id: string; slot: F2LSlot; medianMs: number; samples: number; peerMedianMs: number; peerSamples: number; peerCases: number };
export type CoachF2LInsights = {
  verifiedTraces: number;
  orderedTraces: number;
  identifiedTraces: number;
  mediansMs: [number, number, number, number] | null;
  comparableCases: number;
  priorities: F2LCasePriority[];
};

function canonicalCenters(state: string) {
  return CENTER_INDICES.every(index => state[index] === SOLVED_FAST_STATE[index]);
}
function exactSlotId(item: F2LCatalogCase, slot: F2LSlot) {
  // Catalog has four explicit angles: FR uses base ID, other slots suffix.
  const suffix = slot === "FR" ? "" : `-${slot}`;
  return item.group === slot && new RegExp(`^F2L-(?:0[1-9]|[1-3]\\d|4[01])${suffix}$`).test(item.id);
}

/** A catalog label is accepted only when exactly one case's real catalog
 * algorithm (with legal U adjustment) solves every F2L slot AND Cross on
 * the observed complete cube state. This says the starting state matches
 * the case, not that the player used that particular algorithm. */
export function identifyLastPairCase(state: string, slot: F2LSlot, catalog: readonly F2LCatalogCase[]): string | null {
  if (!canonicalCenters(state) || !isCrossSolved(state)) return null;
  const prior = solvedPairSlots(state);
  if (prior.length !== 3 || prior.includes(slot)) return null;
  const matching = new Set<string>();
  for (const item of catalog) {
    if (!exactSlotId(item, slot) || !item.algorithm) continue;
    try {
      const match = AUF.some(auf => {
        const next = applyFastMoves(state, [auf, item.algorithm].filter(Boolean).join(" "));
        return canonicalCenters(next) && isCrossSolved(next) && solvedPairSlots(next).length === 4;
      });
      if (match) matching.add(item.id);
    } catch { /* An invalid catalog algorithm is not evidence. */ }
    if (matching.size > 1) return null;
  }
  return matching.size === 1 ? [...matching][0] : null;
}

/** Four unique completed-slot milestones. A temporarily disrupted already
 * placed slot is allowed, but a new/repeated slot appearing in a different
 * set before its milestone makes order attribution ambiguous. */
export function analyzeF2LTrace(entry: SolveHistoryEntry, trace: VerifiedCoachTrace, catalog: readonly F2LCatalogCase[]): F2LTraceSample | null {
  const { moves, times, marks } = trace;
  const boundaries = [marks.cross, ...marks.pairs];
  if (boundaries.some((value, index) => index > 0 && value <= boundaries[index-1])) return null;
  const at = (count: number) => count <= 0 ? 0 : times[count-1];
  const pairMs = boundaries.slice(1).map((bound, index) => at(bound)-at(boundaries[index])) as F2LTraceSample["pairMs"];
  if (pairMs.some(ms => !Number.isFinite(ms) || ms <= 0)) return null;
  try {
    let raw = stateAfter(entry.input, moves, marks.cross);
    const first = normalizeState(raw, marks.face);
    // Exclude XCross and already-completed slots: four independent placement
    // intervals cannot be recovered without an actual first boundary.
    if (!canonicalCenters(first) || !isCrossSolved(first) || solvedPairSlots(first).length !== 0) return null;
    let prior: F2LSlot[] = [];
    let finalSlot: F2LSlot | null = null;
    let lastStart: string | null = null;
    let pairIndex = 0;
    let priorState = first;
    for (let count = marks.cross + 1; count <= marks.pairs[3]; count += 1) {
      raw = applyFastMoves(raw, moves[count-1]);
      const normal = normalizeState(raw, marks.face);
      if (!canonicalCenters(normal)) return null;
      if (!isCrossSolved(normal)) continue;
      const slots = solvedPairSlots(normal);
      if (count === marks.pairs[pairIndex]) {
        if (slots.length !== pairIndex + 1 || prior.some(slot => !slots.includes(slot))) return null;
        const added = slots.filter(slot => !prior.includes(slot));
        if (added.length !== 1) return null;
        if (pairIndex === 3) { lastStart = priorState; finalSlot = added[0]; }
        prior = slots;
        priorState = normal;
        pairIndex += 1;
      } else if (slots.some(slot => !prior.includes(slot))) {
        // A different slot became solved before the reported next milestone,
        // while an earlier slot was missing. Do not call it a new pair.
        return null;
      }
    }
    if (pairIndex !== 4 || !lastStart || !finalSlot) return null;
    const id = identifyLastPairCase(lastStart, finalSlot, catalog);
    return { pairMs, lastCase: id ? { id, slot: finalSlot } : null };
  } catch { return null; }
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a,b)=>a-b);
  const mid = Math.floor(sorted.length/2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
}

export function summarizeF2LInsights(verifiedTraces: number, traces: readonly F2LTraceSample[]): CoachF2LInsights {
  const valid = traces.filter(trace => trace.pairMs.length === 4 && trace.pairMs.every(ms => Number.isFinite(ms) && ms > 0));
  const identified = valid.filter(trace => trace.lastCase !== null);
  const mediansMs = valid.length >= F2L_MIN_PAIR_TRACES
    ? [0,1,2,3].map(index => median(valid.map(trace => trace.pairMs[index]))) as CoachF2LInsights["mediansMs"] : null;
  const candidates: Array<F2LCasePriority & { score: number }> = [];
  let comparableCases = 0;
  for (const slot of F2L_SLOTS) {
    const samples = identified.filter(trace => trace.lastCase!.slot === slot);
    for (const id of new Set(samples.map(trace => trace.lastCase!.id))) {
      const own = samples.filter(trace => trace.lastCase!.id === id);
      const peers = samples.filter(trace => trace.lastCase!.id !== id);
      const peerCases = new Set(peers.map(trace => trace.lastCase!.id)).size;
      if (own.length < F2L_MIN_CASE_SAMPLES || peers.length < F2L_MIN_PEER_SAMPLES || peerCases < F2L_MIN_PEER_CASES) continue;
      comparableCases += 1;
      const medianMs = median(own.map(trace => trace.pairMs[3]));
      const peerMedianMs = median(peers.map(trace => trace.pairMs[3]));
      if (medianMs < peerMedianMs * F2L_CASE_RATIO || medianMs-peerMedianMs < F2L_CASE_EXCESS_MS) continue;
      candidates.push({id, slot, medianMs, peerMedianMs, samples:own.length, peerSamples:peers.length, peerCases,
        score:(medianMs-peerMedianMs)*Math.min(own.length,5)});
    }
  }
  candidates.sort((a,b)=>b.score-a.score || a.id.localeCompare(b.id));
  return { verifiedTraces, orderedTraces:valid.length, identifiedTraces:identified.length, mediansMs, comparableCases,
    priorities:candidates.slice(0,3).map(({score:_score,...item})=>item) };
}
