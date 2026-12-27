import { applyFastMoves, isSolvedAnyOrientation, parseFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import type { SolverResult } from "@/lib/solverRuntime";
import { isCrossSolved, isLastLayerOriented, solvedPairCount } from "@/features/timer/lib/solveMarks";
import { toCenterFixedMoves } from "./frameConvert";
import { solveStartState } from "./reconstruction";
import { countWrittenNotation, type WrittenNotationCounts } from "./videoMetrics";

const PHASES = ["Cross", "F2L", "OLL", "Solved"] as const;
type Milestone = (typeof PHASES)[number];
export type ReferenceSequence = {
  moves: string[];
  counts: WrittenNotationCounts;
  /** First cumulative raw token index at which this fixed-bottom milestone is true. */
  milestones: Record<Milestone, number>;
  /** True when the predicate was lost again after first achievement. */
  disrupted: Record<Milestone, boolean>;
};
export type VideoReferenceInput = { initialState: string; actual: ReferenceSequence };
export type VideoReferenceComparison = { actual: ReferenceSequence; reference: ReferenceSequence };

/** Relabel colors only; the positions and starting grip are unchanged. The
 * WASM solver accepts canonical centers, so the observed bottom center becomes
 * D in this exact held coordinate frame, without silently rotating the cube. */
function relabelHeldState(state: string): string {
  const colors = new Map<string, string>();
  for (let index = 4; index < 54; index += 9) colors.set(state[index], SOLVED_FAST_STATE[index]);
  if (colors.size !== 6) throw new Error("Invalid held centers");
  const renamed = [...state].map(color => colors.get(color) ?? "?").join("");
  if (renamed.includes("?")) throw new Error("Unknown held color");
  return renamed;
}

/** Evaluate Cross/F2L/OLL/solved on the SAME fixed color, not on the face
 * chosen later by a heuristic. Ignore intermediate synthetic component moves:
 * test only after a recorded token, including wide/slice and rotations. The
 * first reached index is observable from the sequence, not a phase boundary. */
function summarize(initialState: string, moves: readonly string[]): ReferenceSequence {
  const counts = countWrittenNotation(moves);
  if (!counts || !isSolvedAnyOrientation(applyFastMoves(initialState, moves.join(" ")))) throw new Error("Sequence does not solve the held start");
  const fixedMoves = toCenterFixedMoves("", moves);
  if (!fixedMoves) throw new Error("Unsupported fixed-center conversion");
  let state = initialState;
  let cursor = 0;
  const milestones: Record<Milestone, number> = { Cross: -1, F2L: -1, OLL: -1, Solved: -1 };
  const disrupted: Record<Milestone, boolean> = { Cross: false, F2L: false, OLL: false, Solved: false };
  const measure = (index: number) => {
    const cross = isCrossSolved(state);
    const f2l = cross && solvedPairCount(state) === 4;
    const oll = f2l && isLastLayerOriented(state);
    const predicates = { Cross: cross, F2L: f2l, OLL: oll, Solved: state === SOLVED_FAST_STATE };
    for (const phase of PHASES) {
      if (predicates[phase] && milestones[phase] < 0) milestones[phase] = index;
      if (!predicates[phase] && milestones[phase] >= 0) disrupted[phase] = true;
    }
  };
  measure(0);
  for (let index = 0; index < moves.length; index++) {
    while (cursor < fixedMoves.length && fixedMoves[cursor].source === index) state = applyFastMoves(state, fixedMoves[cursor++].move);
    measure(index + 1);
  }
  if (cursor !== fixedMoves.length || state !== SOLVED_FAST_STATE || PHASES.some(phase => milestones[phase] < 0)) throw new Error("Fixed-center replay disagrees with held replay");
  return { moves: [...moves], counts, milestones, disrupted };
}

/** Only an independently stored face-turn scramble and an explicit orientation
 * may enter this comparison. A scramble inferred by inverting the observed
 * sequence would make the replay test circular and must not be used. */
export function prepareVideoReference(scramble: string, inspection: string, moves: readonly string[]): VideoReferenceInput {
  const scrambleMoves = parseFastMoves(scramble);
  if (!scrambleMoves.length || scrambleMoves.some(move => !/^[URFDLB](?:2|')?$/.test(move)) || !/^(?:[xyz](?:2|')?(?: [xyz](?:2|')?)*)?$/.test(inspection)) throw new Error("A known face-turn scramble and starting orientation are required");
  const heldStart = solveStartState(scramble, inspection);
  if (isSolvedAnyOrientation(heldStart) || !isSolvedAnyOrientation(applyFastMoves(heldStart, moves.join(" ")))) throw new Error("Reconstruction does not solve the known held start");
  const initialState = relabelHeldState(heldStart);
  return { initialState, actual: summarize(initialState, moves) };
}

/** Independently replay the exact reference phase tokens — not the worker's
 * claim of validity, simplified algorithm, phase name, or solver runtime. */
export function compareVideoReference(input: VideoReferenceInput, result: SolverResult): VideoReferenceComparison {
  if (result.initial_state !== input.initialState) throw new Error("Reference started from a different state");
  const referenceMoves = result.phases.flatMap(phase => phase.moves.map(token => {
    const normalized = parseFastMoves(token);
    if (normalized.length !== 1) throw new Error("Reference returned an invalid token");
    return normalized[0];
  }));
  if (!referenceMoves.length || referenceMoves.length > 400 || result.final_state !== applyFastMoves(input.initialState, referenceMoves.join(" "))) throw new Error("Reference replay disagrees with worker final state");
  return { actual: input.actual, reference: summarize(input.initialState, referenceMoves) };
}
