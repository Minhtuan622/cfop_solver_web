import AxeBuilder from "@axe-core/playwright";
import { chromium, firefox, webkit, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { UI_STYLES } from "../client/src/lib/uiStyle";
import { loadLanguage } from "../client/src/lib/i18n";
import { installMocks, unmocked, type Persona } from "./mocks";
import { probe, type Issue, type Probe } from "./probe";
import { SCENARIOS, type Scenario } from "./scenarios";

await loadLanguage("vi").catch(() => undefined);
const MODE = process.env.MODE ?? "matrix";
const [SHARD, SHARDS] = (process.env.SHARD ?? "1/1").split("/").map(Number) as [number, number];
const WORKERS = Number(process.env.WORKERS ?? 3);
const BASE = process.env.BASE ?? "http://127.0.0.1:3105";
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const OUT = "qa-out";
mkdirSync(`${OUT}/shots`, { recursive: true });
mkdirSync(`${OUT}/pages`, { recursive: true });
const FILE = `${OUT}/${MODE}-${SHARD}.jsonl`;
writeFileSync(FILE, "");
const write = (row: unknown) => appendFileSync(FILE, `${JSON.stringify(row)}\n`);

type Size = [number, number];
const sizes = (text: string): Size[] => text.trim().split(/\s+/).map(item => item.split("×").map(Number) as Size);
export const COARSE = sizes(`390×844 280×653 320×568 320×640 344×882 360×740 375×667 393×852 412×915 430×932 480×800 540×720 600×960 639×841 640×841 641×841
744×1133 767×1024 768×1024 769×1024 820×1180 912×1368 1024×1366 1024×768 1180×820 1366×1024 932×430 896×414 844×390 812×375
768×360 767×360 740×360 667×375 640×360 639×360 568×320 800×539 800×540 800×541 960×540 1024×540 1024×541`);
export const FINE = sizes(`1440×900 320×640 600×720 767×768 768×800 800×600 960×540 1023×768 1024×768 1025×768 1080×720 1152×648 1279×720 1280×720 1281×720
1366×768 1440×700 1535×864 1536×864 1537×864 1600×900 1920×1080 2560×1440 3440×1440 3840×2160`);
if (COARSE.length !== 43 || FINE.length !== 25) throw new Error("Sai số cấu hình");

type Engine = "chromium" | "webkit" | "firefox";
type Setup = { engine: Engine; coarse: boolean; theme?: string; style?: string; language?: "vi" | "en"; store?: Record<string, unknown>; colorScheme?: "light" | "dark"; reducedMotion?: "reduce" | "no-preference"; dpr?: number; font?: number };
const browsers = new Map<Engine, Promise<Browser>>();
const launch = (engine: Engine, font?: number) => {
  const key = `${engine}${font ?? ""}` as Engine;
  if (!browsers.has(key)) browsers.set(key, { chromium, webkit, firefox }[engine].launch(font ? { args: [`--blink-settings=defaultFontSize=${font}`] } : {}));
  return browsers.get(key)!;
};

const personaOf = (s: Scenario): Persona => s.persona ?? "guest";
async function open(s: Scenario, size: Size, setup: Setup) {
  const browser = await launch(setup.engine, setup.font);
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] }, locale: setup.language === "en" ? "en-US" : "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", serviceWorkers: "block",
    hasTouch: setup.coarse, ...(setup.engine === "firefox" ? {} : { isMobile: setup.coarse }), colorScheme: setup.colorScheme ?? "light", reducedMotion: setup.reducedMotion, deviceScaleFactor: setup.dpr ?? 1,
  });
  context.setDefaultTimeout(20_000);
  const store: Record<string, unknown> = { "cfop-language": setup.language ?? "vi", "cfop-theme": setup.theme ?? "light", ...(setup.style ? { "cfop-ui-style": { style: setup.style, updatedAt: 1 } } : {}), ...s.store, ...setup.store };
  await context.addInitScript(({ values, session }) => {
    (globalThis as unknown as { __name: unknown }).__name = (fn: unknown) => fn;
    if (sessionStorage.getItem("qa-seeded")) return;
    sessionStorage.setItem("qa-seeded", "1");
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
    for (const [key, value] of Object.entries(session)) sessionStorage.setItem(key, value);
  }, { values: Object.fromEntries(Object.entries(store).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])), session: s.session ?? {} });
  await installMocks(context, { persona: personaOf(s), data: s.data ?? "normal", vary: s.vary });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(`pageerror: ${error.message.slice(0, 300)}`));
  page.on("console", message => { if (message.type() === "error" && !/Failed to load resource|ERR_FAILED|TRPCClientError|net::/.test(message.text())) errors.push(`console: ${message.text().slice(0, 300)}`); });
  return { context, page, errors };
}

async function settle(page: Page, first = false) {
  if (first) {
    await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => undefined);
    await page.evaluate(async () => {
      await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 4000))]);
      let last = "", same = 0;
      for (let i = 0; i < 40 && same < 4; i += 1) {
        await new Promise(r => setTimeout(r, 120));
        const main = document.querySelector("main") ?? document.body;
        const now = `${main.scrollHeight}|${main.querySelectorAll("*").length}`;
        const loading = document.querySelector('[aria-busy="true"], .animate-pulse') !== null && i < 28;
        same = now === last && !loading ? same + 1 : 0;
        last = now;
      }
    });
  }
  await page.evaluate(async () => {
    const frame = () => new Promise(r => { const t = setTimeout(r, 250); requestAnimationFrame(() => { clearTimeout(t); r(null); }); });
    await frame(); await frame();
    await new Promise(r => setTimeout(r, 90));
    for (const a of document.getAnimations()) { const end = a.effect?.getComputedTiming().endTime; if (typeof end === "number" && Number.isFinite(end)) try { a.finish(); } catch { /* hoạt ảnh theo cuộn */ } }
    await frame();
  });
}

const RED = new Set(["doc-overflow", "text-cut-x", "text-cut-y", "control-cut-x", "control-cut-y", "covered", "dialog-covered", "text-spill", "ellipsis-number", "ellipsis-label", "edge-covered", "yscroll-tiny", "reach-end", "safe-area", "focus-hidden"]);
const shot = new Set<string>();
let shotIndex = 0;
async function capture(page: Page, name: string, issues: Issue[], limit = 3) {
  const paths: Record<number, string> = {};
  let taken = 0;
  for (const [index, issue] of issues.entries()) {
    const key = `${issue.kind}|${issue.el}`;
    if (!RED.has(issue.kind) || shot.has(key) || taken >= limit) continue;
    shot.add(key); taken += 1;
    const file = `shots/${MODE}-${SHARD}-${++shotIndex}.jpg`;
    await page.evaluate(i => {
      const el = (window as unknown as { __qa: HTMLElement[] }).__qa[i];
      if (!el || el === document.documentElement) return;
      el.dataset.qaOutline = el.style.outline; el.style.outline = "3px solid magenta"; el.scrollIntoView({ block: "center", behavior: "instant" });
    }, index);
    await page.screenshot({ path: `${OUT}/${file}`, type: "jpeg", quality: 60 }).catch(() => undefined);
    await page.evaluate(i => { const el = (window as unknown as { __qa: HTMLElement[] }).__qa[i]; if (el?.dataset) { el.style.outline = el.dataset.qaOutline ?? ""; delete el.dataset.qaOutline; } scrollTo(0, 0); for (const n of document.querySelectorAll("body *")) if (n.scrollTop || n.scrollLeft) n.scrollTo({ top: 0, left: 0, behavior: "instant" }); }, index);
    paths[index] = file;
  }
  void name;
  return paths;
}

type Agg = Map<string, Issue & { sizes: string[]; shot?: string }>;
async function measure(page: Page, agg: Agg, size: string, coarse: boolean, hits = true): Promise<Probe> {
  const result = await page.evaluate(probe, { hits, coarse });
  const shots = await capture(page, size, result.issues);
  result.issues.forEach((issue, index) => {
    const key = `${issue.kind}|${issue.el}`;
    const old = agg.get(key);
    if (old) { old.sizes.push(size); old.shot ??= shots[index]; } else agg.set(key, { ...issue, sizes: [size], shot: shots[index] });
  });
  return result;
}
const at = ([w, h]: Size) => `${w}×${h}`;

async function load(page: Page, s: Scenario) {
  await page.goto(BASE + s.path, { waitUntil: "domcontentloaded" });
  if (s.ready) await page.locator(s.ready).first().waitFor({ timeout: 45_000 });
  await settle(page, true);
  if (s.act) { await s.act(page); await settle(page, true); }
}

async function sweep(s: Scenario, list: Size[], setup: Setup, tag: string, before?: (page: Page) => Promise<void>, each?: (page: Page, agg: Agg, size: string) => Promise<void>, savePage = false) {
  const started = Date.now();
  const { context, page, errors } = await open(s, list[0]!, setup);
  const agg: Agg = new Map();
  let failure: string | undefined, title = "", h1: string[] = [], measured = 0, url = "";
  const heads: Record<string, string> = {};
  try {
    await load(page, s);
    if (before) { await before(page); await settle(page); }
    if (savePage) await page.screenshot({ path: `${OUT}/pages/${s.id.replace(/\W+/g, "_")}-${tag}.jpg`, type: "jpeg", quality: 60 });
    for (const size of list) {
      await page.setViewportSize({ width: size[0], height: size[1] });
      await settle(page);
      const result = await measure(page, agg, at(size), setup.coarse);
      measured += 1; title = result.title; h1 = result.h1;
      if (h1.length !== 1) heads[at(size)] = JSON.stringify(h1);
      if (each) await each(page, agg, at(size));
    }
    url = page.url().replace(BASE, "");
  } catch (error) { failure = String(error).slice(0, 500); await page.screenshot({ path: `${OUT}/pages/FAIL-${s.id.replace(/\W+/g, "_")}-${tag}.jpg`, type: "jpeg", quality: 60 }).catch(() => undefined); }
  write({ mode: MODE, scenario: s.id, path: s.path, tag, engine: setup.engine, measured, url, title, h1, heads, failure, errors: [...new Set(errors)].slice(0, 8), ms: Date.now() - started, issues: [...agg.values()] });
  await context.close().catch(() => undefined);
}

type Job = () => Promise<void>;
const jobs: Job[] = [];
const pool = SCENARIOS.filter(s => !ONLY || ONLY.test(s.id));
const C: Setup = { engine: "chromium", coarse: true }, F: Setup = { engine: "chromium", coarse: false };

if (MODE === "matrix") for (const s of pool) { jobs.push(() => sweep(s, COARSE, C, "touch", undefined, undefined, true)); jobs.push(() => sweep(s, FINE, F, "mouse", undefined, undefined, true)); }

if (MODE === "alt") for (const s of pool.filter(item => !item.act)) {
  jobs.push(() => sweep(s, sizes("390×844 320×568 430×932 568×320 844×390 768×1024 1024×768 1024×1366"), { engine: "webkit", coarse: true, style: "ios", theme: "dark", language: "en", colorScheme: "dark" }, "webkit-ios-en-dark", undefined, undefined, true));
  jobs.push(() => sweep(s, sizes("1440×900 320×640 768×800 1024×768 1280×720 1920×1080 2560×1440"), { engine: "firefox", coarse: false, style: "clean", theme: "dark", language: "en", colorScheme: "dark" }, "firefox-clean-en-dark", undefined, undefined, true));
}

const big = (page: Page) => page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
if (MODE === "zoom") for (const s of pool) {
  jobs.push(() => sweep(s, sizes("390×844 320×568 568×320 844×390 768×1024 1024×768"), C, "touch-200", big, undefined, true));
  jobs.push(() => sweep(s, sizes("1440×900 320×640 800×600 1024×480 1024×768 1366×768"), F, "mouse-200", big, undefined, true));
  // Cỡ chữ mặc định của trình duyệt 32px: khác ca trên ở chỗ media query theo rem cũng đổi, giống người dùng chỉnh thật.
  jobs.push(() => sweep(s, sizes("1440×900 1920×1080 1280×720 1024×768 800×600 390×844"), { ...F, font: 32 }, "font-32", async page => {
    const got = await page.evaluate(() => [parseFloat(getComputedStyle(document.documentElement).fontSize), matchMedia("(min-width: 32rem)").matches, matchMedia("(min-width: 48rem)").matches, innerWidth]);
    if (got[0] !== 32 || got[2]) throw new Error(`cỡ chữ mặc định không ăn: ${got}`);
  }, undefined, true));
  // 1280×1024 phóng 400% và 1280×720 phóng 400%/200%: khung CSS nhỏ lại, DPR tăng tương ứng.
  jobs.push(() => sweep(s, sizes("320×256 320×180 640×360 853×480 1024×576"), { ...F, dpr: 4 }, "reflow", undefined, undefined, true));
}

const signature = () => { const main = document.querySelector("main") ?? document.body; let h = 0; for (const el of main.querySelectorAll("button,a,input,h1,h2,h3,section,canvas")) { const r = el.getBoundingClientRect(); if (!r.width) continue; for (const v of [r.width, r.height, r.x]) h = (h * 31 + Math.round(v)) | 0; } return { h, height: main.scrollHeight, focus: document.activeElement?.tagName ?? "" }; };
if (MODE === "edges") for (const s of pool.filter(item => !item.extra)) for (const setup of [C, F]) jobs.push(async () => {
  const widths = [359, 380, 400, 640, 768, 1024, 1280, 1440, 1536].flatMap(n => [n - 1, n, n + 1]).map(w => [w, 800] as Size);
  const heights = [540, 541, 720].flatMap(n => [n - 1, n, n + 1]);
  const lists: Size[][] = [widths, [...new Set(heights)].map(h => [844, h] as Size), [...new Set(heights)].map(h => [1024, h] as Size)];
  const started = Date.now();
  const { context, page, errors } = await open(s, lists[0]![0]!, setup);
  const agg: Agg = new Map(); const drift: string[] = []; const lost: string[] = []; let measured = 0; let failure: string | undefined;
  try {
    await load(page, s);
    for (const list of lists) {
      const up = new Map<string, { h: number; height: number }>();
      await page.setViewportSize({ width: list[0]![0], height: list[0]![1] }); await settle(page);
      await page.evaluate(() => { const el = [...document.querySelectorAll<HTMLElement>("main button, main a[href], main input")].find(e => e.checkVisibility() && !e.closest("[inert]")); el?.focus({ preventScroll: true }); (window as unknown as { __f: unknown }).__f = document.activeElement; });
      for (const [turn, sizesInTurn] of [["up", list], ["down", [...list].reverse()]] as const) for (const size of sizesInTurn) {
        await page.setViewportSize({ width: size[0], height: size[1] }); await settle(page);
        if (turn === "up") await measure(page, agg, at(size), setup.coarse);
        measured += 1;
        const sig = await page.evaluate(signature);
        if (turn === "up") up.set(at(size), sig); else { const old = up.get(at(size))!; if (Math.abs(old.height - sig.height) > 2) drift.push(`${at(size)}: cao ${old.height} → ${sig.height}`); }
        const state = await page.evaluate(() => { const f = (window as unknown as { __f: HTMLElement }).__f; return { same: document.activeElement === f, alive: f.isConnected && f.checkVisibility(), tag: document.activeElement?.tagName }; });
        if (!state.same && state.tag === "BODY" && state.alive) lost.push(`${turn} ${at(size)}`);
      }
    }
  } catch (error) { failure = String(error).slice(0, 400); }
  write({ mode: MODE, scenario: s.id, path: s.path, tag: setup.coarse ? "touch" : "mouse", measured, drift, lost, failure, errors: [...new Set(errors)].slice(0, 6), ms: Date.now() - started, issues: [...agg.values()] });
  await context.close();
});
if (MODE === "fresh") for (const s of pool.filter(item => !item.extra)) for (const [setup, size] of [...sizes("359×800 380×800 400×800 640×800 768×800 844×540 844×541 1024×800 1024×540 1024×541").map(z => [C, z] as const), ...sizes("767×800 768×800 1023×800 1024×800 1280×720 1440×720 1536×800").map(z => [F, z] as const)]) jobs.push(() => sweep(s, [size], setup, `fresh-${setup.coarse ? "touch" : "mouse"}`));

if (MODE === "axe") for (const s of pool) for (const [setup, size, tag] of [[C, [390, 844], "touch-light"], [{ ...F, theme: "dark", colorScheme: "dark" }, [1440, 900], "mouse-dark"]] as [Setup, Size, string][]) jobs.push(async () => {
  const { context, page } = await open(s, size, setup);
  let failure: string | undefined; let rows: unknown[] = []; let incomplete: unknown[] = [];
  try {
    await load(page, s); await page.waitForTimeout(300);
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    rows = result.violations.map(v => ({ id: v.id, impact: v.impact, tags: v.tags.filter(t => /wcag|best/.test(t)), nodes: v.nodes.map(n => ({ target: n.target.join(" "), html: n.html.slice(0, 260), why: n.failureSummary?.slice(0, 300) })).slice(0, 12), count: v.nodes.length }));
    incomplete = result.incomplete.map(v => ({ id: v.id, count: v.nodes.length }));
  } catch (error) { failure = String(error).slice(0, 400); }
  write({ mode: MODE, scenario: s.id, path: s.path, tag, failure, rows, incomplete });
  await context.close();
});

// Đồng hồ: 20 kiểu, mọi dạng chuỗi của T01.
if (MODE === "timer") for (const style of UI_STYLES) for (const [coarse, size] of [...sizes("320×568 390×844 568×320 844×390 768×1024 1024×768").map(z => [true, z] as const), ...sizes("1024×768 1440×900 1920×1080 800×600").map(z => [false, z] as const)]) for (const where of ["timer", "relay", "room", "daily"] as const) {
  if (where !== "timer" && !["390×844", "568×320", "1440×900"].includes(at(size))) continue;
  jobs.push(async () => {
    const base = { timer: { path: "/timer" }, relay: { path: "/timer", store: { "cfop-timer-relay": "relay-2-4" } }, room: { path: "/rooms/ABCD", persona: "member" as const }, daily: { path: "/daily", persona: "member" as const } }[where];
    const s: Scenario = { id: `timer:${where}`, area: "timer", ...base };
    const { context, page, errors } = await open(s, size, { engine: "chromium", coarse, style, theme: coarse ? "light" : "dark", store: { "cfop-timer-inspection": "off", "cfop-timer-hold-ms": "0", "cfop-timer-event": "333" } });
    const seenRows: unknown[] = []; let failure: string | undefined; let file: string | undefined; let applied: string | undefined;
    try {
      const T0 = Date.now(); await page.clock.install({ time: T0 });
      await page.goto(BASE + s.path);
      const digits = page.locator(".cfop-digits-text").first();
      await digits.waitFor();
      await page.evaluate(() => document.fonts.ready); await page.clock.runFor(1500); await page.evaluate(() => document.fonts.ready); await page.clock.pauseAt(T0 + 600_000);
      applied = await page.evaluate(() => document.documentElement.dataset.style ?? "paper");
      const look = async (state: string) => {
        const box = await digits.evaluate(node => {
          const range = document.createRange(); range.selectNodeContents(node); const r = range.getBoundingClientRect(); const own = node.getBoundingClientRect();
          let over = Math.max(-r.left, r.right - innerWidth, -r.top, r.bottom - innerHeight), by = "khung nhìn";
          let fixed = getComputedStyle(node).position === "fixed"; for (let n = node.parentElement; n && n !== document.body && !fixed; n = n.parentElement) { const c = getComputedStyle(n); if (c.position === "fixed") fixed = true; if (c.overflowX === "visible" && c.overflowY === "visible") continue; const b = n.getBoundingClientRect(); const o = Math.max(c.overflowX === "visible" ? -9999 : Math.max(b.left - r.left, r.right - b.right), c.overflowY === "visible" ? -9999 : Math.max(b.top - own.top - own.height * 0.2, own.bottom - own.height * 0.2 - b.bottom)); if (o > over) { over = o; by = (n.getAttribute("class") ?? n.tagName).slice(0, 90); } }
          return { text: node.textContent, x: r.left, w: r.width, h: own.height, font: parseFloat(getComputedStyle(node).fontSize), lines: Math.round(node.getClientRects().length), over, by, count: (JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]") as unknown[]).length };
        });
        seenRows.push({ state, ...box });
        if (box.over > 1 && !file) { file = `shots/timer-${SHARD}-${++shotIndex}.jpg`; await page.screenshot({ path: `${OUT}/${file}`, type: "jpeg", quality: 60 }); }
      };
      await look("chờ");
      await page.locator("body").click({ position: { x: 1, y: 1 }, force: true }).catch(() => undefined);
      await page.keyboard.down("Space"); await page.clock.runFor(100); await look("giữ"); await page.keyboard.up("Space");
      await page.clock.runFor(300);
      // Ngày và phòng luôn có 15 giây quan sát: nhấn thêm lần nữa mới chạy.
      if (/^0+[.,]0+$/.test((await digits.textContent()) ?? "")) { await look("quan sát"); await page.keyboard.down("Space"); await page.clock.runFor(1500); await page.keyboard.up("Space"); await page.clock.runFor(300); }
      let clock = 300;
      for (const target of [59_900, 60_000, 599_900, 600_000, 6_000_000, 36_000_000]) { await page.clock.fastForward(target - clock); clock = target; await page.clock.runFor(40); clock += 40; await look(`chạy ${target}`); }
      await page.keyboard.press("Space"); await page.clock.runFor(700); await look("dừng");
      if (coarse && where === "timer") { await page.setViewportSize({ width: size[1], height: size[0] }); await page.clock.runFor(500); await look("xoay sau khi dừng"); }
    } catch (error) { failure = String(error).slice(0, 400); }
    write({ mode: MODE, style, applied, where, coarse, size: at(size), rows: seenRows, failure, shot: file, errors: [...new Set(errors)].slice(0, 4) });
    await context.close();
  });
}

// Vùng an toàn giả lập bằng CDP.
if (MODE === "safe") for (const s of pool) for (const [size, inset] of [[[390, 844], { top: 47, bottom: 34 }], [[320, 568], { top: 20, bottom: 0 }], [[844, 390], { left: 47, right: 47, bottom: 21 }], [[568, 320], { left: 47, right: 47, bottom: 21 }], [[820, 1180], { top: 24, bottom: 20 }], [[1180, 820], { top: 24, bottom: 20 }]] as [Size, { top?: number; left?: number; right?: number; bottom?: number }][]) jobs.push(() => sweep(s, [size], { ...C, dpr: size[0] > 700 ? 2 : 3 }, `inset-${at(size)}`, async page => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride" as never, { insets: { top: 0, left: 0, right: 0, bottom: 0, ...inset } } as never);
  const got = await page.evaluate(() => { const d = document.createElement("div"); d.style.cssText = "position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"; document.body.append(d); const c = getComputedStyle(d); const v = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(parseFloat); d.remove(); return v; });
  if (got.reduce((a, b) => a + b, 0) === 0) throw new Error("Không đặt được vùng an toàn giả lập");
}, async (page, agg) => {
  const rows = await page.evaluate(i => {
    const out: Issue[] = []; const list: Element[] = [];
    const modal = [...document.querySelectorAll('[role="dialog"]')].filter(d => d.getBoundingClientRect().width > 0).at(-1);
    for (const el of document.querySelectorAll<HTMLElement>("button,a[href],input,select,textarea,h1,h2,p,label,canvas")) {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('[aria-hidden="true"],[inert],[data-sonner-toaster]') || (modal && !modal.contains(el))) continue;
      const r = el.getBoundingClientRect(); if (r.width < 3 || r.height < 3 || r.right < 0 || r.left > innerWidth) continue;
      let fixed = false, xscroll = false; for (let n: Element | null = el; n; n = n.parentElement) { const c = getComputedStyle(n); if (c.position === "fixed") fixed = true; if (/auto|scroll/.test(c.overflowX) && n.scrollWidth > n.clientWidth + 1) xscroll = true; }
      const why: string[] = [];
      if (!xscroll && r.left < i.left - 1) why.push(`trái ${r.left.toFixed(0)}<${i.left}`);
      if (!xscroll && r.right > innerWidth - i.right + 1) why.push(`phải ${r.right.toFixed(0)}>${innerWidth - i.right}`);
      if (fixed && r.top < i.top - 1 && r.bottom > 0) why.push(`trên ${r.top.toFixed(0)}<${i.top}`);
      if (fixed && r.bottom > innerHeight - i.bottom + 1 && r.top < innerHeight) why.push(`dưới ${r.bottom.toFixed(0)}>${innerHeight - i.bottom}`);
      if (why.length) { list.push(el); out.push({ kind: "safe-area", el: `${el.tagName.toLowerCase()}.${(el.getAttribute("class") ?? "").split(/\s+/).slice(0, 8).join(".")}`, text: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 50), detail: why.join("; "), box: [r.x, r.y, r.width, r.height] }); }
    }
    (window as unknown as { __qa: Element[] }).__qa = list;
    return out;
  }, { top: 0, left: 0, right: 0, bottom: 0, ...inset });
  const shots = await capture(page, "safe", rows, 2);
  rows.forEach((row, index) => { const key = `${row.kind}|${row.el}`; if (!agg.has(key)) agg.set(key, { ...row, sizes: [at(size)], shot: shots[index] }); });
}, true));

const KEY_PAGES = ["home:first", "home:played", "learn:path-333", "learn:solve", "learn:solve-cfop", "learn:review-cfop", "learn:catalog-cfop", "practice:timer-333", "practice:timer-777", "practice:play-333", "practice:coach-data", "data:history-48", "data:cubes", "tools:video", "tools:replay", "tools:mosaic", "compete:daily-done", "compete:rooms", "compete:room-active", "compete:room-finished", "rank:competition", "awards:vote", "awards:podium-guess", "wca:calendar", "wca:top", "wcacomp:info", "wcacomp:live", "person:compare-two", "community:feed", "social:chat", "group:members", "group:comp-manage", "me:profile", "me:settings-appearance", "admin:open", "help:faq", "feedback:contact", "legal:terms", "error:404"];
const keyed = pool.filter(s => KEY_PAGES.includes(s.id));
if (MODE === "styles") for (const style of UI_STYLES) for (const s of keyed) {
  jobs.push(() => sweep(s, sizes("390×844 320×568 844×390 768×1024"), { ...C, style, theme: "dark", colorScheme: "dark" }, `touch-dark-${style}`, undefined, undefined, true));
  jobs.push(() => sweep(s, sizes("1440×900 1024×768 1280×720"), { ...F, style, theme: "light" }, `mouse-light-${style}`, undefined, undefined, true));
}
if (MODE === "nav") for (const nav of ["classic", "center", "side"]) for (const s of keyed) {
  for (const place of ["top", "bottom", "left", "right"]) jobs.push(() => sweep(s, sizes("820×1180 768×1024 1024×768 1180×820 800×541 1024×541"), { ...C, store: { "cfop-nav-style": nav, "cfop-tablet-nav-position": place } }, `tablet-${nav}-${place}`));
  jobs.push(() => sweep(s, sizes("390×844 320×568 568×320 844×390"), { ...C, store: { "cfop-nav-style": nav } }, `phone-${nav}`));
  jobs.push(() => sweep(s, sizes("1440×900 1024×768 1024×600 1366×768 800×600 1024×480 844×390"), { ...F, store: { "cfop-nav-style": nav } }, `desktop-${nav}`));
}
if (MODE === "prefs") for (const s of pool.filter(item => !item.extra)) {
  // Giảm chuyển động: không còn hoạt ảnh lặp vô hạn hay chuyển động dài.
  jobs.push(async () => {
    const { context, page } = await open(s, [390, 844], { ...C, reducedMotion: "reduce" }); let moving: unknown[] = []; let failure: string | undefined;
    try { await load(page, s); await page.waitForTimeout(800); moving = await page.evaluate(() => document.getAnimations().filter(a => a.playState === "running").map(a => { const e = a.effect as KeyframeEffect; const t = e.getComputedTiming(); return { name: (a as CSSAnimation).animationName ?? "transition", el: (e.target?.getAttribute("class") ?? "").slice(0, 100), duration: t.duration, iterations: t.iterations === Infinity ? "∞" : t.iterations }; })); } catch (error) { failure = String(error).slice(0, 300); }
    write({ mode: MODE, scenario: s.id, tag: "reduced-motion", moving, failure }); await context.close();
  });
  // Theo hệ thống: đổi sáng/tối khi trang đang mở, đo cả hai.
  jobs.push(async () => {
    const { context, page } = await open(s, [1440, 900], { ...F, theme: "system", colorScheme: "light" }); const rows: unknown[] = []; let failure: string | undefined;
    try { await load(page, s); for (const colorScheme of ["light", "dark", "light"] as const) { await page.emulateMedia({ colorScheme }); await settle(page); rows.push(await page.evaluate(() => ({ dark: document.documentElement.classList.contains("dark"), theme: document.documentElement.dataset.theme ?? null, bg: getComputedStyle(document.body).backgroundColor, ink: getComputedStyle(document.body).color, scheme: getComputedStyle(document.documentElement).colorScheme }))); } } catch (error) { failure = String(error).slice(0, 300); }
    write({ mode: MODE, scenario: s.id, tag: "system-theme", rows, failure }); await context.close();
  });
}

if (MODE === "tab") for (const s of pool.filter(item => ["home:played", "learn:path-333", "learn:solve-cfop", "practice:timer-333", "data:history-48", "compete:daily-done", "wca:top", "community:feed", "me:settings-appearance", "wcacomp:info", "legal:data-deletion", "rank:player"].includes(item.id))) for (const size of [[1440, 900], [1440, 720]] as Size[]) for (const back of [false, true]) jobs.push(async () => {
  const { context, page, errors } = await open(s, size, F); const stops: Record<string, unknown>[] = []; let failure: string | undefined; let skip: unknown;
  try {
    await load(page, s);
    for (let i = 0; i < 400; i += 1) {
      await page.keyboard.press(back ? "Shift+Tab" : "Tab"); await page.waitForTimeout(40);
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null; if (!el || el === document.body) return null;
        const w = window as unknown as { __n?: number }; const first = el.dataset.qaStop === undefined; if (first) el.dataset.qaStop = String((w.__n = (w.__n ?? 0) + 1));
        const r = el.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const hit = document.elementFromPoint(x, y); const c = getComputedStyle(el);
        const labels = (el as HTMLInputElement).labels;
        return { first, tag: el.tagName, name: (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 50), cls: (el.getAttribute("class") ?? "").slice(0, 90), box: [r.x, r.y, r.width, r.height].map(Math.round), inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, hit: Boolean(hit && (el.contains(hit) || hit.contains(el) && el.tagName === "INPUT" || [...(labels ?? [])].some(l => l.contains(hit)))), visible: el.checkVisibility({ opacityProperty: true, visibilityProperty: true }), ring: (c.outlineStyle !== "none" && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== "none", tabIndex: el.tabIndex };
      });
      if (!stop) { if (stops.length) break; continue; }
      if (!stop.first) break;
      stops.push(stop);
    }
    if (!back) {
      await page.reload(); await settle(page, true); await page.keyboard.press("Tab"); const name = await page.evaluate(() => document.activeElement?.textContent); await page.keyboard.press("Enter"); await page.waitForTimeout(150); await page.keyboard.press("PageDown"); await page.waitForTimeout(500); await page.keyboard.press("End"); await page.waitForTimeout(700);
      skip = await page.evaluate(name => { const m = document.querySelector("main")!; const e = m.scrollHeight > m.clientHeight + 1 ? m : document.documentElement; return { name, target: document.activeElement?.id, top: e.scrollTop, max: e.scrollHeight - e.clientHeight }; }, name);
    }
  } catch (error) { failure = String(error).slice(0, 300); }
  write({ mode: MODE, scenario: s.id, size: at(size), back, stops, skip, failure, errors }); await context.close();
});

const mine = jobs.filter((_, i) => i % SHARDS === SHARD - 1);
console.log(`${MODE} ${SHARD}/${SHARDS}: ${mine.length}/${jobs.length} việc`);
let next = 0, done = 0; const t0 = Date.now();
await Promise.all(Array.from({ length: WORKERS }, async () => {
  while (next < mine.length) {
    const job = mine[next++]!;
    await Promise.race([job(), new Promise((_, no) => setTimeout(() => no(new Error("quá 10 phút")), 600_000))]).catch(error => write({ mode: MODE, crash: String(error).slice(0, 400) }));
    done += 1;
    if (done % 10 === 0) console.log(`${done}/${mine.length} sau ${Math.round((Date.now() - t0) / 1000)}s`);
  }
}));
if (unmocked.size) write({ mode: MODE, unmocked: [...unmocked] });
console.log("Truy vấn chưa giả lập:", [...unmocked].join(", ") || "không có");
for (const b of browsers.values()) await (await b).close();
process.exit(0);
