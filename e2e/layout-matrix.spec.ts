import { expect, test, type Locator, type Page } from "@playwright/test";
import { clippedText } from "./helpers/clippedText";
import { mockTrpc } from "./helpers/mockTrpc";
import { wsaFixture, wsaPerson } from "./helpers/wsaFixture";

/** Các lỗi bố cục tìm được khi quét mọi trang ở 68 cỡ màn (mục 5.2 của tài liệu UX/UI). */

const NAME = "Nguyenhoangphamtranminhanhbaochautonnucongtang";
const COMP = "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026";

/** Tâm điều khiển nhận được chạm sau khi cuộn tới nó như người dùng. */
async function usable(target: Locator) {
  await target.evaluate(node => node.scrollIntoView({ block: "nearest", behavior: "instant" }));
  return target.evaluate(node => {
    const box = node.getBoundingClientRect();
    const at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return at !== null && node.contains(at);
  });
}
const store = (page: Page, values: Record<string, string>) =>
  page.addInitScript(entries => { for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value); }, values);

test.describe("màn hẹp 320px", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("nút Chia sẻ link của bộ giải nằm trọn trong màn hình", async ({ page }) => {
    await page.goto("/learn/solve?k=bld&s=R%20U%20R'%20U'");
    const share = page.locator("[data-share-url]").first();
    await expect(share).toBeVisible();
    const box = (await share.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  });

  test("tên dài không có khoảng trắng ở Kỷ lục mới xuống dòng, không bị cắt", async ({ page }) => {
    await mockTrpc(page, name => name === "wca.recentRecords"
      ? [{ id: "1", tag: "NR", type: "single", eventId: "333", attemptResult: 512, personName: NAME, wcaId: "2016ABCD01", countryIso2: "VN", competitionId: "Comp1", competitionName: COMP, enteredAt: new Date().toISOString() }]
      : undefined);
    await page.goto("/wca?tab=rankings&view=recent");
    await expect(page.getByRole("link", { name: NAME })).toBeVisible();
    expect(await clippedText(page)).toEqual([]);
  });
});

test.describe("máy tính bảng xoay ngang, màn thấp", () => {
  test.use({ viewport: { width: 1024, height: 541 }, hasTouch: true, isMobile: true });

  test("cột bên cạnh ở Học cao hơn màn thì tự cuộn, nút Bắt đầu bấm được khi đang đọc giữa trang", async ({ page }) => {
    await store(page, { "cfop-learn-track-v1": "555" });
    await page.goto("/learn");
    const start = page.getByRole("main").getByRole("button", { name: "Bắt đầu", exact: true }).first();
    await expect(start).toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
    await expect.poll(() => page.locator(".sticky-column").evaluate(node => node.getBoundingClientRect().bottom)).toBeLessThanOrEqual(541);
    const before = await page.evaluate(() => scrollY);
    await page.locator(".sticky-column").evaluate(node => node.scrollTo({ top: node.scrollHeight, behavior: "instant" }));
    expect(await usable(start)).toBe(true);
    expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThanOrEqual(1);
  });
});

test("cột bên cạnh dừng phía trên thanh tab dưới khi máy cảm ứng rộng mà thấp", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1024, height: 540 }, hasTouch: true, isMobile: true, locale: "vi-VN", baseURL: "http://127.0.0.1:3000" });
  const page = await context.newPage();
  await page.goto("/report-bug");
  const bar = page.locator("[data-bottom-tabbar]");
  await expect(bar).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
  const top = (await bar.boundingBox())!.y;
  await expect.poll(() => page.locator(".sticky-column").evaluate(node => node.getBoundingClientRect().bottom)).toBeLessThanOrEqual(top);
  await context.close();
});

test("tên nhóm ở màn 280px không bị ép thành cột một chữ", async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 653 });
  await mockTrpc(page, name => {
    if (name === "cfopAccount.me") return { id: 731, email: "fixture@example.invalid", displayName: "Fixture", avatarUrl: "", wcaId: null, createdAt: "2026-01-01T00:00:00.000Z" };
    if (name === "groups.get") return { id: 5, name: "Câu lạc bộ Rubik thành phố Hồ Chí Minh", description: "", joinPolicy: "open", memberCount: 1234, myRole: "owner", canRead: true, invited: false };
    if (name === "groups.members") return [];
    return undefined;
  });
  await page.goto("/community/g/5?tab=members");
  const header = page.locator("[data-group-header]");
  await expect(header.getByRole("heading", { level: 1 })).toBeVisible();
  expect((await header.getByRole("heading", { level: 1 }).boundingBox())!.width).toBeGreaterThan(100);
});

test.describe("thanh điều hướng đặt dọc trên máy tính bảng", () => {
  test("ô xem trước khối không đè lên nút của trang Bấm giờ", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, locale: "vi-VN", baseURL: "http://127.0.0.1:3000" });
    const page = await context.newPage();
    await store(page, { "cfop-tablet-nav-position": "right" });
    await page.goto("/timer");
    await expect(page.locator(".timer-preview-slot canvas")).toBeVisible({ timeout: 30_000 });
    expect(await usable(page.getByRole("button", { name: "Tạo trường hợp mới" }))).toBe(true);
    await context.close();
  });

  test("ô tìm trong Thư viện công thức còn đủ rộng để gõ", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true, locale: "vi-VN", baseURL: "http://127.0.0.1:3000" });
    const page = await context.newPage();
    await store(page, { "cfop-nav-style": "side", "cfop-tablet-nav-position": "left" });
    await page.goto("/learn/catalog?set=cfop");
    const field = page.locator("#study-catalog-search");
    await expect(field).toBeVisible();
    expect((await field.boundingBox())!.width).toBeGreaterThanOrEqual(120);
    expect(await usable(field)).toBe(true);
    await context.close();
  });
});

test("máy không dựng được 3D vẫn thấy hình 2D của trường hợp đang ôn", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/.test(kind) ? null : (original as (...args: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof original;
  });
  await page.goto("/learn/review?lane=skewb");
  const note = page.getByText("Máy này chưa hiển thị được 3D nên đang xem 2D.");
  await expect(note).toBeVisible({ timeout: 30_000 });
  const frame = note.locator("xpath=ancestor::div[contains(@class,'overflow-hidden')][1]");
  expect((await frame.boundingBox())!.height).toBeGreaterThan(200);
});

test.describe("chữ gốc 200% trên điện thoại hẹp", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  for (const route of ["/about", "/learn/keyhole", "/wca/compare", "/coach", "/learn/review?lane=skewb"]) {
    test(`${route}: mọi nút và ô nhập nằm trọn bề ngang màn hình`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
      await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      await expect(page.locator("html")).toHaveAttribute("data-large-text", "");
      await expect.poll(() => page.evaluate(() => {
        const cut: string[] = [];
        for (const node of document.querySelectorAll<HTMLElement>("main button, main a[href], main input, main textarea")) {
          if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || node.closest('[aria-hidden="true"], .sr-only')) continue;
          const box = node.getBoundingClientRect();
          if (box.width < 3) continue;
          let scrolls = false;
          for (let at = node.parentElement; at; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowX) && at.scrollWidth > at.clientWidth + 1) scrolls = true;
          if (!scrolls && (box.left < -1 || box.right > innerWidth + 1)) cut.push(`${(node.getAttribute("aria-label") ?? node.textContent ?? "").trim().slice(0, 40)} [${Math.round(box.left)}–${Math.round(box.right)}]`);
        }
        return cut;
      })).toEqual([]);
    });
  }
});

test.describe("đồng hồ", () => {
  const visibleShare = (page: Page) => page.locator(".cfop-digits-text").first().evaluate(node => {
    const own = node.getBoundingClientRect();
    let top = Math.max(0, own.top), bottom = Math.min(innerHeight, own.bottom), left = Math.max(0, own.left), right = Math.min(innerWidth, own.right);
    for (let at = node.parentElement; at && at !== document.body; at = at.parentElement) {
      const style = getComputedStyle(at);
      const box = at.getBoundingClientRect();
      if (style.overflowY !== "visible") { top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom); left = Math.max(left, box.left); right = Math.min(right, box.right); }
      if (style.position === "fixed") break;
    }
    return { high: Math.max(0, bottom - top) / own.height, wide: Math.max(0, right - left) / own.width };
  });
  const run = async (page: Page, storage: Record<string, string>) => {
    await page.clock.install();
    await store(page, { "cfop-timer-event": "333", "cfop-timer-inspection": "off", "cfop-timer-hold-ms": "0", ...storage });
    await page.goto("/timer");
    await expect(page.locator(".cfop-digits-text").first()).toBeVisible();
    await page.keyboard.press("Space");
    await page.clock.fastForward(36_000_000);
    await page.clock.runFor(100);
    await expect(page.locator(".cfop-digits-text").first()).toContainText("600:00");
  };

  for (const relay of [false, true]) {
    test(`dừng xong ở 568×320 thì số đo hiện trọn, không bị hàng phụ che: ${relay ? "relay" : "3x3"}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true, locale: "vi-VN", baseURL: "http://127.0.0.1:3000" });
      const page = await context.newPage();
      await run(page, relay ? { "cfop-timer-relay": "relay-2-4" } : {});
      await page.keyboard.press("Space");
      await page.clock.runFor(1500);
      await expect.poll(async () => (await visibleShare(page)).high).toBeGreaterThan(0.85);
      await context.close();
    });
  }

  test("số rất dài ở kiểu Editorial nằm trọn bề ngang", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await run(page, { "cfop-ui-style": JSON.stringify({ style: "editorial", updatedAt: 1 }) });
    await page.evaluate(() => document.fonts.ready);
    await page.clock.runFor(200);
    await expect.poll(async () => (await visibleShare(page)).wide).toBeGreaterThan(0.999);
  });
});

test("so sánh hai người ở 320px: tên không bị xếp dọc từng chữ", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const h2h = { rounds: 112, aWins: 80, bWins: 30, ties: 2, competitions: 41, byEvent: [], recent: [] };
  await wsaFixture(page, { signedIn: false, language: "en", reply: (name, input) => name === "wca.compare" ? { a: wsaPerson(input.a), b: wsaPerson(input.b), headToHead: h2h, events: [] } : undefined });
  await page.goto("/wca/compare?a=2016ABCD01&b=2018EFGH02");
  const score = page.getByRole("img", { name: / \d+ - \d+ - \d+ / });
  await expect(score).toBeVisible();
  const names = score.locator("xpath=preceding-sibling::div[1]").locator("span.min-w-0");
  await expect(names).toHaveCount(2);
  for (const box of [await names.nth(0).boundingBox(), await names.nth(1).boundingBox()]) expect(box!.width).toBeGreaterThan(60);
});

test("ô trang chủ kiểu Blueprint ở 380px: tên không tràn khỏi ô", async ({ page }) => {
  await page.setViewportSize({ width: 380, height: 720 });
  await store(page, { "cfop-ui-style": JSON.stringify({ style: "blueprint", updatedAt: 1 }), "cfop-solve-history-v1": JSON.stringify([{ id: "a", elapsedMs: 12000, createdAt: 1_790_000_000_000, eventId: "333", penalty: "none", scramble: "R U" }]) });
  await page.goto("/");
  const tiles = page.locator(".cfop-cube-tiles a");
  await expect(tiles.first()).toBeVisible();
  await expect.poll(() => tiles.evaluateAll(nodes => nodes.filter(node => node.scrollHeight > node.clientHeight + 1).map(node => node.textContent))).toEqual([]);
});
