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
    await page.waitForTimeout(6500);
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

const appearance = async page => {
  await page.getByRole("tab", { name: "Giao diện" }).click({ timeout: 10_000 });
};

for (const decor of ["noel", "tet"]) {
  await shot({ name: `${decor}-phone-home`, decor });
  await shot({ name: `${decor}-phone-home-dark`, decor, theme: "dark" });
  await shot({ name: `${decor}-phone-small-home`, decor, width: 360, height: 667 });
  await shot({ name: `${decor}-phone-timer`, decor, path: "/timer" });
  await shot({ name: `${decor}-phone-history-end`, decor, path: "/history", bottom: true });
  await shot({ name: `${decor}-desk-home`, decor, width: 1280, height: 800 });
  await shot({ name: `${decor}-desk-home-dark`, decor, theme: "dark", width: 1280, height: 800 });
  await shot({ name: `${decor}-desk-wide-home`, decor, width: 1920, height: 960 });
  await shot({ name: `${decor}-desk-timer`, decor, path: "/timer", width: 1280, height: 800 });
  await shot({ name: `${decor}-desk-learn`, decor, path: "/learn", width: 1280, height: 800 });
}
await shot({ name: "noel-neon-dark-phone-home", decor: "noel", style: "neon", theme: "dark" });
await shot({ name: "noel-clean-desk-home", decor: "noel", style: "clean", width: 1280, height: 800 });
await shot({ name: "noel-reduced-phone-home", decor: "noel", motion: "reduce" });
await shot({ name: "off-phone-home", decor: "off" });
await shot({ name: "auto-desk-settings", path: "/settings", width: 1280, height: 900, act: appearance });
await shot({ name: "auto-phone-settings", path: "/settings", act: async page => {
  await page.getByRole("combobox").first().click({ timeout: 10_000 });
  await page.getByRole("option", { name: "Giao diện" }).click({ timeout: 10_000 });
} });

writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
