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

async function shot({ name, style, theme, path, width, height, phone, act }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: !!phone, hasTouch: !!phone });
  await context.addInitScript(([style, theme, history]) => {
    localStorage.setItem("cfop-ui-style", JSON.stringify({ style, updatedAt: 1 }));
    localStorage.setItem("cfop-theme", theme);
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
    localStorage.setItem("cfop-experience", "fast");
  }, [style, theme, history]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60_000 });
    await page.waitForTimeout(1500);
    if (act) await act(page);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      style: document.documentElement.dataset.style ?? "paper",
      url: location.pathname,
      fonts: [...document.fonts].filter(f => f.status === "loaded").map(f => f.family).filter((v, i, a) => a.indexOf(v) === i),
    }));
    await page.screenshot({ path: `shots/${name}.png` });
    report.push({ name, ...info, errors });
  } catch (error) {
    report.push({ name, failed: String(error), errors });
  }
  await context.close();
}

const appearance = async page => {
  await page.getByRole("tab", { name: "Giao diện" }).click({ timeout: 10_000 });
  await page.waitForTimeout(800);
};

for (const style of ["paper", "clean", "neon", "candy", "stackmat"]) {
  for (const theme of ["light", "dark"]) {
    await shot({ name: `${style}-${theme}-phone-timer`, style, theme, path: "/timer", width: 390, height: 844, phone: true });
    await shot({ name: `${style}-${theme}-desk-learn`, style, theme, path: "/learn", width: 1280, height: 800 });
  }
  await shot({ name: `${style}-light-desk1024-timer`, style, theme: "light", path: "/timer", width: 1024, height: 700 });
  await shot({ name: `${style}-light-phone360-learn`, style, theme: "light", path: "/learn", width: 360, height: 740, phone: true });
  await shot({ name: `${style}-light-phone-history`, style, theme: "light", path: "/history", width: 390, height: 844, phone: true });
  await shot({ name: `${style}-light-desk-settings`, style, theme: "light", path: "/settings", width: 1280, height: 900, act: appearance });
}

writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
