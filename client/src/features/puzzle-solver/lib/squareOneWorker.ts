import init, { squareOneSolve } from "@solver-wasm/solver_wasm.js";
import wasmUrl from "@solver-wasm/solver_wasm_bg.wasm?url";
import { assertSquareOneState } from "@/lib/squareOneModel";
import { solveSquareOneState, type SquareOnePhase } from "./squareOneSolver";

export type SquareOneWorkerRequest = { id: number; state: number[]; equatorFlipped: boolean };
export type SquareOneWorkerResponse =
  | { id: number; ok: true; phases: SquareOnePhase[] }
  | { id: number; ok: false; error: string };

// Giải bằng bản Rust. Không tải được wasm (mạng lỗi, trình duyệt cũ) hoặc bản Rust báo lỗi thì giải bằng bản TypeScript.
const nativeReady: Promise<boolean> = init({ module_or_path: wasmUrl }).then(
  () => true,
  () => false
);

function solveNative(state: number[], equatorFlipped: boolean): SquareOnePhase[] | null {
  try {
    return squareOneSolve(Uint8Array.from(state), equatorFlipped).phases;
  } catch (error) {
    console.warn("[square-one] bản Rust lỗi, chuyển sang bản TypeScript", error);
    return null;
  }
}

self.onmessage = async (event: MessageEvent<SquareOneWorkerRequest>) => {
  const { id, state, equatorFlipped } = event.data;
  try {
    assertSquareOneState(state);
    const phases =
      ((await nativeReady) && solveNative(state, equatorFlipped)) || solveSquareOneState(state, { equatorFlipped });
    (self as unknown as Worker).postMessage({ id, ok: true, phases } satisfies SquareOneWorkerResponse);
  } catch (error) {
    (self as unknown as Worker).postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.name : String(error),
    } satisfies SquareOneWorkerResponse);
  }
};
