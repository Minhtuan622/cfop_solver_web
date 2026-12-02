import { describe, expect, it } from "vitest";
import { applyNxnMoves, nxnSolvedState } from "@/lib/nxnCube";
import { SOLVED_FAST_STATE } from "@/lib/fastCube";
import {
  FourByFourScrambleError,
  PARITY_ALGS,
  reduceToThreeByThree,
  simplifyTokens,
  solveFourByFourScramble,
  threeByThreeParity,
} from "./fourByFourReduction";
import { EDGE_MACRO_SOURCE } from "./fourByFourEdgeMacros";
import { CENTER_MACRO_SOURCE } from "./fourByFourCenterMacros";

function randomScramble(seed: number, length: number) {
  let value = seed * 7919 + 13;
  const next = () => (value = (value * 1103515245 + 12345) % 2147483648);
  const faces = ["R", "L", "U", "D", "F", "B"];
  const out: string[] = [];
  let last = "";
  while (out.length < length) {
    const face = faces[next() % 6]!;
    if (face === last) continue;
    last = face;
    const wide = next() % 3 === 0 ? "w" : "";
    out.push(face + wide + ["", "'", "2"][next() % 3]);
  }
  return out.join(" ");
}

const SOLVED = nxnSolvedState(4);
const toState = (text: string) => Uint8Array.from(text, letter => "URFDLB".indexOf(letter));

describe("4×4 Reduction", () => {
  it("giải nhiều scramble ngẫu nhiên và chia đủ giai đoạn Reduction", async () => {
    const parityPhases: boolean[] = [];
    for (let seed = 1; seed <= 12; seed += 1) {
      const scramble = randomScramble(seed, 40);
      const result = await solveFourByFourScramble(scramble);
      const solved = applyNxnMoves(4, applyNxnMoves(4, SOLVED, scramble), result.moves.join(" "));
      expect(solved).toBe(SOLVED);
      const names = result.phases.map(phase => phase.name);
      expect(names).toContain("redCenters");
      expect(names).toContain("redEdges");
      expect(names).toContain("lblCorners");
      expect(result.phases.flatMap(phase => phase.moves)).toEqual(result.moves);
      parityPhases.push(names.includes("redParity"));
    }
    // Có cả scramble gặp parity lẫn scramble không gặp.
    expect(parityPhases).toContain(true);
    expect(parityPhases).toContain(false);
  }, 120_000);

  it("khối bị xoay cả khối vẫn giải được", async () => {
    const result = await solveFourByFourScramble("x y' R U R' U' Rw U2 Rw'");
    const start = applyNxnMoves(4, SOLVED, "x y' R U R' U' Rw U2 Rw'");
    expect(applyNxnMoves(4, start, result.moves.join(" "))).toBe(SOLVED);
  }, 60_000);

  it("khối đã giải không cần nước nào", async () => {
    const result = await solveFourByFourScramble("R R'");
    expect(result.moves).toEqual([]);
  });

  it("scramble sai báo lỗi", async () => {
    await expect(solveFourByFourScramble("")).rejects.toBeInstanceOf(FourByFourScrambleError);
    await expect(solveFourByFourScramble("R U Q")).rejects.toBeInstanceOf(FourByFourScrambleError);
    await expect(solveFourByFourScramble("M")).rejects.toBeInstanceOf(FourByFourScrambleError);
  });

  it("macro parity đúng tác dụng và giữ khối đã reduce", () => {
    const oll = applyNxnMoves(4, SOLVED, PARITY_ALGS.oll);
    expect(threeByThreeParity(reduceToThreeByThree(toState(oll)))).toEqual({ oll: true, pll: false });
    const pll = applyNxnMoves(4, SOLVED, PARITY_ALGS.pll);
    expect(threeByThreeParity(reduceToThreeByThree(toState(pll)))).toEqual({ oll: false, pll: true });
    expect(threeByThreeParity(SOLVED_FAST_STATE)).toEqual({ oll: false, pll: false });
  });

  it("các macro tìm sẵn chỉ dùng nước hợp lệ và đổi chỗ khối", () => {
    for (const source of [...EDGE_MACRO_SOURCE, ...CENTER_MACRO_SOURCE]) {
      const result = applyNxnMoves(4, SOLVED, source);
      expect(result).not.toBe(SOLVED);
    }
  });

  it("simplifyTokens hiểu lớp rộng và lớp trong", () => {
    expect(simplifyTokens(["Rw", "Rw", "R", "R'"])).toEqual(["Rw2"]);
    expect(simplifyTokens(["2R", "2R'", "U"])).toEqual(["U"]);
    expect(simplifyTokens(["R", "Rw"])).toEqual(["R", "Rw"]);
  });
});
