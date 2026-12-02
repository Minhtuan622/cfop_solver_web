// @vitest-environment node
import { it, expect } from "vitest";
import { solveOtherPuzzle } from "@/features/puzzle-solver/lib/puzzleSolve";
// Kiểm chứng chéo: mô hình `nxnCube` và kpuzzle của cubing (bộ đọc ký hiệu của khối 3D) phải cho cùng kết quả.
it("kpuzzle 4×4 của cubing xác nhận lời giải 444red", async () => {
  const [{ puzzles }, { Alg }] = await Promise.all([import("cubing/puzzles"), import("cubing/alg")]);
  const kp = await puzzles["4x4x4"].kpuzzle();
  for (const scramble of ["R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'", "L' U' F R U' F2 U R2 U F' R2 F U' R F' U Fw U' R' U Rw U' F2 U F' Uw' R' U' R2 F' U2 Fw2 Uw2 R F' U2 F R2 U2 Rw", "x y2 R U Rw'", "B2 D' L Dw2 Bw' Lw U2"]) {
    const result = await solveOtherPuzzle("444red", scramble);
    const end = kp.defaultPattern().applyAlg(new Alg(scramble)).applyAlg(new Alg(result.solution));
    expect(end.isIdentical(kp.defaultPattern()), scramble).toBe(true);
  }
}, 120000);
