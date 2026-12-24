import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });
const history = [12840, 13420, 11900, 14070, 13010, 12550].map((ms, i) => ({
  id: `s${i}`, createdAt: Date.now() - i * 90_000, elapsedMs: ms, inspectionMs: 8000, input: "R U2 F' L2 D B2 R' U F2 D'",
  inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
}));
const report = [];
const browser = await chromium.launch();
const styles = ["ios", "android", "win11", "macos", "winxp", "win95"];
for (const style of styles) {
  for (const theme of ["light", "dark"]) {
    for (const [device, viewport] of [["phone", { width: 390, height: 844 }], ["desk", { width: 1280, height: 860 }]]) {
      for (const decor of theme === "light" && device === "desk" ? ["off", "auto"] : ["off"]) {
        const context = await browser.newContext(device === "phone" ? { viewport, hasTouch: true, isMobile: true } : { viewport });
        await context.addInitScript(([style, theme, decor, history]) => {
          localStorage.setItem("cfop-season-decor", decor);
          localStorage.setItem("cfop-ui-style", JSON.stringify({ style, updatedAt: 1 }));
          localStorage.setItem("cfop-theme", theme);
          localStorage.setItem("cfop-language", "vi");
          localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
          localStorage.setItem("cfop-experience-v1", "fast");
        }, [style, theme, decor, history]);
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", error => errors.push(String(error)));
        for (const [name, path] of [["home", "/"], ["timer", "/timer"], ["settings", "/settings"], ["history", "/history"], ["learn", "/learn"]]) {
          if (decor === "auto" && name !== "home") continue;
          await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 90_000 });
          await page.waitForTimeout(name === "timer" ? 6000 : 1200);
          await page.evaluate(() => document.fonts.ready);
          if (name === "settings") {
            const picker = page.getByRole("radiogroup", { name: "Phong cách" });
            if (!(await picker.count())) {
              await page.getByText("Giao diện", { exact: true }).first().click().catch(() => {});
              await page.getByText("Phong cách", { exact: true }).first().click().catch(() => {});
              await page.waitForTimeout(800);
            }
            await picker.first().scrollIntoViewIfNeeded().catch(() => {});
            await page.waitForTimeout(500);
          }
          const info = await page.evaluate(() => ({
            style: document.documentElement.dataset.style,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            fonts: [...document.fonts].filter(face => face.status === "loaded").map(face => face.family).filter((f, i, all) => all.indexOf(f) === i),
          }));
          const file = `${style}-${theme}-${device}-${name}${decor === "auto" ? "-noel" : ""}`;
          report.push({ file, ...info, errors: errors.splice(0) });
          await page.screenshot({ path: `shots/${file}.jpg`, type: "jpeg", quality: 88 });
        }
        await context.close();
      }
    }
  }
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
