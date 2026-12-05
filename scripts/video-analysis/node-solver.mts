import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { SolverResult } from "../../client/src/lib/solverRuntime";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PKG = path.join(ROOT, "packages", "solver", "solver-wasm", "pkg");

export type CfopPhase = { name: string; moves: string[]; caseId: string | null };

/** Hướng cầm khi giải trong mọi bộ dữ liệu: đảo ở trắng trên xanh lá trước, rồi z2 để cross trắng nằm dưới. */
export const INSPECTION = "z2";

/** Bộ giải CFOP Rust/WASM chạy thẳng trong Node, cùng tuỳ chọn với trang Giải Rubik (cross trắng ở mặt D). */
export async function loadCfopSolver() {
  const wasmFile = path.join(PKG, "solver_wasm_bg.wasm");
  if (!existsSync(wasmFile)) throw new Error("Solver WASM is missing: run `pnpm build:solver` first.");
  const wasm = await import(pathToFileURL(path.join(PKG, "solver_wasm.js")).href);
  wasm.initSync({ module: readFileSync(wasmFile) });
  return {
    solve(scramble: string): CfopPhase[] {
      const stickers = wasm.scrambleToStickers(`${INSPECTION} ${scramble} ${INSPECTION}`);
      const result: SolverResult = wasm.solve(stickers, {
        crossColor: "D",
        opening: "cross",
        lastLayer: "oll_pll",
        openingDepth: 8,
        directNodeBudget: 5000,
        timeBudgetSec: 20,
        nodeBudget: 400000,
      });
      return result.phases.map(phase => ({ name: phase.name, moves: phase.moves, caseId: phase.case_id ?? null }));
    },
  };
}
