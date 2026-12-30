import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test, type Page, type Locator } from "@playwright/test";
export { expect, test } from "@playwright/test";
export const OUT = path.resolve("qa-out");
mkdirSync(OUT, { recursive: true });
const eng = () => test.info().project.name;
/** Ghi một câu tiêu chí: không dừng test để một lần chạy thấy hết. */
export function rec(id: string, ok: boolean, desc: string, detail: unknown = "") {
  const line = `QA|${eng()}|${id}|${ok ? "PASS" : "FAIL"}|${desc}|${typeof detail === "string" ? detail : JSON.stringify(detail)}`;
  console.log(line);
  appendFileSync(path.join(OUT, `rec-${eng()}.txt`), line + "\n");
}
export async function step(id: string, desc: string, fn: () => Promise<unknown>) {
  try { const v = await fn(); rec(id, v !== false, desc, v === undefined || v === true ? "" : v as never); return v; }
  catch (e) { rec(id, false, desc, "ERR " + String((e as Error).message).replace(/\u001b\[[0-9;]*m/g, "").split("\n").filter(l => !/retrying|waiting \d+ms/.test(l)).slice(0, 14).join(" / ").slice(0, 1100)); return undefined; }
}
export async function snap(page: Page, name: string, full = true) {
  try { writeFileSync(path.join(OUT, `${eng()}-${name}.yml`), `# ${page.url()}\n` + await page.locator("body").ariaSnapshot()); } catch (e) { console.log("snap fail", name, e); }
  try { await page.screenshot({ path: path.join(OUT, `${eng()}-${name}.png`), fullPage: full }); } catch {}
}
export type S = Record<string, unknown>;
export const solve = (i: number, o: S = {}) => ({ id: `s${i}`, createdAt: Date.now() - i * 3_600_000, eventId: "333", input: "R U R' U'", inputKind: "scramble", elapsedMs: 12_000 + ((i * 37) % 50) * 60, inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], ...o });
export const solves = (n: number, o: S = {}) => Array.from({ length: n }, (_, i) => solve(i, o));
export const seed = (page: Page, data: Record<string, unknown>) => page.addInitScript(d => {
  if (sessionStorage.getItem("qa-seeded")) return; sessionStorage.setItem("qa-seeded", "1");
  for (const [k, v] of Object.entries(d)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
}, data);
export const seedSolves = (page: Page, n: number, o: S = {}) => seed(page, { "cfop-solve-history-v1": solves(n, o) });
export const ls = (page: Page, k: string) => page.evaluate(k => localStorage.getItem(k), k);
export const history = async (page: Page) => JSON.parse((await ls(page, "cfop-solve-history-v1")) ?? "[]").filter((s: S) => !s.deletedAt) as S[];
export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** Tâm phần tử nhận đúng sự kiện. */
export const hit = (l: Locator) => l.evaluate(el => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(t && (el === t || el.contains(t) || t.closest("label")?.contains(el))); });
export const active = (page: Page) => page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a ? `${a.tagName}#${a.id}|${a.getAttribute("role") ?? ""}|${(a.getAttribute("aria-label") ?? a.textContent ?? "").trim().slice(0, 80)}` : "null"; });
export const box = (l: Locator) => l.boundingBox();
