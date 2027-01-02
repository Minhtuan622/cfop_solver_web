const { chromium } = require("playwright");
const OUT = process.env.OUT;
(async () => {
  require("fs").mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "vi-VN" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => {
    const solve = { createdAt: Date.now(), inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{ ...solve, id: "target", elapsedMs: 12340, input: "R2 U F' L D2 B R U2 F2 D' L2 B2" }]));
  });
  await page.goto("https://cfopsolver.up.railway.app/history");
  await page.getByRole("region", { name: /Danh sách lượt giải/ }).getByRole("button", { name: /^12\.34/ }).click({ timeout: 90000 });
  await page.getByRole("button", { name: "Chỉnh sửa lượt giải" }).first().click();
  await page.getByRole("dialog", { name: "Chỉnh sửa lượt giải" }).waitFor();
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${OUT}/web-that.png` });
  console.log("pageerrors", JSON.stringify(errors));
  await browser.close();
})();
