import { applyFastMoves, FAST_MOVE_NAMES, invertAlgorithm, isSolvedAnyOrientation } from "@/lib/fastCube";
import { heldMove, orientForCross, rotationBetween } from "@/lib/scrambleOrientation";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import { isReplayableSolution } from "./solutionComparison";
import { MAX_USER_SOLUTION_CHARS, MAX_USER_SOLUTION_MOVES, parseUserSolution } from "./userSolutionComparison";

type RewriteError = "tooLong" | "notation" | "equivalence" | "reference" | "unsolved";
type RotationRewrite =
  | { ok: false; reason: RewriteError }
  | { ok: true; moves: string[]; residualRotation: string; originalTurns: number; originalRotations: number };

const isRotation = (move: string) => /^[xyz](?:2|')?$/.test(move);
// Unlike a solved cube's repeated colours, unique stickers distinguish every permutation.
const labelledCube = Array.from({ length: 54 }, (_, index) => String.fromCharCode(0x4e00 + index)).join("");
const effect = (notation: string) => applyFastMoves(labelledCube, notation);
const join = (...parts: string[]) => parts.filter(Boolean).join(" ");

/**
 * Factor rotations to the right: orientation * move =
 * (orientation * move * inverse(orientation)) * orientation.
 * Map the conjugation to exactly one legal nonrotation token using full
 * sticker permutations; this handles face, wide and slice moves uniformly.
 * No move simplification or ergonomic heuristic is used.
 */
export function rewriteRotationTokens(tokens: readonly string[]): RotationRewrite {
  if (tokens.length > MAX_USER_SOLUTION_MOVES ||
    tokens.reduce((length, token) => length + token.length + 1, 0) > MAX_USER_SOLUTION_CHARS + 1)
    return { ok: false, reason: "tooLong" };
  const normalized: string[] = [];
  for (const token of tokens) {
    const parsed = parseUserSolution(token);
    if (!parsed.ok || parsed.moves.length !== 1) return { ok: false, reason: "notation" };
    normalized.push(parsed.moves[0]!);
  }
  const output: string[] = [];
  let orientation = "";
  let rotations = 0;
  try {
    // Construct only on explicit request, and only if orientation actually changes.
    let moveByEffect: Map<string, string> | null = null;
    const remapCache = new Map<string, string>();
    const rotationCache = new Map<string, string>();
    for (const move of normalized) {
      if (isRotation(move)) {
        const key = join(orientation, move);
        let next = rotationCache.get(key);
        if (next === undefined) {
          next = rotationBetween("", key);
          rotationCache.set(key, next);
        }
        orientation = next;
        rotations += 1;
        continue;
      }
      if (!orientation) {
        output.push(move);
        continue;
      }
      const cacheKey = `${orientation}|${move}`;
      let mapped = remapCache.get(cacheKey);
      if (!mapped) {
        moveByEffect ??= new Map(FAST_MOVE_NAMES.filter(name => !isRotation(name)).map(name => [effect(name), name]));
        mapped = moveByEffect.get(effect(join(orientation, move, invertAlgorithm(orientation))));
        if (!mapped) return { ok: false, reason: "equivalence" };
        remapCache.set(cacheKey, mapped);
      }
      output.push(mapped);
    }
    // Independently verify all sticker identities, not just visible solved colours.
    if (output.length !== normalized.length - rotations || output.some(isRotation) ||
      effect(normalized.join(" ")) !== effect(join(output.join(" "), orientation)))
      return { ok: false, reason: "equivalence" };
  } catch {
    return { ok: false, reason: "equivalence" };
  }
  return { ok: true, moves: output, residualRotation: orientation, originalTurns: normalized.length - rotations, originalRotations: rotations };
}

/** Only expose a rotation-free sequence for a verified full solution in the exact Follow grip. */
export function rotationFreeSolution(
  reference: SolverResult,
  initialState: string,
  crossColor: CrossColor
): RotationRewrite {
  if (reference.trace.length > MAX_USER_SOLUTION_MOVES) return { ok: false, reason: "tooLong" };
  if (!isReplayableSolution(reference, initialState)) return { ok: false, reason: "reference" };
  try {
    const held = orientForCross(initialState, crossColor);
    const originalMoves = reference.trace.map(step => heldMove(step.move, crossColor));
    const result = rewriteRotationTokens(originalMoves);
    if (!result.ok) return result;
    const originalEnd = applyFastMoves(held, originalMoves.join(" "));
    const rewrittenEnd = applyFastMoves(held, result.moves.join(" "));
    if (!isSolvedAnyOrientation(originalEnd) || !isSolvedAnyOrientation(rewrittenEnd))
      return { ok: false, reason: "unsolved" };
    // The final hold may differ, but the residual rotation must give the
    // exact same state as the original, not just a different solved pattern.
    if (applyFastMoves(rewrittenEnd, result.residualRotation) !== originalEnd)
      return { ok: false, reason: "equivalence" };
    return result;
  } catch {
    return { ok: false, reason: "equivalence" };
  }
}
