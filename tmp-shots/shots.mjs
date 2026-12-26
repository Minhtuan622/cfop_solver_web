import { chromium, devices } from "@playwright/test";

const browser = await chromium.launch();
const BASE = "http://127.0.0.1:4173";
const done = ["s0-parts","s0-notation","s0-rotations","s0-terms","s0-quiz","s1-daisy","s1-cross","s1-corners","s1-middle","s1-topcross","s1-toporient","s1-topcorners","s1-topedges","s2-inspect","s2-f2l","s2-oll","s2-pll","s2-speed","s3-cross","s3-f2l","s3-oll","s3-pll","s3-advanced"];

async function run(name, lesson, options, extra) {
  const context = await browser.newContext({ serviceWorkers: "block", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", ...options });
  await context.addInitScript(([progress, open]) => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-learn-progress-v1", progress);
    if (open) sessionStorage.setItem("cfop-learn-open", open);
  }, [JSON.stringify({ done, quizBest: 10 }), lesson]);
  const page = await context.newPage();
  page.on("pageerror", error => console.log(`${name}: ${error.message}`));
  try {
    await page.goto(`${BASE}/learn`);
    await page.getByRole("heading", { level: 2 }).first().waitFor({ timeout: 90000 });
    await page.waitForTimeout(lesson ? 6000 : 2500);
    if (extra) await extra(page);
    await page.screenshot({ path: `shots/${name}.png` });
  } catch (error) {
    console.log(`${name}: ${error.message.split("\n")[0]}`);
  }
  await context.close();
}

const desktop = { viewport: { width: 1366, height: 768 } };
const phone = { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } };
for (const [label, options] of [["may-tinh", desktop], ["dien-thoai", phone]]) {
  await run(`${label}-lo-trinh`, "", options);
  await run(`${label}-slot-sau`, "s5-backslots", options);
  await run(`${label}-wv`, "s6-wv", options);
}
await browser.close();
