import { applyFastMoves, isSolvedAnyOrientation, parseFastMoves } from "@/lib/fastCube";
import type { OpeningMode, SolverResult } from "@/lib/solverRuntime";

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
