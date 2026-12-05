import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { nxnStateFromScramble } from "@/lib/nxnCube";
import { mapCfopPhases, type ThreeByThreeSolver } from "../fourByFourYauHoya";
import { solveBigCubeBld } from "./bigCubeBld";
import { solveFourByFourBld } from "../fourByFourBld";
import { solveFourByFour } from "../fourByFourReduction";
import { solveFourByFourMethod } from "../fourByFourYauHoya";
import { CENTER_MACRO_SOURCE } from "../fourByFourCenterMacros";
import { EDGE_MACRO_SOURCE } from "../fourByFourEdgeMacros";
import { BIG_CUBE_MACROS } from "./bigCubeMacros";
import { solveBigCubeMethod, threeByThreeToBigMoves, type BigCubeMethod } from "./bigCubeSolver";

// Bản Rust (`bigCubeSolve`, `bigCubeBld`) phải cho đúng từng nước như bản TS trên cùng trạng thái.

beforeAll(() => {
  const file = path.resolve(import.meta.dirname, "../../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm");
  wasm.initSync({ module: readFileSync(file) });
});

const cfopFor = (N: number): ThreeByThreeSolver => async facelets => {
  const result = wasm.solve(facelets, {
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
  const phases = mapCfopPhases(result.phases).map(phase => ({ ...phase, moves: threeByThreeToBigMoves(N, phase.moves) }));
  return { moves: phases.flatMap(phase => phase.moves), phases };
};

const FACES = ["U", "R", "F", "D", "L", "B"];
function randomScramble(seed: number, length: number) {
  let value = seed * 7919 + 13;
  const next = () => (value = (value * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const out: string[] = [];
  for (let i = 0; i < length; i += 1) {
    const face = FACES[Math.floor(next() * 6)]!;
    const kind = next();
    const depth = kind < 0.25 ? "2" : kind < 0.4 ? "3" : "";
    const wide = kind > 0.6 ? "w" : "";
    out.push(`${depth}${face}${depth ? "" : wide}${["", "'", "2"][Math.floor(next() * 3)]}`);
  }
  return out.join(" ");
}

const strip = (phases: { name: string; moves: string[]; note?: string }[]) =>
  phases.map(({ name, moves, note }) => (note === undefined ? { name, moves } : { name, moves, note }));

describe.each([5, 6, 7])("%d×%d Rust khớp TS", N => {
  it.each(["red", "yau", "hoya"] as BigCubeMethod[])("%s", async method => {
    for (const seed of [1, 2, 3]) {
      const facelets = nxnStateFromScramble(N, randomScramble(seed, 60));
      const ts = await solveBigCubeMethod(N, method, facelets, cfopFor(N));
      const native = wasm.bigCubeSolve(N, method, facelets);
      expect(native.moves, `seed ${seed}`).toEqual(ts.moves);
      expect(strip(native.phases)).toEqual(strip(ts.phases));
    }
  }, 120_000);

  it("bld", () => {
    for (const seed of [1, 2]) {
      const facelets = nxnStateFromScramble(N, randomScramble(seed, 60));
      const ts = solveBigCubeBld(N, facelets);
      const native = wasm.bigCubeBld(N, facelets);
      expect(native.moves, `seed ${seed}`).toEqual(ts.moves);
      expect(strip(native.phases)).toEqual(strip(ts.phases));
    }
  }, 120_000);
});

describe("4×4 Rust khớp TS", () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  it("red (LBL cho 3×3 cuối)", () => {
    for (const seed of seeds) {
      const facelets = nxnStateFromScramble(4, randomScramble(seed, 40));
      const ts = solveFourByFour(facelets);
      const native = wasm.bigCubeSolve(4, "red", facelets);
      expect(native.moves, `seed ${seed}`).toEqual(ts.moves);
      expect(strip(native.phases)).toEqual(strip(ts.phases));
    }
  }, 120_000);

  it.each(["yau", "hoya"] as const)("%s", async method => {
    for (const seed of seeds) {
      const facelets = nxnStateFromScramble(4, randomScramble(seed, 40));
      const ts = await solveFourByFourMethod(method, facelets, cfopFor(4));
      const native = wasm.bigCubeSolve(4, method, facelets);
      expect(native.moves, `seed ${seed}`).toEqual(ts.moves);
      expect(strip(native.phases)).toEqual(strip(ts.phases));
    }
  }, 120_000);

  it("bld", () => {
    for (const seed of seeds) {
      const facelets = nxnStateFromScramble(4, randomScramble(seed, 40));
      const ts = solveFourByFourBld(facelets);
      const native = wasm.bigCubeBld(4, facelets);
      expect(native.moves, `seed ${seed}`).toEqual(ts.moves);
      expect(strip(native.phases)).toEqual(strip(ts.phases));
    }
  }, 120_000);

  it("báo lỗi như bản TS với trạng thái sai", () => {
    // Đổi chỗ hai nhãn dán của cùng một góc (U và R ở góc URF): trạng thái không giải được.
    const solved = nxnStateFromScramble(4, "R U R'");
    const stickers = solved.split("");
    [stickers[15], stickers[16]] = [stickers[16]!, stickers[15]!];
    const broken = stickers.join("");
    expect(() => solveFourByFour(broken)).toThrow();
    expect(() => solveFourByFourBld(broken)).toThrow();
    for (const call of [() => wasm.bigCubeSolve(4, "red", broken), () => wasm.bigCubeBld(4, broken)]) {
      expect(call).toThrow(expect.objectContaining({ code: "unsolvable" }));
    }
    expect(() => wasm.bigCubeBld(4, "U".repeat(96))).toThrow(expect.objectContaining({ code: "unsolvable" }));
  });
});

it("macro Rust sinh từ bigCubeMacros.ts không bị lệch", () => {
  const generated = readFileSync(
    path.resolve(import.meta.dirname, "../../../../../../packages/solver/big-cube/src/macros.rs"),
    "utf8"
  );
  const quoted = (block: string) => block.split("\n").filter(line => /^\s+".*",$/.test(line)).map(line => JSON.parse(line.trim().slice(0, -1)));
  const [bigPart, fourPart] = generated.split("pub const FOUR_CENTER_MACROS");
  const [centerPart, edgePart] = fourPart.split("pub const FOUR_EDGE_MACROS");
  expect(quoted(bigPart)).toEqual(
    expect.arrayContaining(Object.values(BIG_CUBE_MACROS).flatMap(orbits => Object.values(orbits).flat()))
  );
  expect(quoted(bigPart)).toHaveLength(Object.values(BIG_CUBE_MACROS).flatMap(orbits => Object.values(orbits).flat()).length);
  expect(quoted(centerPart)).toEqual([...CENTER_MACRO_SOURCE]);
  expect(quoted(edgePart)).toEqual([...EDGE_MACRO_SOURCE]);
});
