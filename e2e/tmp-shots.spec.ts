import { test, type Page } from "@playwright/test";

const out = `shots/${process.env.SHOTS ?? "sau"}`;

async function open(page: Page, storage: Record<string, string> = {}, solves = 0) {
  await page.clock.install();
  await page.addInitScript(({ values, solves }) => {
    localStorage.setItem("cfop-timer-event", "333");
    localStorage.setItem("cfop-timer-inspection", "off");
    localStorage.setItem("cfop-timer-hold-ms", "0");
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
    const base = { inputKind: "scramble", input: "R U R' U'", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
    if (solves) localStorage.setItem("cfop-solve-history-v1", JSON.stringify(
      Array.from({ length: solves }, (_, i) => ({ ...base, id: `s${i}`, createdAt: Date.now() - i * 60_000, elapsedMs: 12_000 + ((i * 737) % 9000) + (i % 7 === 3 ? 60_000 : 0) })),
    ));
  }, { values: storage, solves });
  await page.goto("/timer");
  await page.locator(".cfop-digits-text").waitFor();
  await page.clock.runFor(2000);
}

async function running(page: Page) {
  await page.keyboard.press("Space");
  await page.clock.fastForward(62_000);
  await page.clock.runFor(100);
}

test("dien thoai qua mot phut", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await running(page);
  await page.screenshot({ path: `${out}/dien-thoai-qua-mot-phut.png` });
});

test("may tinh qua mot phut", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await running(page);
  await page.screenshot({ path: `${out}/may-tinh-qua-mot-phut.png` });
});

test("dien thoai nam ngang 7x7", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true, locale: "vi-VN" });
  const page = await context.newPage();
  await open(page, { "cfop-timer-event": "777", "cfop-scramble-size": "lg" });
  await page.clock.runFor(5000);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/dien-thoai-ngang-7x7.png` });
  await context.close();
});

test("may tinh luot gan day", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await open(page, {}, 48);
  await page.screenshot({ path: `${out}/may-tinh-luot-gan-day.png` });
});

test("dien thoai dang cho", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, {}, 12);
  await page.screenshot({ path: `${out}/dien-thoai-dang-cho.png` });
});
