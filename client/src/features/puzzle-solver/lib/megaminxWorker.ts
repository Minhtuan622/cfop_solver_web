import init, { minxPlaceSearch } from "@solver-wasm/solver_wasm.js";
import wasmUrl from "@solver-wasm/solver_wasm_bg.wasm?url";
import {
  setMinxNativeSearch,
  solveMinxPattern,
  type MinxMoves,
  type MinxNativeSearch,
  type MinxPattern,
  type MinxPhase,
} from "./megaminxSolver";

export type MinxWorkerRequest = { id: number; pattern: MinxPattern; moves: MinxMoves };
export type MinxWorkerResponse =
  | { id: number; ok: true; phases: MinxPhase[]; rotation: string[] }
  | { id: number; ok: false; error: string };

// Tải bản Rust của bước tìm kiếm. Không tải được (mạng lỗi, trình duyệt cũ) thì vẫn giải bằng bản TypeScript.
const nativeReady: Promise<void> = (async () => {
  try {
    await init({ module_or_path: wasmUrl });
    setMinxNativeSearch(minxPlaceSearch as MinxNativeSearch);
  } catch {
    setMinxNativeSearch(null);
  }
})();

self.onmessage = async (event: MessageEvent<MinxWorkerRequest>) => {
  const { id, pattern, moves } = event.data;
  await nativeReady;
  try {
    const { phases, rotation } = solveMinxPattern(pattern, name => moves[name]);
    (self as unknown as Worker).postMessage({ id, ok: true, phases, rotation } satisfies MinxWorkerResponse);
  } catch (error) {
    (self as unknown as Worker).postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.name : String(error),
    } satisfies MinxWorkerResponse);
  }
};
