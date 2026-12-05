import { MethodUnavailableError, type MethodPhase, type MoveTable, type OrbitSizes, type PuzzleState } from "./methodSolver";
import { methodPhases, type MethodPuzzleId } from "./methodPlan";

export type MethodWorkerRequest = {
  id: number;
  puzzle: MethodPuzzleId;
  start: PuzzleState;
  context: { moves: MoveTable; sizes: OrbitSizes };
};
export type MethodWorkerResponse =
  | { id: number; ok: true; phases: MethodPhase[] }
  | { id: number; ok: false; unavailable: boolean; error: string };

self.onmessage = (event: MessageEvent<MethodWorkerRequest>) => {
  const { id, puzzle, start, context } = event.data;
  let response: MethodWorkerResponse;
  try {
    response = { id, ok: true, phases: methodPhases(puzzle, start, context) };
  } catch (error) {
    response = {
      id,
      ok: false,
      unavailable: error instanceof MethodUnavailableError,
      error: error instanceof Error ? error.message : String(error),
    };
  }
  (self as unknown as Worker).postMessage(response);
};
