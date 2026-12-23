import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIVE_BY_FIVE_L2E_CASES } from "../client/src/features/fiveByFiveL2E/lib/l2eData";
import { fiveByFiveL2EScrambleOf } from "../client/src/features/fiveByFiveL2E/lib/l2eAlg";
import { fourByFourParityScrambleOf } from "../client/src/features/fourByFourParity/lib/fourByFourParityAlg";
import { FOUR_BY_FOUR_PARITY_CATALOG } from "../client/src/features/fourByFourParity/lib/fourByFourParityData";
import { CUBE_COLORS } from "../client/src/features/puzzle-3d/lib/cubeColors";
import { applyNxnMoves, nxnSolvedState } from "../client/src/lib/nxnCube";

/**
 * Hình 4×4 và 5×5 vẽ sẵn (bằng cubing.js) phải khớp từng ô với mô hình khối của web:
 * mặt trên và hàng trên cùng của bốn mặt bên.
 */
function mismatches(lane: string, id: string, n: number, scramble: string) {
  const state = [...applyNxnMoves(n, nxnSolvedState(n), scramble)];
  const sticker = (face: string, row: number, col: number) => state["URFDLB".indexOf(face) * n * n + row * n + col]!;
  const expected: [col: number, row: number, face: string][] = [];
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) expected.push([col + 1, row + 1, sticker("U", row, col)]);
  for (let i = 0; i < n; i++) {
    expected.push([i + 1, 0, sticker("B", 0, n - 1 - i)], [i + 1, n + 1, sticker("F", 0, i)]);
    expected.push([0, i + 1, sticker("L", 0, i)], [n + 1, i + 1, sticker("R", 0, n - 1 - i)]);
  }

  const svg = readFileSync(new URL(`../client/public/diagrams/${lane}/${encodeURIComponent(id)}.svg`, import.meta.url), "utf8");
  const cells = [...svg.matchAll(/<rect [^>]*?x="(\d+)" y="(\d+)" width="30" height="30" rx="5" fill="([^"]+)"/g)];
  const left = Math.min(...cells.map(cell => Number(cell[1])));
  const top = Math.min(...cells.map(cell => Number(cell[2])));
  const drawn = new Map(cells.map(cell => [`${(Number(cell[1]) - left) / 35},${(Number(cell[2]) - top) / 35}`, cell[3]!]));
  // 5×5 tô xám bốn góc của mỗi dải vì không thuộc case cạnh.
  const hidden = (col: number, row: number) =>
    n === 5 && ((col === 0 || col === n + 1) ? row === 1 || row === n : (row === 0 || row === n + 1) ? col === 1 || col === n : (col === 1 || col === n) && (row === 1 || row === n));
  return expected.filter(([col, row, face]) => !hidden(col, row) && drawn.get(`${col},${row}`) !== CUBE_COLORS[face]).length;
}

describe("hình 4×4 và 5×5 khớp mô hình khối", () => {
  it.each(FOUR_BY_FOUR_PARITY_CATALOG.map(row => [row.id, row] as const))("4×4 %s", (_id, row) => {
    expect(mismatches("fourByFourParity", row.id, 4, fourByFourParityScrambleOf(row.algorithm))).toBe(0);
  });

  it.each(FIVE_BY_FIVE_L2E_CASES.map(row => [row.id, row] as const))("5×5 %s", (_id, row) => {
    expect(mismatches("fiveByFiveL2E", row.id, 5, fiveByFiveL2EScrambleOf(row.algorithm))).toBe(0);
  });
});
