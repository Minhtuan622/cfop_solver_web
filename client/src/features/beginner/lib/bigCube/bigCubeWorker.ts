import init, { bigCubeBld, bigCubeSolve, solve } from "@solver-wasm/solver_wasm.js";
import wasmUrl from "@solver-wasm/solver_wasm_bg.wasm?url";
import { mapCfopPhases, type ThreeByThreeSolver } from "../fourByFourYauHoya";
import type { BigBldSolution } from "./bigCubeBld";
import { solveBigCubeTs } from "./bigCubeTs";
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

// Không có CFOP thì `solveThreeByThree` tự rơi về layer-by-layer.
const noCfop: ThreeByThreeSolver = async () => {
  throw new Error("CFOP không chạy được");
};

type NativeError = { code?: string; message?: string };

const ENGINE_METHODS: readonly BigCubeEngineMethod[] = ["red", "yau", "hoya", "bld"];

/** Chỉ nhận yêu cầu đúng dạng: n từ 4 tới 7, phương pháp đã biết, chuỗi nhãn dán. */
function isValidRequest(data: BigCubeWorkerRequest): boolean {
  return (
    Number.isInteger(data.n) &&
    data.n >= 4 &&
    data.n <= 7 &&
    ENGINE_METHODS.includes(data.method) &&
    typeof data.facelets === "string"
  );
}

self.onmessage = async (event: MessageEvent<BigCubeWorkerRequest>) => {
  const { id, n, method, facelets } = event.data;
  const post = (response: BigCubeWorkerResponse) => (self as unknown as Worker).postMessage(response);
  if (!isValidRequest(event.data)) {
    post({ id, ok: false, error: "invalid_input" });
    return;
  }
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
    post({ id, ok: true, solution: await solveBigCubeTs(n, method, facelets, wasmOk ? wasmCfop(n) : noCfop) });
  } catch (error) {
    post({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};
