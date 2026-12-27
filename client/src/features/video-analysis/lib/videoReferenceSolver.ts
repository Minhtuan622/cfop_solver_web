import { WasmSolverEngine } from "@/lib/solverEngine";
import { compareVideoReference, type VideoReferenceInput, type VideoReferenceComparison } from "./videoReferenceComparison";

/** Own the engine for this optional comparison only; never cancel the user's
 * global solver or leave a worker running after timeout/unmount. */
export async function solveVideoReference(input: VideoReferenceInput, signal: AbortSignal): Promise<VideoReferenceComparison> {
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
  const engine = new WasmSolverEngine();
  const stop = () => engine.dispose();
  signal.addEventListener("abort", stop, { once: true });
  try {
    const result = await engine.solve({ kind: "state", value: input.initialState, crossColor: "D", opening: "cross", lastLayer: "oll_pll", openingDepth: 8, openingFindResult: false, directNodeBudget: 5000, excludedSlots: [] });
    if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
    return compareVideoReference(input, result);
  } finally {
    signal.removeEventListener("abort", stop);
    engine.dispose();
  }
}
