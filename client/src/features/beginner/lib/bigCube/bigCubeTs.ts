import type { ThreeByThreeSolver } from "../fourByFourYauHoya";
import type { BigBldSolution } from "./bigCubeBld";
import type { BigCubeEngineMethod } from "./bigCubeWorker";

/**
 * Bản TypeScript của bộ giải khối lớn (4×4–7×7), dùng làm dự phòng khi bản Rust/WASM không chạy được.
 * `threeSolver` bỏ trống thì dùng CFOP mặc định của từng bộ giải.
 */
export async function solveBigCubeTs(
  n: number,
  method: BigCubeEngineMethod,
  facelets: string,
  threeSolver?: ThreeByThreeSolver
): Promise<BigBldSolution> {
  if (n === 4) {
    if (method === "bld") return (await import("../fourByFourBld")).solveFourByFourBld(facelets);
    if (method === "red") return (await import("../fourByFourReduction")).solveFourByFour(facelets);
    return (await import("../fourByFourYauHoya")).solveFourByFourMethod(method, facelets, threeSolver);
  }
  if (method === "bld") return (await import("./bigCubeBld")).solveBigCubeBld(n, facelets);
  return (await import("./bigCubeSolver")).solveBigCubeMethod(n, method, facelets, threeSolver);
}
