import { ME, chromiumOnly, expect, focusInfo, mock, mouseContext, note, setFont, store, test, tick, touchContext, type Page } from "./h";

const PINS = ["/learn/catalog", "/rooms", "/video"];
const SIZES = [[844, 390], [800, 541], [1024, 480], [1024, 600], [1366, 768], [1024, 240]] as const;
/** Đích đang focus: tâm trúng chính nó và viền focus (4px) nằm trong mọi khung cắt. */
const ring = (page: Page) => page.evaluate(() => {
  const node = document.activeElement as HTMLElement; const box = node.getBoundingClientRect();
  const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2); let clip = 0;
  let area = { l: 0, t: 0, r: innerWidth, b: innerHeight };
  for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) if (getComputedStyle(el).overflowY !== "visible") { const r = el.getBoundingClientRect(); area = { l: Math.max(area.l, r.left), t: Math.max(area.t, r.top), r: Math.min(area.r, r.right), b: Math.min(area.b, r.bottom) }; }
  clip = Math.max(area.t - box.top, box.bottom - area.b, 0);
  return { nav: Boolean(node.closest("[data-app-nav]")), name: (node.getAttribute("aria-label") || node.textContent || node.tagName).trim().slice(0, 30), ok: Boolean(hit && node.contains(hit)), clip: Math.round(clip), h: Math.round(box.height) };
});

for (const [side, touch] of [["left", false], ["left", true], ["right", true]] as const)
  for (const percent of [100, 150, 200])
    test(`F13-1 | Cột ${side === "left" ? "trái" : "phải"}, ${touch ? "cảm ứng kèm phím" : "chuột"}, chữ ${percent}%: Tab và Shift+Tab luôn tới đích thấy và bấm được (6 cỡ × 0/3 ghim)`, async ({ browser, browserName }) => {
      test.setTimeout(240_000);
      const bad: string[] = []; const table: Record<string, string> = {};
      for (const pins of [0, 3]) {
        const context = touch ? await touchContext(browser, [844, 390], browserName) : await mouseContext(browser, [844, 390]); const page = await context.newPage();
        await mock(page, ME, { "chat.unreadCount": 3, "notifications.unreadCount": 2 });
        await store(page, { ...(touch ? { "cfop-tablet-nav-position": side } : { "cfop-nav-style": "side" }), "cfop-nav-custom": JSON.stringify({ hidden: [], pinned: PINS.slice(0, pins), tabs: null }) });
        await page.goto("/"); await expect(page.locator("#main-content")).toBeVisible();
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height }); await setFont(page, percent); await page.waitForTimeout(250);
          const nav = page.locator("[data-app-nav]:visible").first(); const at = `${width}×${height} ${pins} ghim`;
          if (!(await nav.count())) { table[at] = "điện thoại: thanh dưới"; continue; }
          const kind = await nav.getAttribute("data-app-nav"); const box = (await nav.boundingBox())!; table[at] = `${kind} rộng ${Math.round(box.width)} cao ${Math.round(box.height)}`;
          await nav.locator("a, button").first().focus(); const names: string[] = [];
          for (const key of ["Tab", "Shift+Tab"]) for (let i = 0; i < 40; i += 1) {
            const now = await ring(page); if (!now.nav) break;
            names.push(now.name); if (!now.ok || now.clip > 1) bad.push(`${at} ${key} "${now.name}" trúng=${now.ok} cắt=${now.clip}`);
            await page.keyboard.press(key); await page.waitForTimeout(40);
          }
          table[at] += `, ${new Set(names).size} đích`;
        }
        await context.close();
      }
      note("thanh từng cỡ", table); expect(bad).toEqual([]);
    });

for (const [width, height, percent] of [[844, 390, 200], [1024, 240, 100], [1024, 600, 100]] as const)
  test(`F13-2 | ${width}×${height} chữ ${percent}%: menu con mở không bị cắt, đóng về đúng nút; tài khoản mở được`, async ({ browser }) => {
    const context = await mouseContext(browser, [width, height]); const page = await context.newPage();
    await mock(page, ME, { "chat.unreadCount": 3 }); await store(page, { "cfop-nav-style": "side" }); await page.goto("/"); await setFont(page, percent); await page.waitForTimeout(200);
    const nav = page.locator("[data-app-nav]").first(); const openers = nav.locator("button[aria-haspopup], button[aria-expanded]"); const count = await openers.count(); expect(count).toBeGreaterThan(0); const bad: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const opener = openers.nth(i); if (!(await opener.isVisible())) continue; const name = (await opener.getAttribute("aria-label")) || (await opener.innerText()); await opener.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(250);
      const items = page.locator("[role=menu] [role=menuitem], [role=menu] a, [role=dialog] a, [role=dialog] button"); const total = await items.count(); if (!total) { bad.push(`${name}: không mở`); continue; }
      for (const item of [items.first(), items.last()]) { await item.focus(); await page.waitForTimeout(60); const now = await ring(page); if (!now.ok) bad.push(`${name} → ${now.name} bị che/cắt`); }
      await page.keyboard.press("Escape"); await page.waitForTimeout(200); await expect(opener, name).toBeFocused();
    }
    expect(bad).toEqual([]); await context.close();
  });

test("F13-3 | Khi đang bấm giờ, cột dọc không hứng phím", async ({ browser }) => {
  const context = await mouseContext(browser, [1024, 480]); const page = await context.newPage(); await mock(page, null);
  await store(page, { "cfop-nav-style": "side", "cfop-timer-inspection": "off", "cfop-timer-hold-ms": "0", "cfop-timer-event": "333" }); await page.goto("/timer"); await setFont(page, 200); await expect(page.locator(".cfop-digits-text")).toBeVisible(); await page.waitForTimeout(500);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.keyboard.press("Space"); await page.waitForTimeout(300);
  for (let i = 0; i < 12; i += 1) { await page.keyboard.press("Tab"); expect((await ring(page)).nav).toBe(false); }
  await page.keyboard.press("Space"); await context.close();
});
