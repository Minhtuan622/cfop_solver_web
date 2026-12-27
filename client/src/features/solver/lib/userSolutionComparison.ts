import { applyFastMoves, isSolvedAnyOrientation } from "@/lib/fastCube";
import { heldMove, orientForCross } from "@/lib/scrambleOrientation";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import { moveFamilyProfile, type MoveFamilyProfile } from "./moveFamilyProfile";
import { isReplayableSolution } from "./solutionComparison";

export const MAX_USER_SOLUTION_CHARS = 4096;
export const MAX_USER_SOLUTION_MOVES = 512;
export const SOLUTION_MILESTONES = ["cross", "f2l", "oll", "solved"] as const;
export type SolutionMilestone = typeof SOLUTION_MILESTONES[number];
export type SolutionCompareError = "empty" | "tooLong" | "notation" | "unsolved" | "reference";
type ParsedMoves = { ok: true; moves: string[] } | { ok: false; reason: SolutionCompareError };

export type ObservedMilestone = {
  /** Cumulative written tokens (not seconds) before this milestone was first observed. */
  first: number;
  /** A later observed state no longer matched the same predicate. */
  laterLost: boolean;
};

export type UserSolutionMeasures = {
  turns: number;
  rotations: number;
  milestones: Record<SolutionMilestone, ObservedMilestone>;
  profile: MoveFamilyProfile;
};

export type UserSolutionComparison =
  | { ok: true; reference: UserSolutionMeasures; submitted: UserSolutionMeasures }
  | { ok: false; reason: SolutionCompareError };

const CENTERS = [4, 13, 22, 31, 40, 49] as const;
const FACES = ["U", "R", "F", "D", "L", "B"] as const;
const CROSS_STICKERS = [28, 25, 32, 16, 34, 52, 30, 43] as const;
const sideLowerRows = [1, 2, 4, 5].flatMap(face => [3, 4, 5, 6, 7, 8].map(i => face * 9 + i));

/** Deliberately strict: whitespace-separated individual moves, no comments or macro expansion. */
export function parseUserSolution(text: string): ParsedMoves {
  if (text.length > MAX_USER_SOLUTION_CHARS) return { ok: false, reason: "tooLong" };
  const tokens = text.trim() ? text.trim().split(/\s+/) : [];
  if (!tokens.length) return { ok: false, reason: "empty" };
  if (tokens.length > MAX_USER_SOLUTION_MOVES) return { ok: false, reason: "tooLong" };
  const moves: string[] = [];
  for (const token of tokens) {
    const normalized = token.replace(/[’′]/g, "'").replace(/2'$/, "2").replace(/^([URFDLB])w/, (_, face: string) => face.toLowerCase());
    if (!/^[URFDLBurfdlbMESxyz](?:2|')?$/.test(normalized)) return { ok: false, reason: "notation" };
    moves.push(normalized);
  }
  return { ok: true, moves };
}

/**
 * Use the selected physical cross colour even if the cube is rotated or a
 * slice/wide move changes centre positions. Normalize only the hold, then
 * compare stickers to their *current face centres*, not fixed letter labels.
 * This makes all boundaries invariant under a pure cube rotation.
 */
function observedPredicates(state: string, crossColor: CrossColor) {
  const crossFace = FACES[CENTERS.findIndex(index => state[index] === crossColor)];
  if (!crossFace) throw new Error("Missing cross centre");
  const held = orientForCross(state, crossFace);
  const matches = (index: number) => held[index] === held[Math.floor(index / 9) * 9 + 4];
  const cross = CROSS_STICKERS.every(matches);
  const f2l = cross && sideLowerRows.every(matches) && Array.from({ length: 9 }, (_, index) => 27 + index).every(matches);
  const oll = f2l && Array.from({ length: 9 }, (_, index) => index).every(matches);
  return { cross, f2l, oll, solved: isSolvedAnyOrientation(held) };
}

/** A solved replay is required; never return partial metrics for an unfinished algorithm. */
function replayMeasures(initialHeld: string, moves: readonly string[], crossColor: CrossColor): UserSolutionMeasures | null {
  const milestones: Record<SolutionMilestone, ObservedMilestone> = {
    cross: { first: -1, laterLost: false },
    f2l: { first: -1, laterLost: false },
    oll: { first: -1, laterLost: false },
    solved: { first: -1, laterLost: false },
  };
  let state = initialHeld;
  let rotations = 0;
  try {
    for (let index = 0; index <= moves.length; index += 1) {
      if (index > 0) {
        const move = moves[index - 1]!;
        if (/^[xyz](?:2|')?$/.test(move)) rotations += 1;
        state = applyFastMoves(state, move);
      }
      const predicates = observedPredicates(state, crossColor);
      for (const name of SOLUTION_MILESTONES) {
        const milestone = milestones[name];
        if (predicates[name] && milestone.first < 0) milestone.first = index;
        else if (!predicates[name] && milestone.first >= 0) milestone.laterLost = true;
      }
    }
  } catch {
    return null;
  }
  if (!isSolvedAnyOrientation(state) || SOLUTION_MILESTONES.some(name => milestones[name].first < 0)) return null;
  const profile = moveFamilyProfile(moves);
  return profile ? { turns: moves.length - rotations, rotations, milestones, profile } : null;
}

export function compareUserSolution(
  reference: SolverResult,
  initialState: string,
  crossColor: CrossColor,
  text: string
): UserSolutionComparison {
  const parsed = parseUserSolution(text);
  if (!parsed.ok) return parsed;
  if (!isReplayableSolution(reference, initialState)) return { ok: false, reason: "reference" };
  // Initial state is the engine's original studio frame. Input follows the
  // same held notation and setup rotation as the Follow UI, not its cursor.
  const initialHeld = orientForCross(initialState, crossColor);
  const referenceMoves = reference.trace.map(step => heldMove(step.move, crossColor));
  const engine = replayMeasures(initialHeld, referenceMoves, crossColor);
  if (!engine) return { ok: false, reason: "reference" };
  const submitted = replayMeasures(initialHeld, parsed.moves, crossColor);
  return submitted ? { ok: true, reference: engine, submitted } : { ok: false, reason: "unsolved" };
}
