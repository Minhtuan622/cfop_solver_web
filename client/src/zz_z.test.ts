import { it } from "vitest";
import { writeFileSync } from "fs";
import { applyFastMoves as ap, SOLVED_FAST_STATE as S, invertAlgorithm as inv } from "@/lib/fastCube";
import { ONE_LLL_DIRECT_CASES, ZBLL_DIRECT_CASES } from "@/features/last-layer/lib/directCaseCatalogData";

export const CP = [[8,9,20],[6,18,38],[0,36,47],[2,45,11]], EP = [[5,10],[7,19],[3,37],[1,46]];
const ROTS = ["", "x", "x2", "x'", "z", "z'"].flatMap(a => ["", "y", "y2", "y'"].map(b => `${a} ${b}`.trim()));
const norm = (s: string) => { for (const r of ROTS) { const t = ap(s, r); if ([4,13,22,31,40,49].map(i => t[i]).join("") === "URFDLB") return t; } throw 1; };
const coords = (s: string) => {
  const piece = (slots: number[][], p: number) => { const col = slots[p].map(i => s[i]).sort().join(""); const q = slots.findIndex(sl => sl.map(i => S[i]).sort().join("") === col); if (q < 0) return null; return q; };
  const cp: number[] = [], co: number[] = [], ep: number[] = [], eo: number[] = [];
  for (let p = 0; p < 4; p++) { const c = piece(CP, p), e = piece(EP, p); if (c === null || e === null) return null; cp.push(c); co.push(CP[p].findIndex(i => s[i] === "U")); ep.push(e); eo.push(EP[p].findIndex(i => s[i] === "U")); }
  return { cp, co, ep, eo };
};
const canon = (cp: number[], co: number[], ep: number[]) => {
  let best = "";
  for (let k = 0; k < 4; k++) for (let m = 0; m < 4; m++) {
    const key = [0,1,2,3].map(i => co[(i+k)%4]).join("") + [0,1,2,3].map(i => (cp[(i+k)%4]+m)%4).join("") + [0,1,2,3].map(i => (ep[(i+k)%4]+m)%4).join("");
    if (!best || key < best) best = key;
  }
  return best;
};
const orientKey = (co: number[]) => [0,1,2,3].map(k => [0,1,2,3].map(i => co[(i+k)%4]).join("")).sort()[0];
it("z", () => {
  // tất cả thế
  const perms = (a: number[]): number[][] => a.length ? a.flatMap((x, i) => perms([...a.slice(0,i), ...a.slice(i+1)]).map(r => [x, ...r])) : [[]];
  const parity = (p: number[]) => { let n = 0; for (let i = 0; i < 4; i++) for (let j = i+1; j < 4; j++) if (p[i] > p[j]) n++; return n % 2; };
  const all = new Map<string, string>();
  for (let t = 0; t < 81; t++) { const co = [t%3, (t/3|0)%3, (t/9|0)%3, t/27|0]; if ((co[0]+co[1]+co[2]+co[3])%3 || co.every(x => !x)) continue;
    for (const cp of perms([0,1,2,3])) for (const ep of perms([0,1,2,3])) if (parity(cp) === parity(ep)) all.set(canon(cp, co, ep), orientKey(co)); }
  const rows = ZBLL_DIRECT_CASES.map(r => { const s = norm(ap(S, inv(r.algorithm))); const c = coords(s)!; const f2l = [12,13,14,15,16,17,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,39,40,41,42,43,44,48,49,50,51,52,53].every(i => s[i] === S[i]);
    return { id: r.id, alg: r.algorithm, key: canon(c.cp, c.co, c.ep), f2l, eo: c.eo.every(x => x === 0), oriented: c.co.every(x => !x), ok: all.has(canon(c.cp,c.co,c.ep)) }; });
  console.log("total positions", all.size, "rows", rows.length, "bad-f2l", rows.filter(r => !r.f2l).map(r=>r.id), "bad-eo", rows.filter(r => !r.eo).length, "pll-like", rows.filter(r => r.oriented).map(r=>r.id).slice(0,10));
  const fam = (id: string) => id.replace(/-\d+$/, "").slice(4);
  const table: Record<string, any> = {};
  for (const r of rows) { const f = fam(r.id); const t = table[f] ??= { rows: 0, keys: new Set(), orient: new Set() }; t.rows++; t.keys.add(r.key); t.orient.add(all.get(r.key)); }
  for (const [f, t] of Object.entries(table)) { const o = [...t.orient][0]; const total = [...all.values()].filter(v => v === o).length; console.log(f, "rows", t.rows, "unique", t.keys.size, "of", total, "orient", [...t.orient]); }
  const covered = new Set(rows.map(r => r.key));
  console.log("covered", covered.size, "missing", all.size - covered.size);
  const cov1 = new Set<string>();
  for (const r of ONE_LLL_DIRECT_CASES) { const s = norm(ap(S, inv(r.algorithm))); const c = coords(s); if (c && c.eo.every(x=>!x)) { const k = canon(c.cp,c.co,c.ep); if (all.has(k) && !covered.has(k)) cov1.add(k); } }
  console.log("1lll covers missing", cov1.size);
  writeFileSync("tmp/z/rows.json", JSON.stringify({ rows, all: [...all] }));
});
