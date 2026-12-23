import { chromium, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";

mkdirSync("shots", { recursive: true });
const browser = await chromium.launch();

for (const [name, options] of [
  ["phone", { ...devices["Pixel 7"], locale: "vi-VN" }],
  ["desk", { viewport: { width: 1440, height: 900 }, locale: "vi-VN" }],
]) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3000/play");
  const stage = page.locator(".interactive-cube-stage").first();
  await stage.locator("canvas").waitFor({ timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `shots/${name}-1-truoc.png` });
  const box = await stage.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  if (name === "phone") {
    // Vuốt bằng cảm ứng thật.
    const cdp = await context.newCDPSession(page);
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await touch("touchStart", cx, cy + 30);
    for (let i = 1; i <= 8; i += 1) await touch("touchMove", cx, cy + 30 - i * 9);
    await touch("touchEnd");
  } else {
    await page.mouse.move(cx, cy + 30);
    await page.mouse.down();
    await page.mouse.move(cx, cy - 50, { steps: 8 });
    await page.mouse.up();
  }
  await page.waitForTimeout(90);
  await page.screenshot({ path: `shots/${name}-2-dang-xoay.png` });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `shots/${name}-3-sau.png` });
  await context.close();
}
await browser.close();
