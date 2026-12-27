import { applyFastMoves, isSolvedAnyOrientation, parseFastMoves } from "@/lib/fastCube";
import { orientForCross } from "@/lib/scrambleOrientation";
import type { CrossColor, OpeningMode, SolverResult } from "@/lib/solverRuntime";

export type ComparisonOpening = Extract<OpeningMode, "cross" | "xcross">;

// Rust Move::Display emits canonical whitespace-delimited face, wide, slice
// and rotation tokens. Do not accept comments/punctuation which fastCube's
// general-purpose input parser can silently strip from an engine response.
const MOVE_TOKEN = /^(?:[URFDLB]w?|[urfdlbMESxyz])(?:2|')?$/;

function replayNotation(state: string, notation: string): string | null {
  const moves = notation.trim().split(/\s+/).filter(Boolean);
  if (!moves.every(move => MOVE_TOKEN.test(move))) return null;
  return applyFastMoves(state, moves.join(" "));
}

/** Keep the original request as the reference. Do not silently repeat a failed XCross request. */
export function alternativeOpening(result: SolverResult): ComparisonOpening {
  return result.opening.requested === "cross" ? "xcross" : "cross";
}

/**
 * The Rust engine validates its own phases. Before offering a second replay, independently
 * reproduce every trace state with the browser's sticker permutation model. This also proves
 * that the rendered phase-move list and the trace used by playback agree.
 * The simplified phase algorithms and full algorithm are copied/exported by
 * the report, so they must replay to the same states too.
 */
export function isReplayableSolution(result: SolverResult, initialState: string): boolean {
  if (initialState.length !== 54 || result.initial_state !== initialState) return false;
  let state = initialState;
  let offset = 0;
  try {
    for (const phase of result.phases) {
      if (!phase.valid_after || !phase.predicate_after || phase.start !== offset) return false;
      const phaseInitial = state;
      for (const move of phase.moves) {
        const trace = result.trace[offset];
        if (!trace || trace.index !== offset + 1 || trace.phase !== phase.name || trace.move !== move) return false;
        if (!MOVE_TOKEN.test(move)) return false;
        state = applyFastMoves(state, move);
        if (trace.state !== state) return false;
        offset += 1;
      }
      if (phase.end !== offset || phase.state_after !== state ||
        replayNotation(phaseInitial, phase.algorithm) !== state) return false;
    }
    return offset === result.trace.length && state === result.final_state && isSolvedAnyOrientation(state) &&
      replayNotation(initialState, result.algorithm) === state;
  } catch {
    return false;
  }
}

const OPENING_PAIRS = new Map<string, number>([
  ["cross", 0], ["xcross", 1], ["xxcross", 2], ["xxxcross", 3], ["xxxxcross", 4],
]);
const FACES = ["U", "R", "F", "D", "L", "B"] as const;
const CROSS_STICKERS = [28, 25, 32, 16, 34, 52, 30, 43];
const SLOT_STICKERS = [
  [29, 15, 26, 23, 12], // FR
  [27, 24, 44, 21, 41], // FL
  [35, 51, 17, 48, 14], // BR
  [33, 42, 53, 50, 39], // BL
];

/**
 * The comparison displays the engine's requested and achieved opening.
 * Exact replay alone does not prove the label: a solved full sequence can
 * still attach false opening telemetry. Check the original request and the
 * actual first phase's cross and pair count in its current physical hold.
 * More pairs can happen incidentally; we only require the claimed minimum.
 */
export function isVerifiedOpeningCandidate(
  result: SolverResult, initialState: string, crossColor: CrossColor, requested: OpeningMode
): boolean {
  if (!isReplayableSolution(result, initialState)) return false;
  const opening = result.opening;
  const phase = result.phases[0];
  if (!phase || opening.requested !== requested) return false;
  const target = requested === "auto" ? "xxxxcross" : requested;
  const achieved = opening.achieved === "none" ? "cross" : opening.achieved;
  const pairs = OPENING_PAIRS.get(achieved);
  const targetPairs = OPENING_PAIRS.get(target);
  if (pairs === undefined || targetPairs === undefined || pairs > targetPairs ||
    opening.target !== target || phase.name.split("_")[0] !== achieved) return false;
  // The Rust pipeline uses "none" for an unavailable explicit extended
  // opening that still falls back to a valid Cross. Auto reports Cross.
  if (opening.achieved === "none" && (requested === "auto" || requested === "cross")) return false;
  const expectedFallback = requested === "auto" ? achieved === "cross" : opening.achieved !== target;
  if (opening.did_fallback !== expectedFallback) return false;

  try {
    const crossFace = FACES.find((_, index) => phase.state_after[index * 9 + 4] === crossColor);
    if (!crossFace) return false;
    const held = orientForCross(phase.state_after, crossFace);
    const matches = (index: number) => held[index] === held[Math.floor(index / 9) * 9 + 4];
    return CROSS_STICKERS.every(matches) &&
      SLOT_STICKERS.filter(slot => slot.every(matches)).length >= pairs;
  } catch {
    return false;
  }
}

export function sameSolutionSequence(first: SolverResult, second: SolverResult): boolean {
  return parseFastMoves(first.trace.map(step => step.move).join(" ")).join(" ") ===
    parseFastMoves(second.trace.map(step => step.move).join(" ")).join(" ");
}

/** Count notation tokens as written, not ETM, speed, effort or a claimed fingertrick score. */
export function solutionMeasures(result: SolverResult) {
  const moves = result.trace.map(step => step.move);
  const rotation = (move: string) => /^[xyz](?:2|')?$/.test(move);
  const rotationCount = moves.filter(rotation).length;
  const opening = result.phases[0]?.moves ?? [];
  return {
    turns: moves.length - rotationCount,
    rotations: rotationCount,
    openingTurns: opening.filter(move => !rotation(move)).length,
  };
}
