import { test } from "@playwright/test";

const tag = process.env.SHOTS ?? "sau";

for (const [width, height] of [[500, 900], [390, 844], [320, 568]] as const) {
  test(`do cuon ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      localStorage.setItem("cfop-timer-event", "333");
      const base = { inputKind: "scramble", input: "R U R' U'", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
      localStorage.setItem("cfop-solve-history-v1", JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ ...base, id: `s${i}`, createdAt: Date.now() - i * 60_000, elapsedMs: 11_000 + i * 317 }))));
    });
    await page.goto("/timer");
    await page.locator(".cfop-digits-text").waitFor();
    await page.waitForTimeout(6000);
    const found = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("main *"))
        .filter(node => /auto|scroll/.test(getComputedStyle(node).overflowY) && node.clientHeight > 0 && node.scrollHeight > node.clientHeight)
        .map(node => `${node.tagName} h=${node.clientHeight} content=${node.scrollHeight} ${node.className.toString().slice(0, 90)}`),
    );
    console.log(`SCROLL ${tag} ${width}x${height} ${JSON.stringify(found)}`);
    await page.screenshot({ path: `shots/${tag}-${width}.png` });
  });
}
