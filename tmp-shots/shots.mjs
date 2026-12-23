import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });
const history = [12840, 13420, 11900, 14070, 13010, 12550].map((ms, i) => ({
  id: `s${i}`, createdAt: Date.now() - i * 90_000, elapsedMs: ms, inspectionMs: 8000, input: "R U2 F' L2 D B2 R' U F2 D'",
  inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
}));
const sizes = [[360, 640], [360, 740], [390, 844], [430, 932], [820, 1180], [1024, 768], [1180, 820], [1280, 720], [1280, 800], [1280, 860], [1366, 768], [1440, 900], [1600, 900], [1920, 1080]];
const landscape = [[740, 360], [844, 390], [932, 430]];
const report = [];
const browser = await chromium.launch();
for (const style of ["paper", "clean", "neon", "candy", "stackmat"]) {
  for (const [lang, exp, decor] of [["vi", "new", "off"], ["vi", "fast", "off"], ["en", "new", "off"], ["vi", "new", "noel"]]) {
    for (const touch of [false, true]) {
    const context = await browser.newContext(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 860 } });
    await context.addInitScript(([style, lang, exp, decor, history]) => {
      localStorage.setItem("cfop-season-decor", decor);
      localStorage.setItem("cfop-ui-style", JSON.stringify({ style, updatedAt: 1 }));
      localStorage.setItem("cfop-language", lang);
      if (exp === "fast") {
        localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
        localStorage.setItem("cfop-experience-v1", "fast");
      }
    }, [style, lang, exp, decor, history]);
    const page = await context.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 90_000 });
    await page.waitForSelector(".cfop-cube-tiles a", { timeout: 60_000 });
    for (const [width, height] of touch ? landscape : sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const info = await page.evaluate(() => {
        const nav = document.querySelector(".cfop-cube-tiles");
        const bad = [];
        for (const a of nav.querySelectorAll("a")) {
          const cs = getComputedStyle(a);
          const icon = a.querySelector("svg");
          const text = a.querySelector("span");
          const title = text.firstElementChild;
          const detail = text.children[1];
          const need = parseFloat(cs.paddingTop) + parseFloat(getComputedStyle(icon).height) + text.offsetHeight + parseFloat(cs.paddingBottom);
          const over = Math.round(need - a.clientHeight);
          const wide = title.scrollWidth - title.clientWidth;
          const shown = detail && getComputedStyle(detail).display !== "none";
          const cut = shown ? detail.scrollHeight - detail.clientHeight : 0;
          if (over > 1 || wide > 1 || cut > 2) bad.push({ title: title.textContent, over, wide, cut });
        }
        const details = [...nav.querySelectorAll("a > span > span:nth-child(2)")].filter(d => getComputedStyle(d).display !== "none").length;
        return { grid: nav.clientWidth, tiles: nav.querySelectorAll("a").length, details, bad };
      });
      const name = `${style}-${lang}-${exp}-${decor}-${width}x${height}${touch ? "-touch" : ""}`;
      report.push({ name, ...info });
      if (lang === "vi" && exp === "new" && decor === "off" && (width === 1280 && height === 860 || width === 390 || (style === "stackmat" && (width === 1440 || width === 820 || touch && width === 844)))) {
        await page.screenshot({ path: `shots/${name}.png` });
      }
    }
    await context.close();
    }
  }
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
