import { expect, test } from "@playwright/test";
import { pickView } from "./helpers/pickView";

test("PWA giải CFOP lần đầu khi offline, chưa từng mở trang giải", async ({ page, context }) => {
  test.setTimeout(120_000);
  const externalWasm: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname.endsWith(".wasm") && url.origin !== new URL(page.url()).origin) externalWasm.push(request.url());
  });

  // Context mới, chỉ mở trang chủ. Không tải hoặc chạy worker trước khi tắt mạng.
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const cachedWasm = await page.evaluate(async () => {
    for (const cacheName of await caches.keys()) {
      if (!cacheName.startsWith("workbox-precache")) continue;
      const cache = await caches.open(cacheName);
      const request = (await cache.keys()).find(key => /\/assets\/solver_wasm_bg-[^/]+\.wasm$/.test(new URL(key.url).pathname));
      if (request) return true;
    }
    return false;
  });
  expect(cachedWasm).toBe(true);

  await context.setOffline(true);
  try {
    await page.goto("/learn/solve");
    await page.getByRole("button", { name: /^CFOP/ }).click();
    await pickView(page, "Ký hiệu scramble");
    await page.locator("#home-scramble").fill("R U R' U'");
    await page.getByRole("button", { name: /Giải khối của tôi/ }).click();
    await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Không thể chạy bộ giải")).toHaveCount(0);
    expect(externalWasm).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});
