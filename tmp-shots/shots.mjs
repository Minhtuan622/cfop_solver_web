import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });
const day = 86_400_000;
const history = Array.from({ length: 260 }, (_, i) => ({
  id: `s${i}`, createdAt: Date.now() - Math.floor(i / 12) * day - i * 1000, elapsedMs: i === 7 ? 9420 : 11000 + (i % 9) * 420, inspectionMs: 8000,
  input: "R U2 F' L2 D B2 R' U F2 D'", inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
}));
const wardrobe = { owned: ["hat-nonla", "hat-crown", "glasses-round", "glasses-shades", "scarf-red", "scarf-stripe"], worn: { hat: "hat-nonla", glasses: "glasses-round", scarf: "scarf-red" }, openedDay: "2026-01-01", updatedAt: 1 };
const report = [];
const browser = await chromium.launch();

async function open(device, theme) {
  const viewport = device === "phone" ? { width: 390, height: 844 } : { width: 1366, height: 800 };
  const context = await browser.newContext(device === "phone" ? { viewport, hasTouch: true, isMobile: true, locale: "vi-VN", acceptDownloads: true } : { viewport, locale: "vi-VN", acceptDownloads: true });
  await context.addInitScript(([theme, history, wardrobe]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("cfop-season-decor", "off");
    localStorage.setItem("cfop-theme", theme);
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-inspection-enabled", "off");
    localStorage.setItem("cfop-timer-inspection", "off");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
    localStorage.setItem("cfop-mascot-wardrobe-v1", JSON.stringify(wardrobe));
    localStorage.setItem("cfop-experience-v1", "fast");
  }, [theme, history, wardrobe]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  return { context, page, errors };
}
const shot = async (page, errors, name) => {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  report.push({ name, overflow, errors: errors.splice(0) });
  await page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 85 });
};
const step = async (name, run) => {
  try { await run(); } catch (error) { report.push({ name, failed: String(error) }); }
};

for (const [device, theme] of [["phone", "light"], ["desk", "dark"]]) {
  await step(`${device}-mascot`, async () => {
    const { context, page, errors } = await open(device, theme);
    await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForTimeout(3000);
    await shot(page, errors, `${device}-1-home`);
    await page.getByRole("button", { name: /^Xem Bé/ }).click();
    await page.waitForTimeout(1200);
    await shot(page, errors, `${device}-2-sheet-before`);
    await page.getByRole("button", { name: "Mở lì xì hôm nay" }).click();
    await page.waitForTimeout(1200);
    await shot(page, errors, `${device}-3-sheet-opened`);
    const make = page.getByRole("button", { name: "Tạo ảnh khoe" });
    await make.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await shot(page, errors, `${device}-4-sheet-bottom`);
    if (device === "desk") {
      const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15_000 }), make.click()]);
      await download.saveAs("shots/card.png");
    }
    await context.close();
  });
  await step(`${device}-timer`, async () => {
    const { context, page, errors } = await open(device, theme);
    await page.goto(BASE + "/timer", { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForTimeout(5000);
    await page.keyboard.press("Space");
    await page.waitForTimeout(5200);
    await shot(page, errors, `${device}-5-running`);
    await page.waitForTimeout(5500);
    await shot(page, errors, `${device}-6-over`);
    await page.keyboard.press("Space");
    await page.waitForTimeout(2500);
    await shot(page, errors, `${device}-7-done`);
    await context.close();
  });
}

await step("contact-sheet", async () => {
  const { context, page, errors } = await open("desk", "light");
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    const { mascotSvg, MASCOT_VIEW_BOX } = await import("/src/components/common/mascot/mascotSvg.ts");
    const { itemSvg } = await import("/src/components/common/mascot/wardrobeSvg.ts");
    const { WARDROBE_ITEMS } = await import("/src/lib/wardrobe.ts");
    const animals = ["horse", "goat", "monkey", "rooster", "dog", "pig", "rat", "buffalo", "tiger", "cat", "dragon", "snake"];
    const hats = ["hat-nonla", "hat-beanie", "hat-crown", "hat-party"];
    const glasses = ["glasses-round", "glasses-shades", "glasses-heart", "glasses-star"];
    const scarves = ["scarf-red", "scarf-stripe", "scarf-blue", "scarf-gold"];
    document.body.innerHTML = `<div style="background:#f4f0e8;display:grid;grid-template-columns:repeat(6,200px);gap:8px;padding:8px">${animals
      .map((animal, i) => `<svg width="200" height="196" viewBox="${MASCOT_VIEW_BOX}">${mascotSvg(animal, ((i % 4) * 2) + 1, false, { hat: hats[i % 4], glasses: glasses[(i + 1) % 4], scarf: scarves[(i + 2) % 4] })}</svg>`)
      .join("")}${WARDROBE_ITEMS.map(item => { const art = itemSvg(item); return `<svg width="200" height="90" viewBox="${art.viewBox}">${art.markup}</svg>`; }).join("")}</div>`;
  });
  await shot(page, errors, "all-items");
  await context.close();
});
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
