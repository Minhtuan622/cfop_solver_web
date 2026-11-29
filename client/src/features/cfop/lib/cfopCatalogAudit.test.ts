import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import type { KPattern } from "cubing/kpuzzle";
import { OLL_CASES, PLL_CASES } from "./cfopCatalogData";

const ROTATIONS = ["", "y", "y2", "y'", "x", "x y", "x y2", "x y'", "x'", "x' y", "x' y2", "x' y'", "x2", "x2 y", "x2 y2", "x2 y'", "z", "z y", "z y2", "z y'", "z'", "z' y", "z' y2", "z' y'"];

/** Áp alg lên khối đã giải; trả về mẫu đã đưa về đúng khung nếu cross + 4 cặp F2L còn nguyên, ngược lại null. */
async function applyKeepingF2L(algorithm: string): Promise<KPattern | null> {
  const kpuzzle = await cube3x3x3.kpuzzle();
  const after = kpuzzle.defaultPattern().applyAlg(new Alg(algorithm));
  for (const rotation of ROTATIONS) {
    const p = after.applyAlg(new Alg(rotation));
    const { EDGES: e, CORNERS: c, CENTERS: ce } = p.patternData;
    let ok = true;
    for (let i = 4; i < 12; i++) if (e.pieces[i] !== i || e.orientation[i] !== 0) ok = false;
    for (let i = 4; i < 8; i++) if (c.pieces[i] !== i || c.orientation[i] !== 0) ok = false;
    for (let i = 0; i < 6; i++) if (ce.pieces[i] !== i) ok = false;
    if (ok) return p;
  }
  return null;
}

/** Mặt nạ định hướng của tầng cuối (bất biến theo AUF) của case mà alg giải. */
async function ollMask(algorithm: string) {
  const pattern = await applyKeepingF2L(new Alg(algorithm).invert().toString());
  if (!pattern) return null;
  const e = Array.from(pattern.patternData.EDGES.orientation as number[]).slice(0, 4);
  const c = Array.from(pattern.patternData.CORNERS.orientation as number[]).slice(0, 4);
  const masks = [0, 1, 2, 3].map(k => [0, 1, 2, 3].map(i => e[(i + k) % 4]).join("") + [0, 1, 2, 3].map(i => c[(i + k) % 4]).join(""));
  return masks.sort()[0];
}

describe("Kiểm định thư viện OLL/PLL bằng cubing.js", () => {
  it("mọi alg OLL/PLL giữ nguyên cross và 4 cặp F2L", async () => {
    const bad: string[] = [];
    for (const row of [...OLL_CASES, ...PLL_CASES]) {
      if (!(await applyKeepingF2L(row.algorithm))) bad.push(`${row.id}: ${row.algorithm}`);
    }
    expect(bad).toEqual([]);
  });

  it("57 case OLL có 57 mặt nạ định hướng khác nhau", async () => {
    expect(OLL_CASES).toHaveLength(57);
    const seen = new Map<string, string>();
    const duplicated: string[] = [];
    for (const row of OLL_CASES) {
      const mask = await ollMask(row.algorithm);
      expect(mask, row.id).not.toBeNull();
      const prior = seen.get(mask!);
      if (prior) duplicated.push(`${prior} = ${row.id}`);
      seen.set(mask!, row.id);
    }
    expect(duplicated).toEqual([]);
  });

  it("alg PLL chỉ hoán vị (không đổi hướng) và 21 case đều khác nhau", async () => {
    expect(PLL_CASES).toHaveLength(21);
    const keys = new Set<string>();
    for (const row of PLL_CASES) {
      const pattern = await applyKeepingF2L(new Alg(row.algorithm).invert().toString());
      expect(pattern, row.id).not.toBeNull();
      const { EDGES: e, CORNERS: c } = pattern!.patternData;
      expect(Array.from(e.orientation as number[]).every(v => v === 0) && Array.from(c.orientation as number[]).every(v => v === 0), `${row.id} đổi hướng`).toBe(true);
      keys.add(`${Array.from(e.pieces as number[]).join(",")}|${Array.from(c.pieces as number[]).join(",")}`);
    }
    expect(keys.size).toBe(21);
  });
});
