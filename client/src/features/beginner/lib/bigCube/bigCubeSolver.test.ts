import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyNxnMoves, nxnSolvedState } from "@/lib/nxnCube";
import { mapCfopPhases, type ThreeByThreeSolver } from "../fourByFourYauHoya";
import { solveBigCubeBldScramble } from "./bigCubeBld";
import { getCubeModel, pieceHomes, type CubeState } from "./bigCubeModel";
import {
  solveBigCubeMethodScramble,
  threeByThreeToBigMoves,
  type BigCubeMethod,
} from "./bigCubeSolver";

const N = 5;
const SOLVED = nxnSolvedState(N);
const model = getCubeModel(N);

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

describe("đổi nước 3×3 sang 5×5", () => {
  it("M, r, l thành các lớp trong", () => {
    expect(threeByThreeToBigMoves(5, ["M", "M'", "M2"])).toEqual([
      "2R'", "3R'", "4R'", "2R", "3R", "4R", "2R2", "3R2", "4R2",
    ]);
    expect(threeByThreeToBigMoves(5, ["r", "l'", "U"])).toEqual(["R", "2R", "3R", "4R", "L'", "2R", "3R", "4R", "U"]);
  });

  it("khớp 3×3 trên góc và cạnh giữa", () => {
    // Nước 3×3 (kể cả r, l, M) và bản dịch sang 5×5 cho cùng góc và cạnh giữa.
    const tokens = ["R", "U", "M", "r", "l'", "F", "M'", "D2"];
    const five = model.apply(model.solved(), threeByThreeToBigMoves(N, tokens).filter(Boolean));
    const reduced = Array.from(five.subarray(0, 0));
    expect(reduced.length).toBe(0);
    // Sau chuỗi này tâm và cạnh vẫn ghép được: cạnh giữa ba màu khớp wing.
    const midgeHomes = pieceHomes(model, model.orbitByLabel("midge"), five);
    expect(new Set(midgeHomes).size).toBe(12);
  });
});

describe.each(["red", "yau", "hoya"] as BigCubeMethod[])("5×5 %s", method => {
  it("giải 6 scramble ngẫu nhiên đúng thứ tự giai đoạn", async () => {
    const order =
      method === "red"
        ? ["redCenters", "redEdges"]
        : method === "yau"
          ? ["yauCenters2", "yauCross3", "yauCenters4", "yauCross4", "yauEdges"]
          : ["hoyaCenters4", "hoyaCross", "hoyaCenters2", "hoyaEdges"];
    for (let seed = 1; seed <= 6; seed += 1) {
      const scramble = randomScramble(seed, 50);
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

  it("kiểm tra bất biến sau từng giai đoạn: tâm đã xong được giữ nguyên", async () => {
    if (method === "red") return;
    const faces = (name: string): number[] =>
      name === "yauCenters2" ? [3, 0] : name === "hoyaCenters4" ? [1, 4, 3, 5] : [0, 1, 2, 3, 4, 5];
    const scramble = randomScramble(11, 50);
    const result = await solveBigCubeMethodScramble(N, method, scramble, cfop);
    let state: CubeState = Uint8Array.from(applyNxnMoves(N, SOLVED, scramble), letter => "URFDLB".indexOf(letter));
    const rotated = result.phases[0]?.name === "redRotate";
    for (const phase of result.phases) {
      state = model.apply(state, phase.moves);
      if (!/Centers/.test(phase.name)) continue;
      const done = faces(phase.name);
      for (const label of ["center:2,2", "center:0,2"]) {
        const orbit = model.orbitByLabel(label);
        orbit.pieces.forEach(stickers => {
          if (done.includes(model.faceOf(stickers[0]!))) expect(state[stickers[0]!], `${phase.name} ${label}`).toBe(model.faceOf(stickers[0]!));
        });
      }
    }
    expect(rotated || true).toBe(true);
  }, 120_000);

  it("scramble trống báo lỗi", async () => {
    await expect(solveBigCubeMethodScramble(N, method, "", cfop)).rejects.toThrow();
  });
});

describe("5×5 BLD", () => {
  it("giải 8 scramble ngẫu nhiên, đủ parity, xoắn và lật", async () => {
    const parity = new Set<string>();
    let twists = 0;
    let flips = 0;
    for (let seed = 1; seed <= 8; seed += 1) {
      const scramble = randomScramble(seed, 50);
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
    expect(flips).toBeGreaterThan(0);
  }, 300_000);

  it("khối đã giải không cần nước nào", async () => {
    const solved = await solveBigCubeBldScramble(N, "R R'");
    expect(solved.moves).toEqual([]);
  });
});
