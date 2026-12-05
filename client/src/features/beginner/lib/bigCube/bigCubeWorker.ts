import init, { bigCubeBld, bigCubeSolve, solve } from "@solver-wasm/solver_wasm.js";
import wasmUrl from "@solver-wasm/solver_wasm_bg.wasm?url";
import { mapCfopPhases, type ThreeByThreeSolver } from "../fourByFourYauHoya";
import type { BigBldSolution } from "./bigCubeBld";
import { threeByThreeToBigMoves } from "./bigCubeSolver";

export type BigCubeEngineMethod = "red" | "yau" | "hoya" | "bld";
export type BigCubeWorkerRequest = { id: number; n: number; method: BigCubeEngineMethod; facelets: string };
export type BigCubeWorkerResponse =
  | { id: number; ok: true; solution: BigBldSolution }
  | { id: number; ok: false; error: string };

// Giải bằng bản Rust. Không tải được wasm hoặc bản Rust lỗi ngoài dự kiến thì giải bằng bản TypeScript.
const nativeReady: Promise<boolean> = init({ module_or_path: wasmUrl }).then(
  () => true,
  () => false
);

/** Lỗi bản Rust trả về khi trạng thái không giải được hay sai: bản TS cũng sẽ báo y như vậy. */
const EXPECTED_CODES = new Set(["unsolvable", "invalid_input"]);

function wasmCfop(n: number): ThreeByThreeSolver {
  return async facelets => {
    const result = solve(facelets, {
      crossColor: "D",
      opening: "cross",
      lastLayer: "oll_pll",
      openingDepth: 8,
      openingFindResult: false,
      directNodeBudget: 5000,
      excludedSlots: [],
      timeBudgetSec: 40,
      nodeBudget: 400_000,
    }) as { phases: { name: string; moves: string[] }[] };
    const phases = mapCfopPhases(result.phases).map(phase => ({ ...phase, moves: threeByThreeToBigMoves(n, phase.moves) }));
    return { moves: phases.flatMap(phase => phase.moves), phases };
  };
}

const noCfop: ThreeByThreeSolver = async () => {
  throw new Error("CFOP không chạy được");
};

async function solveTs(n: number, method: BigCubeEngineMethod, facelets: string, wasmOk: boolean): Promise<BigBldSolution> {
  if (method === "bld") return (await import("./bigCubeBld")).solveBigCubeBld(n, facelets);
  const { solveBigCubeMethod } = await import("./bigCubeSolver");
  // Không có CFOP thì `solveThreeByThree` tự rơi về layer-by-layer.
  return solveBigCubeMethod(n, method, facelets, wasmOk ? wasmCfop(n) : noCfop);
}

type NativeError = { code?: string; message?: string };

self.onmessage = async (event: MessageEvent<BigCubeWorkerRequest>) => {
  const { id, n, method, facelets } = event.data;
  const post = (response: BigCubeWorkerResponse) => (self as unknown as Worker).postMessage(response);
  const wasmOk = await nativeReady;
  if (wasmOk) {
    try {
      const solution = method === "bld" ? bigCubeBld(n, facelets) : bigCubeSolve(n, method, facelets);
      post({ id, ok: true, solution });
      return;
    } catch (error) {
      const native = error as NativeError | null;
      if (native?.code && EXPECTED_CODES.has(native.code)) {
        post({ id, ok: false, error: native.message ?? native.code });
        return;
      }
      console.warn("[big-cube] bản Rust lỗi, chuyển sang bản TypeScript", error);
    }
  }
  try {
    post({ id, ok: true, solution: await solveTs(n, method, facelets, wasmOk) });
  } catch (error) {
    post({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};
