import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pickView } from "./helpers/pickView";

test("PWA giải CFOP lần đầu khi offline, chưa từng mở trang giải", async ({ page, context }) => {
  test.setTimeout(120_000);
  const externalWasm: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname.endsWith(".wasm") && url.origin !== new URL(page.url()).origin) externalWasm.push(request.url());
  });

  // Context mới, chỉ mở trang chủ. Không mở trang giải hay chạy solver trước khi tắt mạng.
  await page.goto("/");
  // Chờ cài xong precache và activation; trang đầu tiên có thể chưa được
  // service worker kiểm soát (clients.claim không bắt buộc trong lifecycle PWA).
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration?.active?.state ?? "not activated";
  }), { timeout: 45_000, message: "Production service worker must activate and finish precaching" }).toBe("activated");
  if (!(await page.evaluate(() => navigator.serviceWorker.controller !== null))) {
    // Chỉ tải lại trang chủ một lần, vẫn chưa từng giải hoặc mở trang giải.
    await page.reload();
  }
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), {
    timeout: 10_000,
    message: "The home page must be controlled after the service worker activates and a navigation occurs",
  }).toBe(true);
  const cachedWasm = await page.evaluate(async () => {
    for (const cacheName of await caches.keys()) {
      if (!cacheName.startsWith("workbox-precache")) continue;
      const cache = await caches.open(cacheName);
      const request = (await cache.keys()).find(key => /\/assets\/solver_wasm_bg-[^/]+\.wasm$/.test(new URL(key.url).pathname));
      if (request && new URL(request.url).origin === location.origin && (await cache.match(request))?.ok) return true;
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


test("new PWA worker activates while an older tab stays open, without reloading its document", async ({ page, context }) => {
  // Check actual production output, then exercise the two-worker lifecycle in
  // a tiny isolated localhost origin rather than rebuilding/deploying twice.
  const production = await page.request.get("/sw.js");
  expect(production.ok()).toBe(true);
  const script = await production.text();
  expect(script).toMatch(/self\.skipWaiting\(\)/);
  expect(script).not.toContain("SKIP_WAITING");
  expect(script).not.toMatch(/clientsClaim\s*\(/);

  const require = createRequire(import.meta.url);
  const { generateSW } = createRequire(require.resolve("vite-plugin-pwa"))("workbox-build");
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-pwa-two-builds-"));
  const builds = ["old", "new"].map(version => path.join(dir, version));
  let current = 0;
  const server = createServer((req, res) => {
    const name = new URL(req.url ?? "/", "http://127.0.0.1").pathname.slice(1);
    const file = name.endsWith(".js") ? name : "index.html";
    const absolute = path.join(builds[current], path.basename(file));
    if (!existsSync(absolute)) { res.writeHead(404); res.end(); return; }
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Content-Type", file.endsWith(".js") ? "application/javascript" : "text/html");
    res.end(readFileSync(absolute));
  });
  let other: Awaited<ReturnType<typeof context.newPage>> | undefined;
  try {
    for (const [index, folder] of builds.entries()) {
      mkdirSync(folder);
      writeFileSync(path.join(folder, "index.html"), `<html><body><h1>${index === 0 ? "old-shell" : "new-shell"}</h1></body></html>`);
      await generateSW({ globDirectory: folder, globPatterns: ["index.html"], swDest: path.join(folder, "sw.js"), mode: "development",
        navigateFallback: "/index.html", skipWaiting: index === 1, clientsClaim: false });
    }
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Expected temporary local HTTP server");
    const origin = `http://127.0.0.1:${address.port}`;
    await page.goto(origin);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    other = await context.newPage();
    await other.goto(origin);
    await expect(other.getByRole("heading", { name: "old-shell" })).toBeVisible();
    await expect.poll(() => other!.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      (window as unknown as { oldWorker: ServiceWorker | null }).oldWorker = registration?.active ?? null;
    });

    // Deploy fixture #2 and deliberately keep both old clients open.
    current = 1;
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
    await expect.poll(() => page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const old = (window as unknown as { oldWorker: ServiceWorker | null }).oldWorker;
      return Boolean(registration?.active && registration.active !== old && registration.active.state === "activated");
    }), { timeout: 20_000 }).toBe(true);
    // The loaded page (and hypothetical active Timer state) is not reloaded.
    await expect(other.getByRole("heading", { name: "old-shell" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "old-shell" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "new-shell" })).toBeVisible();
    await expect(other.getByRole("heading", { name: "old-shell" })).toBeVisible();
    await context.setOffline(true);
    await page.goto(origin + "/coach");
    await expect(page.getByRole("heading", { name: "new-shell" })).toBeVisible();
  } finally {
    await context.setOffline(false);
    await other?.close();
    await page.close();
    server.closeAllConnections();
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()));
    rmSync(dir, { recursive: true, force: true });
  }
});
