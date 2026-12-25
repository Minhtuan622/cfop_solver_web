// @vitest-environment node
import { describe, expect, it } from "vitest";
import { stateFromScramble } from "@/lib/fastCube";
import { CMLL_CASES_SOURCE, LSE_CASES_SOURCE, ROUX_COUNTS, rouxSetup } from "./rouxData";

type PatternData = Record<string, { pieces: number[]; orientation: number[] }>;

async function after(algorithm: string, inverse: boolean) {
  const [{ puzzles }, { Alg }] = await Promise.all([import("cubing/puzzles"), import("cubing/alg")]);
  const kpuzzle = await puzzles["3x3x3"].kpuzzle();
  const alg = new Alg(algorithm);
  return kpuzzle.defaultPattern().applyAlg(inverse ? alg.invert() : alg).patternData as unknown as PatternData;
}

const LSE_EDGES = new Set([0, 1, 2, 3, 4, 6]);

describe("danh mục Roux", () => {
  it("có đủ 42 case CMLL và id không trùng", () => {
    expect(CMLL_CASES_SOURCE).toHaveLength(42);
    expect(ROUX_COUNTS.all).toBe(CMLL_CASES_SOURCE.length + LSE_CASES_SOURCE.length);
    const ids = [...CMLL_CASES_SOURCE, ...LSE_CASES_SOURCE].map(row => row.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(CMLL_CASES_SOURCE.map(row => [row.name, row] as const))(
    "%s: chỉ đổi 4 góc U (và cạnh LSE), giữ nguyên hai khối và tâm",
    async (_name, row) => {
      const state = await after(row.algorithm, true);
      const solved = await after("", false);
      for (let slot = 4; slot < 8; slot += 1) {
        expect(state.CORNERS.pieces[slot]).toBe(solved.CORNERS.pieces[slot]);
        expect(state.CORNERS.orientation[slot]).toBe(0);
      }
      for (let slot = 0; slot < 12; slot += 1) {
        if (LSE_EDGES.has(slot)) continue;
        expect(state.EDGES.pieces[slot]).toBe(slot);
        expect(state.EDGES.orientation[slot]).toBe(0);
      }
      expect(state.CENTERS.pieces).toEqual(solved.CENTERS.pieces);
      const solvedCorners = state.CORNERS.pieces.slice(0, 4).every(
        (piece, slot) => piece === slot && state.CORNERS.orientation[slot] === 0
      );
      expect(solvedCorners).toBe(false);
    }
  );

  it("42 case CMLL phân biệt nhau (không tính AUF)", async () => {
    const seen = new Set<string>();
    for (const row of CMLL_CASES_SOURCE) {
      const state = await after(row.algorithm, true);
      const forms: string[] = [];
      for (let turn = 0; turn < 4; turn += 1) {
        const rotated = await after(`${"U ".repeat(turn)}${row.algorithm}`, true);
        forms.push(JSON.stringify([rotated.CORNERS.pieces.slice(0, 4), rotated.CORNERS.orientation.slice(0, 4)]));
      }
      void state;
      seen.add(forms.sort()[0]);
    }
    expect(seen.size).toBe(42);
  });

  it.each(LSE_CASES_SOURCE.map(row => [row.name, row] as const))(
    "%s: chỉ dùng M, E và U, không động tới góc và khối",
    async (_name, row) => {
      expect(row.algorithm.replace(/[MUE2' ()]/g, "")).toBe("");
      const state = await after(row.algorithm, true);
      const solved = await after("", false);
      for (let slot = 4; slot < 8; slot += 1) {
        expect(state.CORNERS.pieces[slot]).toBe(solved.CORNERS.pieces[slot]);
        expect(state.CORNERS.orientation[slot]).toBe(0);
      }
      for (let slot = 0; slot < 12; slot += 1) {
        if (LSE_EDGES.has(slot)) continue;
        expect(state.EDGES.pieces[slot]).toBe(slot);
      }
    }
  );

  // Sáu cạnh LSE: [sticker mặt U/D, sticker mặt bên].
  const LSE_SLOTS = { UF: [7, 19], UB: [1, 46], UL: [3, 37], UR: [5, 10], DF: [28, 25], DB: [34, 52] } as const;
  const caseOf = (group: string, name: string) => {
    const row = LSE_CASES_SOURCE.find(item => item.name === `LSE ${group} · ${name}`)!;
    return stateFromScramble(rouxSetup(row.id, row.algorithm));
  };

  it.each([
    ["D-Line", "DF DB"],
    ["1+1 B", "UL DB"],
    ["V", "UB UL"],
    ["V + D-Line", "UB UL DF DB"],
    ["U-Line", "UL UR"],
    ["U+D Line", "UL UR DF DB"],
    ["F Arrow", "UF UL UR DF"],
    ["Cross", "UF UB UL UR"],
    ["6 Flip", "UF UB UL UR DF DB"],
  ])("EO %s: hình có đúng các cạnh lật theo tên", (name, expected) => {
    const state = caseOf("EO", name);
    const bad = Object.entries(LSE_SLOTS).filter(([, [face]]) => !"UD".includes(state[face]!)).map(([slot]) => slot);
    expect(bad).toEqual(expected.split(" "));
  });

  it.each([
    ["Đưa một cạnh xuống D", "UF UL"],
    ["UL/UR chéo (DF và UB)", "UB DF"],
    ["UL/UR chéo (DB và UF)", "UF DB"],
  ])("%s: hình có UL, UR đúng chỗ", (name, expected) => {
    const state = caseOf("ULUR", name);
    const found = Object.entries(LSE_SLOTS)
      .filter(([, [face, side]]) => state[face] === "U" && "LR".includes(state[side]!))
      .map(([slot]) => slot);
    expect(found).toEqual(expected.split(" "));
  });
});
