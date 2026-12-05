import { Move } from "cubing/alg";
import { MethodUnavailableError, type MethodPhase, type MoveTable, type OrbitSizes, type PuzzleState } from "./methodSolver";
import { KPUZZLE_IDS, SPECS, methodPhases, type MethodPuzzleId, type PatternData } from "./methodPlan";
import { solveMethodPhases } from "./methodEngine";

export { MethodUnavailableError };
export { methodPhases, specFor, usesMethodSolver } from "./methodPlan";
export type { MethodPuzzleId, PatternData } from "./methodPlan";

export async function solveWithMethod(
  puzzle: MethodPuzzleId,
  scramble: string | null,
  patternData: PatternData | null
): Promise<MethodPhase[]> {
  const [{ puzzles }, { Alg }] = await Promise.all([import("cubing/puzzles"), import("cubing/alg")]);
  const kpuzzle = await puzzles[KPUZZLE_IDS[puzzle]].kpuzzle();
  const data = (
    patternData ?? kpuzzle.defaultPattern().applyAlg(new Alg(scramble ?? "")).patternData
  ) as PatternData;
  const start: PuzzleState = Object.fromEntries(
    Object.entries(data).map(([orbit, value]) => [
      orbit,
      { pieces: [...value.pieces], orientation: [...value.orientation] },
    ])
  );
  const sizes: OrbitSizes = Object.fromEntries(
    kpuzzle.definition.orbits.map(orbit => [orbit.orbitName, orbit.numOrientations])
  );
  const names = new Set<string>();
  for (const stage of SPECS[puzzle].stages) for (const move of stage.moves) names.add(move);
  const moves: MoveTable = {};
  for (const name of names) {
    moves[name] = kpuzzle.moveToTransformation(new Move(name)).transformationData as MoveTable[string];
  }
  return solveMethodPhases(puzzle, start, { moves, sizes });
}
