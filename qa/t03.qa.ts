import { chromiumOnly, digits, expect, note, openTimer, solvesOf, store, swipe, test, tick, touchContext, TIMER, type Page } from "./h";

const EVENTS = ["777", "minx", "sq1", "clock", "333"] as const;
const SIZES = [[320, 568], [568, 320], [767, 360], [768, 360], [800, 540], [800, 541]] as const;
const scrambleText = (page: Page) => page.evaluate(() => (document.querySelector("[data-timer-header] p") ?? document.querySelector("section[aria-label='Bấm giờ'] p.font-mono, section[aria-label='Bấm giờ'] p[aria-live]"))?.textContent?.trim() ?? "");

for (const eventId of EVENTS)
  test(`T03-1 | ${eventId} cỡ đề lớn: đồng hồ trọn trong màn, tối đa một vùng cuộn, đọc được tới ký hiệu cuối, đề không đổi`, async ({ browser, browserName }) => {
    test.setTimeout(240_000);
    for (const [width, height] of SIZES) {
      const context = await touchContext(browser, [width, height], browserName);
      const page = await context.newPage();
      const at = `${eventId} ${width}×${height}`;
      await store(page, { ...TIMER, "cfop-timer-event": eventId, "cfop-scramble-size": "lg", ...(eventId === "333" ? { "cfop-timer-practice": "standard" } : {}) });
      await page.goto(eventId === "333" ? `/timer?event=333&scramble=${encodeURIComponent("R U R' U' ".repeat(22).trim())}` : "/timer");
      await expect(page.locator(".cfop-digits-text")).toBeVisible({ timeout: 40_000 });
      await expect.poll(() => page.locator("[data-timer-header] p").first().textContent(), { timeout: 40_000 }).toMatch(/[0-9'RUFLDBu/]{1,}.* /);
      await page.waitForTimeout(400);
      const box = await digits(page);
      const nav = await page.locator("[data-bottom-tabbar], [data-app-nav=bottom]").first().boundingBox().catch(() => null);
      expect(box.top, `${at} số bị cắt trên`).toBeGreaterThanOrEqual(-1);
      expect(box.bottom, `${at} số chìm dưới thanh`).toBeLessThanOrEqual((nav?.y ?? height) + 1);
      const scrollers = await page.locator("[data-timer-header] p").first().evaluate(node => {
        const list: string[] = [];
        for (let el: HTMLElement | null = node as HTMLElement; el && el !== document.body; el = el.parentElement) {
          const style = getComputedStyle(el);
          if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1) list.push(`${el.tagName}.${String(el.className).slice(0, 40)} ${el.clientHeight}/${el.scrollHeight}`);
        }
        return list;
      });
      note(`vùng cuộn ${at}`, scrollers);
      expect(scrollers.length, `${at}: ${scrollers.join(" | ")}`).toBeLessThanOrEqual(1);
      const before = await scrambleText(page);
      const clipped = await page.locator("[data-timer-header]").evaluate(node => node.scrollHeight > node.clientHeight + 1);
      if (clipped) {
        const more = page.getByRole("button", { name: "Xem đủ đề" });
        await expect(more, `${at} thiếu dấu hiệu còn nội dung`).toBeVisible();
        await more.tap();
      } else {
        await page.getByRole("button", { name: "Tùy chọn", exact: true }).tap();
        await page.getByRole("button", { name: "Xem đề và hình khối" }).click();
      }
      const sheet = page.getByRole("dialog", { name: "Đề đang giải" });
      await expect(sheet).toBeVisible();
      const full = (await sheet.locator("p").first().textContent())!.trim();
      expect(full.replace(/\s+/g, " ")).toBe(before.replace(/\s+/g, " "));
      await expect(sheet.getByRole("button", { name: "Chép scramble" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(sheet).toHaveCount(0);
      expect(await scrambleText(page)).toBe(before);
      expect(await solvesOf(page)).toHaveLength(0);
      await context.close();
    }
  });

test("T03-2 | Đề bạn tự nhập ở màn thấp hiện đủ và giữ nguyên ký hiệu", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [568, 320], browserName);
  const page = await context.newPage();
  const own = "R2 U' F2 D B2 U2 R2 D' L2 F2 U' R' F' L D2 B' U R' F2 D' Rw2 Uw' M E' S2 x y' z2";
  await openTimer(page, { "cfop-scramble-size": "lg" }, { clock: false });
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).tap();
  await page.getByRole("textbox", { name: "Scramble của bạn" }).fill(own);
  await page.getByRole("button", { name: "Dùng", exact: true }).click();
  await expect.poll(() => scrambleText(page)).toBe(own);
  const box = await digits(page);
  expect(box.top).toBeGreaterThanOrEqual(-1);
  await context.close();
});

test("T03-3 | Ngón tay cuộn đề không bật đồng hồ, cuộn tới được ký hiệu cuối (chạm thật)", async ({ browser, browserName }) => {
  chromiumOnly(browserName, "vuốt bằng CDP Input.dispatchTouchEvent");
  const context = await touchContext(browser, [320, 568], browserName);
  const page = await context.newPage();
  await openTimer(page, { "cfop-timer-event": "minx", "cfop-scramble-size": "lg" }, { clock: false });
  const header = page.locator("[data-timer-header]");
  await expect(header.locator("p").first()).toContainText("R", { timeout: 40_000 });
  await page.waitForTimeout(400);
  const box = (await header.boundingBox())!;
  for (let i = 0; i < 8; i += 1) await swipe(page, [box.x + box.width / 2, box.y + box.height - 12], [box.x + box.width / 2, box.y + 8]);
  await page.waitForTimeout(400);
  const end = await header.evaluate(node => ({ left: node.scrollHeight - node.clientHeight - node.scrollTop, top: node.scrollTop }));
  note("cuộn tới cuối (px còn lại)", end);
  expect(end.top).toBeGreaterThan(0);
  expect(end.left).toBeLessThanOrEqual(2);
  await expect(page.locator("body")).not.toHaveAttribute("data-timer-focus", /.*/);
  expect(await solvesOf(page)).toHaveLength(0);
  await context.close();
});

test("T03-4 | Khối bị ẩn vì thiếu chỗ vẫn mở được 2D/3D qua Tùy chọn, không tự tải 3D", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [568, 320], browserName);
  const page = await context.newPage();
  const canvases = () => page.locator(".timer-preview-slot").locator("canvas:visible, twisty-player:visible").count();
  await openTimer(page, {}, { clock: false });
  await page.waitForTimeout(2500);
  expect(await canvases()).toBe(0);
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).tap();
  await page.getByRole("button", { name: "Xem đề và hình khối" }).click();
  const sheet = page.getByRole("dialog", { name: "Đề đang giải" });
  const model = sheet.locator("canvas, svg[viewBox]").or(sheet.getByText("đang xem 2D")).first();
  await expect(model).toBeAttached({ timeout: 30_000 });
  const ratio = await sheet.locator(".h-64").first().evaluate(node => { node.scrollIntoView(); const box = node.getBoundingClientRect(); return [box.width, box.height]; });
  note("khung khối (px)", ratio); expect(ratio[0]).toBeGreaterThan(100); expect(ratio[1]).toBeGreaterThan(100);
  await context.close();
});

test("T03-5 | MBLD: tạo bộ đề mới không làm mất lượt đang chờ nhập số khối", async ({ page }) => {
  await openTimer(page, { "cfop-timer-event": "333mbf" }, { clock: false }).catch(() => undefined);
  const make = page.getByRole("button", { name: /Tạo.*(scramble|bộ)/i }).first();
  if (await make.isVisible().catch(() => false)) await make.click();
  await expect(page.locator(".cfop-digits-text")).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space"); await page.waitForTimeout(1500); await page.keyboard.press("Space");
  const save = page.getByRole("button", { name: /Lưu/ }).last();
  await expect(save).toBeVisible();
  await page.getByRole("button", { name: "Tạo trường hợp mới" }).click();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("button", { name: /Lưu/ }).last()).toBeVisible();
  await page.getByRole("button", { name: /Lưu/ }).last().click();
  await expect.poll(async () => (await solvesOf(page)).length).toBe(1);
  const [solve] = await solvesOf(page);
  expect(solve.multiBlindScrambles).toHaveLength(2);
});

test("T03-6 | WebGL không có: đồng hồ vẫn dùng được, khối có bản 2D dự phòng", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) { return /webgl/.test(type) ? null : (original as any).call(this, type, ...rest); } as any;
    if ("OffscreenCanvas" in window) { const off = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (this: OffscreenCanvas, type: any, ...rest: any[]) { return /webgl/.test(type) ? null : (off as any).call(this, type, ...rest); } as any; }
  });
  await openTimer(page, {}, { clock: false });
  await page.waitForTimeout(4000);
  const slot = page.locator(".timer-preview-slot");
  note("nội dung khung khối", (await slot.innerText()).slice(0, 200));
  await expect(slot.getByText("Máy này chưa hiển thị được 3D nên đang xem 2D.")).toBeVisible();
  await page.keyboard.press("Space"); await page.waitForTimeout(700); await page.keyboard.press("Space");
  await expect.poll(async () => (await solvesOf(page)).length).toBe(1);
});

test("T03-7 | Khối tải rất chậm không làm trễ đồng hồ", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route(/assets\/.*(three|Puzzle3D|twisty|cubing).*\.js/i, async route => { await new Promise(resolve => setTimeout(resolve, 8000)); await route.continue().catch(() => undefined); });
  await store(page, TIMER);
  await page.goto("/timer", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".cfop-digits-text")).toBeVisible();
  await page.keyboard.press("Space"); await page.waitForTimeout(900); await page.keyboard.press("Space");
  await expect.poll(async () => (await solvesOf(page)).length).toBe(1);
  const [solve] = await solvesOf(page);
  note("thời gian đo (ms) khi 3D còn tải", solve.elapsedMs);
  expect(solve.elapsedMs).toBeGreaterThan(700);
  expect(solve.elapsedMs).toBeLessThan(2500);
});

test("T03-8 | Bộ tạo đề hỏng: báo đúng chỗ, có cách thử lại", async ({ page }) => {
  // Chặn cả gói cubing lẫn phần dự phòng để ép nhánh lỗi; nếu vẫn ra đề thì ghi nhận nhánh dự phòng.
  let blocked = true;
  await page.route(/\/assets\/.*\.js/, route => (blocked && /\/assets\/(search-|practiceScrambles|scramble-)/.test(route.request().url()) ? route.abort() : route.continue()));
  await openTimer(page, { "cfop-timer-event": "777" }, { clock: false }).catch(() => undefined);
  await page.waitForTimeout(5000);
  const text = await scrambleText(page);
  const alert = await page.getByRole("alert").allInnerTexts();
  note("khi gói tạo đề bị chặn", { text: text.slice(0, 60), alert, main: (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 600) });
  if (alert.length) {
    blocked = false;
    await page.getByRole("button", { name: /Thử lại|Tạo trường hợp mới/ }).first().click();
    await expect.poll(() => scrambleText(page), { timeout: 30_000 }).toMatch(/\w/);
  } else expect(text.length).toBeGreaterThan(20);
});
