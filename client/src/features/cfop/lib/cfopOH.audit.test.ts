import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import type { KPattern } from "cubing/kpuzzle";
import { OLL_CASES, PLL_CASES } from "./cfopCatalogData";
import { OH_OLL_CASES, OH_PLL_CASES } from "./cfopOHData";

const AUF = ["", "U", "U2", "U'"];

function f2lKept(p: KPattern): boolean {
  const { EDGES: e, CORNERS: c, CENTERS: ce } = p.patternData;
  for (let i = 4; i < 12; i++) if (e.pieces[i] !== i || e.orientation[i] !== 0) return false;
  for (let i = 4; i < 8; i++) if (c.pieces[i] !== i || c.orientation[i] !== 0) return false;
  for (let i = 0; i < 6; i++) if (ce.pieces[i] !== i) return false;
  return true;
}

/** Mặt nạ định hướng tầng cuối của case mà alg giải, bất biến theo AUF. */
async function ollMask(algorithm: string): Promise<string | null> {
  const kpuzzle = await cube3x3x3.kpuzzle();
  const p = kpuzzle.defaultPattern().applyAlg(new Alg(algorithm).invert());
  if (!f2lKept(p)) return null;
  const e = Array.from(p.patternData.EDGES.orientation as number[]).slice(0, 4);
  const c = Array.from(p.patternData.CORNERS.orientation as number[]).slice(0, 4);
  return [0, 1, 2, 3]
    .map(k => [0, 1, 2, 3].map(i => e[(i + k) % 4]).join("") + [0, 1, 2, 3].map(i => c[(i + k) % 4]).join(""))
    .sort()[0]!;
}

/** Khóa hoán vị của case PLL, bất biến theo AUF trước và sau. */
async function pllKey(algorithm: string): Promise<string | null> {
  const kpuzzle = await cube3x3x3.kpuzzle();
  const inverse = new Alg(algorithm).invert().toString();
  let best: string | null = null;
  for (const pre of AUF)
    for (const post of AUF) {
      const p = kpuzzle.defaultPattern().applyAlg(new Alg(`${pre} ${inverse} ${post}`));
      if (!f2lKept(p)) return null;
      const { EDGES: e, CORNERS: c } = p.patternData;
      if ((e.orientation as number[]).some(v => v) || (c.orientation as number[]).some(v => v)) return null;
      const key = `${Array.from(e.pieces as number[]).slice(0, 4).join("")}|${Array.from(c.pieces as number[]).slice(0, 4).join("")}`;
      if (best === null || key < best) best = key;
    }
  return best;
}

describe("Bộ công thức OH (OLL/PLL một tay)", () => {
  it("có đủ 57 OLL và 21 PLL, id khớp bộ chuẩn", () => {
    expect(OH_OLL_CASES.map(r => r.id)).toEqual(OLL_CASES.map(r => `OH-${r.id}`));
    expect(OH_PLL_CASES.map(r => r.id)).toEqual(PLL_CASES.map(r => `OH-${r.id}`));
  });

  it("mọi alg OH-OLL ra đúng case OLL cùng số và giữ cross + F2L", async () => {
    const wrong: string[] = [];
    for (const row of OH_OLL_CASES) {
      const standard = OLL_CASES.find(s => `OH-${s.id}` === row.id)!;
      const [mine, expected] = [await ollMask(row.algorithm), await ollMask(standard.algorithm)];
      if (mine === null || mine !== expected) wrong.push(`${row.id}: ${row.algorithm}`);
    }
    expect(wrong).toEqual([]);
  });

  it("mọi alg OH-PLL ra đúng case PLL cùng tên và giữ cross + F2L", async () => {
    const wrong: string[] = [];
    for (const row of OH_PLL_CASES) {
      const standard = PLL_CASES.find(s => `OH-${s.id}` === row.id)!;
      const [mine, expected] = [await pllKey(row.algorithm), await pllKey(standard.algorithm)];
      if (mine === null || mine !== expected) wrong.push(`${row.id}: ${row.algorithm}`);
    }
    expect(wrong).toEqual([]);
  });

  it("mọi alg OH cân bằng khung khối (xoay đầu đều có xoay đóng)", async () => {
    const kpuzzle = await cube3x3x3.kpuzzle();
    const unbalanced: string[] = [];
    for (const row of [...OH_OLL_CASES, ...OH_PLL_CASES]) {
      const { CENTERS: c } = kpuzzle.defaultPattern().applyAlg(new Alg(row.algorithm)).patternData;
      if (!Array.from(c.pieces as number[]).every((v, i) => v === i)) unbalanced.push(row.id);
    }
    expect(unbalanced).toEqual([]);
  });
});
