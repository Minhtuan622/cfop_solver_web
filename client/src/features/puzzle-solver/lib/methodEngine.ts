import { MethodUnavailableError, type MethodPhase, type MoveTable, type OrbitSizes, type PuzzleState } from "./methodSolver";
import { methodPhases, type MethodPuzzleId } from "./methodPlan";
import type { MethodWorkerRequest, MethodWorkerResponse } from "./methodWorker";

type Context = { moves: MoveTable; sizes: OrbitSizes };

class WorkerCrash extends Error {}

let worker: Worker | null = null;
let nextId = 1;

function getWorker(): Worker {
  worker ??= new Worker(new URL("./methodWorker.ts", import.meta.url), { type: "module" });
  return worker;
}

function runInWorker(puzzle: MethodPuzzleId, start: PuzzleState, context: Context): Promise<MethodPhase[]> {
  const target = getWorker();
  const id = nextId++;
  return new Promise<MethodPhase[]>((resolve, reject) => {
    const cleanup = () => {
      target.removeEventListener("message", onMessage);
      target.removeEventListener("error", onError);
    };
    const onMessage = (event: MessageEvent<MethodWorkerResponse>) => {
      if (event.data.id !== id) return;
      cleanup();
      if (event.data.ok) resolve(event.data.phases);
      else reject(event.data.unavailable ? new MethodUnavailableError(event.data.error) : new Error(event.data.error));
    };
    const onError = (event: ErrorEvent) => {
      cleanup();
      worker?.terminate();
      worker = null;
      reject(new WorkerCrash(event.message || "method-worker-failed"));
    };
    target.addEventListener("message", onMessage);
    target.addEventListener("error", onError);
    target.postMessage({ id, puzzle, start, context } satisfies MethodWorkerRequest);
  });
}

// Runs the staged search off the main thread; without Worker support (or when
// the worker cannot start) it falls back to running on the calling thread.
export async function solveMethodPhases(
  puzzle: MethodPuzzleId,
  start: PuzzleState,
  context: Context
): Promise<MethodPhase[]> {
  if (typeof Worker === "undefined") return methodPhases(puzzle, start, context);
  try {
    return await runInWorker(puzzle, start, context);
  } catch (error) {
    if (!(error instanceof WorkerCrash)) throw error;
    return methodPhases(puzzle, start, context);
  }
}
