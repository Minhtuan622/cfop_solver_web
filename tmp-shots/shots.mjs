import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });

const history = [12840, 13420, 11900, 14070, 13010, 12550, 15230, 12980, 13760, 12110, 14890, 13340, 12720].map((ms, i) => ({
  id: `s${i}`, createdAt: Date.now() - i * 90_000, elapsedMs: ms, inspectionMs: 8000, input: "R U2 F' L2 D B2 R' U F2 D'",
  inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
}));

const report = [];
const browser = await chromium.launch();

async function shot({ name, decor = "auto", style = "paper", theme = "light", path = "/", width = 390, height = 844, phone = width < 500, bottom, act, motion }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: motion });
  await context.addInitScript(([decor, style, theme, history]) => {
    localStorage.setItem("cfop-season-decor", decor);
    localStorage.setItem("cfop-ui-style", JSON.stringify({ style, updatedAt: 1 }));
    localStorage.setItem("cfop-theme", theme);
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
    localStorage.setItem("cfop-experience-v1", "fast");
  }, [decor, style, theme, history]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60_000 });
    if (act) await act(page);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);
    if (bottom) {
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const main = document.querySelector("main");
        if (main) main.scrollTop = main.scrollHeight;
      });
      await page.waitForTimeout(600);
    }
    const info = await page.evaluate(() => {
      const main = document.querySelector("main");
      const scene = document.querySelector(".season-scene");
      const box = scene?.getBoundingClientRect();
      return {
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        extraScroll: document.documentElement.scrollHeight - innerHeight,
        mainScroll: main ? main.scrollHeight - main.clientHeight : null,
        season: document.documentElement.dataset.season ?? "none",
        scene: box && box.width ? [Math.round(box.top), Math.round(box.bottom)] : null,
      };
    });
    await page.screenshot({ path: `shots/${name}.png` });
    report.push({ name, ...info, errors });
  } catch (error) {
    report.push({ name, failed: String(error), errors });
  }
  await context.close();
}

const seasons = ["noel","newyear","tet","tetvalentine","valentine","womensday","reunification","labourday","midautumn","nationalday","halloween","vnwomensday","teachersday"];
for (const decor of seasons) {
  await shot({ name: `${decor}-light`, decor });
  await shot({ name: `${decor}-dark`, decor, theme: "dark" });
}
for (const decor of ["tet", "halloween", "midautumn"]) {
  await shot({ name: `${decor}-desk`, decor, width: 1280, height: 800 });
  await shot({ name: `${decor}-learn`, decor, path: "/learn", width: 1280, height: 800 });
  await shot({ name: `${decor}-solver`, decor, path: "/learn/solve" });
  await shot({ name: `${decor}-timer`, decor, path: "/timer" });
}
await shot({ name: "neon-off", decor: "off", style: "neon", theme: "dark" });
await shot({ name: "neon-noel", decor: "noel", style: "neon", theme: "dark" });
await shot({ name: "stackmat-tet", decor: "tet", style: "stackmat" });

writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
