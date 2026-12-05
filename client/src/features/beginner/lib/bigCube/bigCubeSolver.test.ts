import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { applyNxnMoves, nxnSolvedState } from "@/lib/nxnCube";
import { mapCfopPhases, type ThreeByThreeSolver } from "../fourByFourYauHoya";
import { solveBigCubeBldScramble } from "./bigCubeBld";
import { getCubeModel, type CubeState } from "./bigCubeModel";
import {
  reduceBigToThreeByThree,
  solveBigCubeMethodScramble,
  threeByThreeToBigMoves,
  type BigCubeMethod,
} from "./bigCubeSolver";

// CFOP thật của bộ giải Rust (chạy đồng bộ trong Node), cross ở mặt D.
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
  const phases = mapCfopPhases(result.phases).map(phase => ({
    ...phase,
    moves: threeByThreeToBigMoves(N, phase.moves),
  }));
  return { moves: phases.flatMap(phase => phase.moves), phases };
};

beforeAll(() => {
  const file = path.resolve(import.meta.dirname, "../../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm");
  wasm.initSync({ module: readFileSync(file) });
});

const FACES = ["U", "R", "F", "D", "L", "B"];
/** `big`: thêm lớp giữa 4X và nước rộng 3Xw (7×7) để đổi cả tâm cố định và tầng cạnh giữa. */
function randomScramble(seed: number, length: number, big = false) {
  let value = seed * 7919 + 13;
  const next = () => (value = (value * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const out: string[] = [];
  for (let i = 0; i < length; i += 1) {
    const face = FACES[Math.floor(next() * 6)]!;
    const kind = next();
    const suffix = ["", "'", "2"][Math.floor(next() * 3)];
    if (big && kind < 0.1) out.push(`4${face}${suffix}`);
    else if (big && kind > 0.9) out.push(`3${face}w${suffix}`);
    else {
      const depth = kind < 0.25 ? "2" : kind < 0.4 ? "3" : "";
      const wide = kind > 0.6 ? "w" : "";
      out.push(`${depth}${face}${depth ? "" : wide}${suffix}`);
    }
  }
  return out.join(" ");
}

describe.each([5, 6, 7])("đổi nước 3×3 sang %d×%d", N => {
  it("M, r, l thành các lớp trong", () => {
    const inner = Array.from({ length: N - 2 }, (_, index) => `${index + 2}R`);
    expect(threeByThreeToBigMoves(N, ["M"])).toEqual(inner.map(move => `${move}'`));
    expect(threeByThreeToBigMoves(N, ["M2"])).toEqual(inner.map(move => `${move}2`));
    expect(threeByThreeToBigMoves(N, ["r", "U"])).toEqual(["R", ...inner, "U"]);
    expect(threeByThreeToBigMoves(N, ["l'"])).toEqual(["L'", ...inner]);
  });

  it("khối N×N khi tâm, cạnh đã ghép trùng khối 3×3 sau cùng dãy nước", () => {
    const tokens = ["R", "U", "M", "r", "l'", "F", "M'", "D2", "r2", "B'"];
    const model = getCubeModel(N);
    const big = model.apply(model.solved(), threeByThreeToBigMoves(N, tokens));
    expect(reduceBigToThreeByThree(N, big)).toBe(applyFastMoves(SOLVED_FAST_STATE, tokens.join(" ")));
  });
});

const METHOD_PHASES: Record<BigCubeMethod, string[]> = {
  red: ["redCenters", "redEdges"],
  yau: ["yauCenters2", "yauCross3", "yauCenters4", "yauCross4", "yauEdges"],
  hoya: ["hoyaCenters4", "hoyaCross", "hoyaCenters2", "hoyaEdges"],
};

describe.each([5, 6, 7])("%d×%d Reduction, Yau, Hoya", N => {
  const SOLVED = nxnSolvedState(N);
  const model = getCubeModel(N);
  const cfop = cfopFor(N);
  // Bắt đầu mỗi bước, các mặt cần có đủ tâm đúng màu sau giai đoạn tâm đó.
  const centerFaces = (name: string): number[] =>
    name === "yauCenters2" ? [3, 0] : name === "hoyaCenters4" ? [1, 4, 3, 5] : [0, 1, 2, 3, 4, 5];

  it.each(["red", "yau", "hoya"] as BigCubeMethod[])("%s giải scramble ngẫu nhiên đúng thứ tự giai đoạn", async method => {
    const order = METHOD_PHASES[method];
    const seeds = N === 5 ? [1, 2, 3, 4, 5, 6] : [1, 2, 3];
    for (const seed of seeds) {
      const scramble = randomScramble(seed, 50, N === 7);
      const result = await solveBigCubeMethodScramble(N, method, scramble, cfop);
      const after = applyNxnMoves(N, applyNxnMoves(N, SOLVED, scramble), result.moves.join(" "));
      expect(after, `seed ${seed}`).toBe(SOLVED);
      const names = result.phases.map(phase => phase.name);
      const methodPhases = names.filter(name => order.includes(name));
      expect(methodPhases.length).toBeGreaterThanOrEqual(2);
      expect(methodPhases).toEqual(order.filter(name => methodPhases.includes(name)));
      // Phần 3×3 chỉ còn F2L, OLL, PLL (Yau, Hoya đã có chữ thập sẵn).
      if (method !== "red") expect(names).not.toContain("cfopCross");
    }
  }, 300_000);

  it.each(["yau", "hoya"] as BigCubeMethod[])("%s giữ nguyên tâm và Cross đã xong ở các giai đoạn sau", async method => {
    const scramble = randomScramble(11, 50, N === 7);
    const result = await solveBigCubeMethodScramble(N, method, scramble, cfop);
    let state: CubeState = Uint8Array.from(applyNxnMoves(N, SOLVED, scramble), letter => "URFDLB".indexOf(letter));
    const doneFaces = new Set<number>();
    const centers = model.orbits.filter(orbit => orbit.kind === "center" && orbit.label !== "fixed");
    for (const phase of result.phases) {
      state = model.apply(state, phase.moves);
      if (/Centers/.test(phase.name)) for (const face of centerFaces(phase.name)) doneFaces.add(face);
      for (const orbit of centers)
        for (const stickers of orbit.pieces) {
          const face = model.faceOf(stickers[0]!);
          if (doneFaces.has(face)) expect(state[stickers[0]!], `${phase.name} ${orbit.label}`).toBe(face);
        }
    }
  }, 120_000);

  it.each(["red", "yau", "hoya"] as BigCubeMethod[])("%s: scramble trống báo lỗi", async method => {
    await expect(solveBigCubeMethodScramble(N, method, "", cfop)).rejects.toThrow();
  });

  it("phương pháp lạ (kể cả tên thuộc prototype) báo lỗi ngay, không gọi hàm khác", async () => {
    for (const method of ["toString", "constructor", "bld"]) {
      await expect(solveBigCubeMethodScramble(N, method as BigCubeMethod, "R U", cfop)).rejects.toThrow(
        "Phương pháp không hợp lệ"
      );
    }
  });
});

describe.each([5, 6, 7])("%d×%d BLD", N => {
  const SOLVED = nxnSolvedState(N);

  it("giải scramble ngẫu nhiên, đủ parity và xoắn góc (khối lẻ còn lật cạnh giữa)", async () => {
    const parity = new Set<string>();
    let twists = 0;
    let flips = 0;
    const seeds = N === 5 ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6];
    for (const seed of seeds) {
      const scramble = randomScramble(seed, 50, N === 7);
      const result = await solveBigCubeBldScramble(N, scramble);
      expect(applyNxnMoves(N, applyNxnMoves(N, SOLVED, scramble), result.moves.join(" ")), `seed ${seed}`).toBe(SOLVED);
      for (const phase of result.phases) {
        if (phase.name === "bldParity") parity.add(phase.moves.join(" "));
        if (phase.name === "bldTwist") twists += 1;
        if (phase.name === "bldFlip") flips += 1;
      }
    }
    expect(parity.size).toBeGreaterThanOrEqual(2);
    expect(twists).toBeGreaterThan(0);
    if (N % 2) expect(flips).toBeGreaterThan(0);
    else expect(flips).toBe(0);
  }, 300_000);

  it("khối đã giải không cần nước nào", async () => {
    const solved = await solveBigCubeBldScramble(N, "R R'");
    expect(solved.moves).toEqual([]);
  });
});
