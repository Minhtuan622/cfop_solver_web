import { it } from "vitest";
import { readFileSync, writeFileSync } from "fs";
import { applyFastMoves as ap, SOLVED_FAST_STATE as S, invertAlgorithm as inv } from "@/lib/fastCube";
import { ZBLL_DIRECT_CASES } from "@/features/last-layer/lib/directCaseCatalogData";
import { PLL_CASES } from "@/features/cfop/lib/cfopCatalogData";

const CP = [[8,9,20],[6,18,38],[0,36,47],[2,45,11]], EP = [[5,10],[7,19],[3,37],[1,46]];
const F2L = [12,13,14,15,16,17,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,39,40,41,42,43,44,48,49,50,51,52,53];
const centers = (s: string) => [4,13,22,31,40,49].map(i => s[i]).join("");
const keyOf = (alg: string): string | null => {
  const s = ap(S, inv(alg));
  if (centers(s) !== "URFDLB" || F2L.some(i => s[i] !== S[i])) return null;
  const find = (slots: number[][], p: number) => slots.findIndex(sl => sl.map(i => S[i]).sort().join("") === slots[p].map(i => s[i]).sort().join(""));
  const cp: number[] = [], co: number[] = [], ep: number[] = [];
  for (let p = 0; p < 4; p++) { const c = find(CP, p), e = find(EP, p); if (c < 0 || e < 0 || s[EP[p][0]] !== "U") return null; cp.push(c); ep.push(e); co.push(CP[p].findIndex(i => s[i] === "U")); }
  let best = "";
  for (let k = 0; k < 4; k++) for (let m = 0; m < 4; m++) {
    const key = [0,1,2,3].map(i => co[(i+k)%4]).join("") + [0,1,2,3].map(i => (cp[(i+k)%4]+m)%4).join("") + [0,1,2,3].map(i => (ep[(i+k)%4]+m)%4).join("");
    if (!best || key < best) best = key;
  }
  return best;
};
const ROT = ["", "x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"];
const squareUp = (alg: string) => { // bỏ xoay cả khối còn dư ở cuối
  for (const a of ROT) for (const b of ROT) { const t = `${alg} ${a} ${b}`.replace(/\s+/g, " ").trim(); if (centers(ap(S, t)) === "URFDLB") return t; }
  return null;
};
const tok = (a: string) => a.replace(/[()]/g, " ").split(/\s+/).filter(Boolean);
const simplify = (a: string) => {
  const out: [string, number][] = [];
  for (const t of tok(a)) {
    const m = /^([A-Za-z]w?)([0-9]*)('?)$/.exec(t)!; let n = Number(m[2] || 1); if (m[3]) n = -n;
    const last = out[out.length - 1];
    if (last && last[0] === m[1]) { last[1] += n; if (((last[1] % 4) + 4) % 4 === 0) out.pop(); }
    else out.push([m[1], n]);
  }
  return out.map(([f, n]) => { const k = ((n % 4) + 4) % 4; return k === 1 ? f : k === 3 ? f + "'" : f + "2"; }).join(" ");
};
const MIRROR: Record<string, string> = { R: "L", L: "R", r: "l", l: "r" };
const mirror = (a: string) => tok(a).map(t => {
  const f = t[0], rest = t.slice(1), face = MIRROR[f] ?? f;
  if ("MxSE".includes(f) && f !== "S" && f !== "E") return t; // M và x giữ nguyên chiều
  const two = rest.startsWith("w") ? "w" : "";
  const tail = rest.slice(two.length);
  return face + two + (tail === "'" ? "" : tail === "" ? "'" : tail);
}).join(" ");

it("gen", () => {
  const rows = JSON.parse(readFileSync("tmp/z/rows.json", "utf8"));
  const all = new Map<string, string>(rows.all);
  const have = new Set(rows.rows.map((r: any) => r.key));
  const missing = [...all.keys()].filter(k => !have.has(k));
  const found = new Map<string, { alg: string; how: string }>();
  const offer = (alg: string, how: string) => {
    const t = squareUp(simplify(alg)); if (!t) return; const a = simplify(t); const k = keyOf(a); if (!k || have.has(k) || !all.has(k)) return;
    const prev = found.get(k); if (!prev || tok(a).length < tok(prev.alg).length) found.set(k, { alg: a, how });
  };
  const base = ZBLL_DIRECT_CASES.map(r => r.algorithm);
  const variants = base.flatMap(a => [a, inv(tok(a).join(" ")), mirror(a), inv(mirror(a))]);
  variants.forEach(a => offer(a, "inverse/mirror"));
  console.log("after singles", found.size, "of", missing.length);
  const short = [...new Set(variants.map(simplify))].sort((a, b) => tok(a).length - tok(b).length);
  const plls = (PLL_CASES as any[]).map(r => r.algorithm);
  const AUF = ["", "U", "U2", "U'"];
  for (const a of short) for (const p of plls) for (const u of AUF) { offer(`${a} ${u} ${p}`, "zbll+pll"); offer(`${p} ${u} ${a}`, "pll+zbll"); }
  console.log("after pairs", found.size, "of", missing.length);
  const lens = [...found.values()].map(v => tok(v.alg).length).sort((a, b) => a - b);
  const how: Record<string, number> = {}; for (const v of found.values()) how[v.how] = (how[v.how] ?? 0) + 1;
  console.log("len min/median/max", lens[0], lens[lens.length >> 1], lens[lens.length - 1], how);
  writeFileSync("tmp/z/found.json", JSON.stringify([...found].map(([k, v]) => ({ key: k, orient: all.get(k), ...v }))));
});
