const { chromium } = require("playwright");
const BASE = "https://cfopsolver.up.railway.app";
const SCRAMBLE = "R2 U F' L D2 B R U2 F2 D' L2 B2";
const OUT = process.env.OUT;
(async () => {
  require("fs").mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const color of ["D", "U", "F", "R"]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.addInitScript(c => {
      localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor: c, opening: "cross", lastLayer: "auto" }));
    }, color);
    await page.goto(`${BASE}/?k=cfop&s=${encodeURIComponent(SCRAMBLE)}`);
    const stage = page.locator("[data-follow-stage]");
    await stage.waitFor({ timeout: 90000 });
    await page.waitForTimeout(6000);
    await stage.screenshot({ path: `${OUT}/${color}-start.png` });
    await page.locator('button:has-text("Cross")').filter({ hasText: "nước" }).first().click();
    await page.waitForTimeout(3500);
    await stage.screenshot({ path: `${OUT}/${color}-cross.png` });
    console.log(color, await page.locator("[data-follow-guide]").innerText().then(t => t.slice(0, 300)));
    await page.close();
  }
  await browser.close();
})();
