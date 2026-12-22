import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { puzzles } from "cubing/puzzles";
import { listCfopCases } from "@/features/cfop/lib/cfopCatalog";
import { kpatternToFacelets } from "@/features/timer/lib/kpatternFacelets";
import {
  cubeStickers,
  f2lShownStickers,
  f2lSlotOf,
  permutationMoves,
  projectCube,
  topViewCells,
  topViewSvg,
} from "./caseDiagram";

async function stateAfter(alg: string) {
  const kpuzzle = await puzzles["3x3x3"].kpuzzle();
  return kpatternToFacelets(kpuzzle.defaultPattern().applyAlg(new Alg(alg)));
}

const letterAt = (state: string, index: number) => state[index];

describe("top view colour positions", () => {
  it("shows the neighbours of a U turn on the right strips", async () => {
    const state = await stateAfter("U");
    const cells = topViewCells(3);
    const stripLetters = (pick: (c: (typeof cells)[number]) => boolean) =>
      cells.filter(pick).map(c => letterAt(state, c.index));
    const front = stripLetters(c => c.row > 3 && c.w === 1);
    const back = stripLetters(c => c.row === 0);
    const left = stripLetters(c => c.col === 0);
    const right = stripLetters(c => c.col > 3);
    expect(front).toEqual(["R", "R", "R"]);
    expect(left).toEqual(["F", "F", "F"]);
    expect(back).toEqual(["L", "L", "L"]);
    expect(right).toEqual(["B", "B", "B"]);
  });

  it("reads each strip in the order a person sees it from above", async () => {
    const state = await stateAfter("R U R' U'");
    const cells = topViewCells(3);
    const byCol = (row: number) =>
      cells
        .filter(c => c.row === row && c.h < 1)
        .sort((a, b) => a.col - b.col)
        .map(c => letterAt(state, c.index));
    const byRow = (col: number) =>
      cells
        .filter(c => c.col === col && c.w < 1)
        .sort((a, b) => a.row - b.row)
        .map(c => letterAt(state, c.index));
    // R U R' U': positions are checked against the standard sticker numbering:
    // back strip is face B read right-to-left, right strip is face R back-to-front.
    expect(byCol(0)).toEqual([47, 46, 45].map(i => state[i]));
    expect(byCol(3 + 0.32)).toEqual([18, 19, 20].map(i => state[i]));
    expect(byRow(0)).toEqual([36, 37, 38].map(i => state[i]));
    expect(byRow(3 + 0.32)).toEqual([11, 10, 9].map(i => state[i]));
  });
});

describe("permutation arrows", () => {
  const ids = (moves: ReturnType<typeof permutationMoves>) =>
    (moves ?? []).map(m => `${m.from.id}>${m.to.id}`).sort();

  it("Ua is a 3-cycle of edges and moves no corner", async () => {
    const state = await stateAfter("M2 U M U2 M' U M2");
    const moves = ids(permutationMoves(state, 3));
    expect(moves).toHaveLength(3);
    expect(moves.every(m => m.split(">").every(id => id.length === 1))).toBe(true);
  });

  it("T swaps two corners and two edges", async () => {
    const state = await stateAfter("R U R' U' R' F R2 U' R' U' R U R' F'");
    const moves = ids(permutationMoves(state, 3));
    expect(moves).toEqual(["BR>FR", "FR>BR", "L>R", "R>L"].sort());
  });

  it("returns nothing when the U face is not solved", async () => {
    const state = await stateAfter("R U R' U R U2 R'");
    expect(permutationMoves(state, 3)).toBeNull();
  });

  it("draws an arrow marker only for permutation cases", async () => {
    const pll = topViewSvg(await stateAfter("R U R' U' R' F R2 U' R' U' R U R' F'"), 3);
    const oll = topViewSvg(await stateAfter("R U R' U R U2 R'"), 3);
    expect(pll).toContain("marker-end");
    expect(oll).not.toContain("marker-end");
  });
});

describe("3D views", () => {
  it("only draws the three faces that face the camera", () => {
    const { stickers } = projectCube("UFR", 3, 40);
    expect(stickers).toHaveLength(27);
    expect(new Set(stickers.map(s => s.face))).toEqual(new Set(["U", "F", "R"]));
    const back = projectCube("DBL", 3, 40).stickers;
    expect(new Set(back.map(s => s.face))).toEqual(new Set(["D", "B", "L"]));
  });

  it("keeps every sticker of a face inside one non-mirrored grid", () => {
    expect(cubeStickers(3)).toHaveLength(54);
    const { stickers } = projectCube("UFR", 3, 40);
    const first = (face: string, i: number) =>
      stickers.find(s => s.face === face && s.index % 9 === i)!;
    const centre = (points: string) => {
      const pts = points.split(" ").map(p => p.split(",").map(Number));
      return [
        pts.reduce((a, p) => a + p[0]!, 0) / 4,
        pts.reduce((a, p) => a + p[1]!, 0) / 4,
      ] as const;
    };
    // F face: sticker 0 (top-left) is left of sticker 2 and above sticker 6
    const f0 = centre(first("F", 0).points);
    const f2 = centre(first("F", 2).points);
    const f6 = centre(first("F", 6).points);
    expect(f0[0]).toBeLessThan(f2[0]);
    expect(f0[1]).toBeLessThan(f6[1]);
    // R face: sticker 0 is the one touching F (left-most)
    const r0 = centre(first("R", 0).points);
    const r2 = centre(first("R", 2).points);
    expect(r0[0]).toBeLessThan(r2[0]);
    // U face: sticker 6 (front-left) is lower than sticker 0 (back-left)
    expect(centre(first("U", 6).points)[1]).toBeGreaterThan(centre(first("U", 0).points)[1]);
  });

  it("maps F2L file names to the slot that is drawn", () => {
    expect(f2lSlotOf("F2L-01")).toBe("FR");
    expect(f2lSlotOf("F2L-01-BL")).toBe("BL");
    expect(f2lSlotOf("F2L-07-FL")).toBe("FL");
    expect(f2lSlotOf("F2L-07-BR")).toBe("BR");
  });
});

describe("ảnh F2L", () => {
  it("case nào cũng tô đúng tâm, cross, ba cặp đã xong và cặp cần ghép", () => {
    const cases = listCfopCases({ limit: 10000 }).filter(row => row.family === "f2l");
    expect(cases).toHaveLength(164);
    const bad: string[] = [];
    for (const row of cases) {
      const shown = f2lShownStickers(row.state, row.id);
      // 6 tâm + 4 cạnh cross (8) + 3 cặp đã xong (15) + cặp cần ghép (5)
      if (shown.size !== 34) bad.push(`${row.id}:${shown.size}:${row.algorithm}`);
      // không sticker vàng nào ngoài tâm: tầng cuối để xám
      const colored = Array.from(shown).filter(index => row.state[index] === row.state[4]);
      expect([row.id, colored]).toEqual([row.id, [4]]);
    }
    expect(bad).toEqual([]);
  });
});
