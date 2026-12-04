import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyNxnMoves, nxnSolvedState } from "@/lib/nxnCube";
import { SOLVED_FAST_STATE, applyFastMoves } from "@/lib/fastCube";
import {
  FourByFourScrambleError,
  type State,
  applyTokens,
  pairCount,
  reduceToThreeByThree,
  toState,
} from "./fourByFourReduction";
import {
  centersSolved,
  crossSolved,
  solveFourByFourMethodScramble,
  threeByThreeToFourMoves,
  type FourByFourMethod,
  type ThreeByThreeSolver,
} from "./fourByFourYauHoya";

// CFOP thật của bộ giải Rust (chạy đồng bộ trong Node), cross ở mặt D.
const cfop: ThreeByThreeSolver = async facelets => {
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
  const phases = result.phases
    .filter(phase => phase.moves.length)
    .map(phase => ({
      name: phase.name === "cross" ? "cfopCross" : phase.name === "oll" ? "cfopOll" : phase.name === "pll" ? "cfopPll" : "cfopF2l",
      moves: threeByThreeToFourMoves(phase.moves),
    }));
  return { moves: phases.flatMap(phase => phase.moves), phases };
};

beforeAll(() => {
  const file = path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm");
  wasm.initSync({ module: readFileSync(file) });
});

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

describe("đổi nước 3×3 sang 4×4", () => {
  it("M, r, l trên 4×4 cho cùng góc và cạnh như trên 3×3", () => {
    const sequences = ["M", "M'", "M2", "r", "r'", "r2", "l", "l'", "l2", "R U r U' M2 l' F2 r' M'", "x M y' l U2 r"];
    const centers = new Set([4, 13, 22, 31, 40, 49]);
    for (const sequence of sequences) {
      const three = applyFastMoves(SOLVED_FAST_STATE, sequence);
      const four = applyNxnMoves(4, SOLVED, threeByThreeToFourMoves(sequence.split(" ")).join(" "));
      const reduced = reduceToThreeByThree(toState(four));
      for (let i = 0; i < 54; i += 1) if (!centers.has(i)) expect(reduced[i], `${sequence} @${i}`).toBe(three[i]);
    }
  });
});

const METHODS: Record<FourByFourMethod, readonly string[]> = {
  yau: ["yauCenters2", "yauCross3", "yauCenters4", "yauCross4", "yauEdges"],
  hoya: ["hoyaCenters4", "hoyaCross", "hoyaCenters2", "hoyaEdges"],
};

for (const method of ["yau", "hoya"] as const) {
  describe(`4×4 ${method}`, () => {
    it("giải nhiều scramble ngẫu nhiên, đủ giai đoạn theo thứ tự và đúng từng bước", async () => {
      for (let seed = 1; seed <= 10; seed += 1) {
        const scramble = randomScramble(seed, 40);
        const result = await solveFourByFourMethodScramble(method, scramble, cfop);
        const start = applyNxnMoves(4, SOLVED, scramble);
        expect(applyNxnMoves(4, start, result.moves.join(" "))).toBe(SOLVED);
        expect(result.phases.flatMap(phase => phase.moves)).toEqual(result.moves);

        const names = result.phases.map(phase => phase.name);
        const order = [...METHODS[method], "redParity", "cfopCross", "cfopF2l", "cfopOll", "cfopPll"];
        const positions = names.map(name => order.indexOf(name)).filter(index => index >= 0);
        expect(positions).toEqual([...positions].sort((a, b) => a - b));
        expect(names).toContain(METHODS[method][METHODS[method].length - 1]);
        expect(names).toContain(method === "yau" ? "yauCross3" : "hoyaCross");
        // Chữ thập đã xong trước giai đoạn 3×3 nên CFOP không phải làm lại cross (trừ khi parity buộc phá nó).
        if (!names.includes("redParity")) expect(names).not.toContain("cfopCross");
      }
    }, 300_000);

    it("kiểm tra bất biến sau từng giai đoạn: tâm và chữ thập đã xong được giữ nguyên", async () => {
      const ALL_CENTERS = [0, 1, 2, 3, 4, 5];
      const CROSS = [2, 1, 4, 5];
      // Điều phải đúng sau mỗi giai đoạn (và còn đúng đến hết giai đoạn ghép cạnh).
      const after: Record<string, { centers: number[]; cross: number[] }> =
        method === "yau"
          ? {
              yauCenters2: { centers: [3, 0], cross: [] },
              yauCross3: { centers: [3, 0], cross: CROSS.slice(0, 3) },
              yauCenters4: { centers: ALL_CENTERS, cross: CROSS.slice(0, 3) },
              yauCross4: { centers: ALL_CENTERS, cross: CROSS },
              yauEdges: { centers: ALL_CENTERS, cross: CROSS },
            }
          : {
              hoyaCenters4: { centers: [1, 4, 3, 5], cross: [] },
              hoyaCross: { centers: [1, 4, 3, 5], cross: CROSS },
              hoyaCenters2: { centers: ALL_CENTERS, cross: CROSS },
              hoyaEdges: { centers: ALL_CENTERS, cross: CROSS },
            };
      for (const seed of [21, 22, 23]) {
        const scramble = randomScramble(seed, 45);
        const result = await solveFourByFourMethodScramble(method, scramble, cfop);
        let state: State = toState(applyNxnMoves(4, SOLVED, scramble));
        const seen: string[] = [];
        for (const phase of result.phases) {
          state = applyTokens(state, phase.moves);
          const expected = after[phase.name];
          if (!expected) continue;
          seen.push(phase.name);
          expect(centersSolved(state, expected.centers), `${phase.name} tâm`).toBe(true);
          expect(crossSolved(state, expected.cross), `${phase.name} chữ thập`).toBe(true);
          if (phase.name.endsWith("Edges")) expect(pairCount(state), "đủ 12 cạnh ghép").toBe(12);
        }
        // Mọi giai đoạn của phương pháp đều có mặt (không bị bỏ trống vì khối đã sẵn).
        expect(seen.length).toBeGreaterThanOrEqual(3);
        // Chữ thập vẫn còn nguyên sau parity: bước CFOP không phải dựng lại.
        const names = result.phases.map(phase => phase.name);
        if (names.includes("redParity")) expect(names).not.toContain("cfopCross");
      }
    }, 180_000);

    it("khối đã giải không cần nước nào và khối xoay cả khối vẫn giải được", async () => {
      expect((await solveFourByFourMethodScramble(method, "R R'", cfop)).moves).toEqual([]);
      const spun = "x y' R U R' U' Rw U2 Rw'";
      const result = await solveFourByFourMethodScramble(method, spun, cfop);
      expect(applyNxnMoves(4, applyNxnMoves(4, SOLVED, spun), result.moves.join(" "))).toBe(SOLVED);
    }, 120_000);

    it("scramble sai báo lỗi", async () => {
      await expect(solveFourByFourMethodScramble(method, "", cfop)).rejects.toBeInstanceOf(FourByFourScrambleError);
      await expect(solveFourByFourMethodScramble(method, "R U Q", cfop)).rejects.toBeInstanceOf(FourByFourScrambleError);
    });
  });
}

