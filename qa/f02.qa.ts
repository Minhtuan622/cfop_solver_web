import { ApiError, ME, chromiumOnly, expect, focusInfo, history, mock, note, pushPath, setFont, store, test, touchContext, type Page } from "./h";

const ACCOUNT = { "cfopAccount.identities": [], "cfopAccount.sessions.list": [{ id: "a", current: true, device: "Chrome", createdAt: "2026-12-01T00:00:00.000Z", lastSeenAt: "2026-12-29T00:00:00.000Z" }], "cfopAccount.googleConfigured": { configured: false }, "cfopAccount.facebookConfigured": { configured: false }, "cfopAccount.wca.loginStatus": { configured: false } };
const tabs = (page: Page) => page.getByRole("tablist").evaluate(list => { const all = Array.from(list.querySelectorAll("[role=tab]")); return { names: all.map(tab => tab.textContent), selected: all.filter(tab => tab.getAttribute("aria-selected") === "true").map(tab => tab.textContent), stops: all.filter(tab => (tab as HTMLElement).tabIndex === 0).length, orientation: list.getAttribute("aria-orientation"), broken: all.filter(tab => !document.getElementById(tab.getAttribute("aria-controls") ?? "")).length }; });
const panels = (page: Page) => page.locator("[role=tabpanel]:visible").count();

test.describe("F02 máy tính 1440×900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  for (const [group, name] of [["privacy", "Riêng tư"], ["account", "Đăng nhập & thiết bị"]] as const) {
    test(`F02-1 | Khách mở ?group=${group}: một tab đang chọn, một đích Tab, một panel có lời mời, tải lại vẫn vậy`, async ({ page }) => {
      await mock(page, null); await store(page, {});
      await page.goto(`/settings?group=${group}`);
      for (let i = 0; i < 2; i += 1) {
        await expect(page.getByRole("tabpanel")).toContainText(`Đăng nhập để chỉnh ${name}`);
        const state = await tabs(page);
        note("tab", state);
        expect(state).toMatchObject({ selected: [name], stops: 1, orientation: "vertical", broken: 0 });
        expect(await panels(page)).toBe(1);
        await expect(page.getByRole("tabpanel")).toHaveAccessibleName(name);
        await page.reload();
      }
      // Tab bằng phím tới được tab đang chọn, mũi tên đổi mục.
      await page.getByRole("tab", { name }).focus();
      await page.keyboard.press("ArrowDown");
      expect((await tabs(page)).selected).toHaveLength(1);
      await expect(page.locator(":focus")).toHaveAttribute("aria-selected", "true");
    });
  }

  test("F02-2 | Truy vấn lạ về nhóm mặc định, không vỡ", async ({ page }) => {
    await mock(page, null); await store(page, {});
    for (const query of ["?group=khong-co", "?group=", "?group=admin%27--", ""]) {
      await page.goto(`/settings${query}`);
      await expect(page.getByRole("tablist")).toBeVisible();
      expect((await tabs(page)).selected, query).toEqual(["Lời giải"]);
    }
  });

  test("F02-3 | Đổi nhóm khi trang đang mở, Back/Forward, không vòng lặp URL", async ({ page }) => {
    await mock(page, null); await store(page, {});
    await page.addInitScript(() => { const w = window as any; w.writes = 0; for (const name of ["pushState", "replaceState"] as const) { const original = history[name]; history[name] = function (this: History, ...args: any[]) { w.writes += 1; return original.apply(this, args as any); }; } });
    await page.goto("/settings?group=timer");
    await expect(page.getByRole("tab", { name: "Bấm giờ" })).toHaveAttribute("aria-selected", "true");
    for (const [group, name] of [["privacy", "Riêng tư"], ["study", "Học tập"], ["account", "Đăng nhập & thiết bị"]] as const) {
      await pushPath(page, `/settings?group=${group}`);
      await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
    }
    await page.goBack();
    await expect(page.getByRole("tab", { name: "Học tập" })).toHaveAttribute("aria-selected", "true");
    await page.goBack();
    await expect(page.getByRole("tab", { name: "Riêng tư" })).toHaveAttribute("aria-selected", "true");
    await page.goForward();
    await expect(page.getByRole("tab", { name: "Học tập" })).toHaveAttribute("aria-selected", "true");
    const before = await page.evaluate(() => (window as any).writes);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as any).writes)).toBe(before);
  });

  test("F02-4 | Đang xác định tài khoản (đăng nhập chậm 3 giây): báo đang kiểm tra, không lộ nội dung riêng tư, không nhấp nháy lời mời", async ({ page }) => {
    const api = await mock(page, ME, ACCOUNT); api.delay["cfopAccount.me"] = 3000; await store(page, {});
    await page.addInitScript(() => { const w = window as any; w.seen = []; new MutationObserver(() => { const text = document.querySelector("[role=tabpanel]:not([hidden])")?.textContent?.slice(0, 40); if (text && w.seen.at(-1) !== text) w.seen.push(text); }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true }); });
    await page.goto("/settings?group=privacy");
    await expect(page.getByText("Đang kiểm tra tài khoản…")).toBeVisible();
    expect(api.calls.map(call => call.name)).not.toContain("social.privacy");
    await expect(page.getByRole("tabpanel").getByRole("combobox").or(page.getByRole("tabpanel").getByRole("switch")).or(page.getByRole("tabpanel").getByRole("radio")).first()).toBeVisible({ timeout: 15_000 });
    const seen = await page.evaluate(() => (window as any).seen as string[]);
    note("nội dung panel theo thời gian", seen);
    expect(seen.some(text => text.includes("Đăng nhập để chỉnh"))).toBe(false);
  });

  test("F02-5 | Kiểm tra tài khoản lỗi: nói rõ, thử lại được, vẫn đúng nhóm", async ({ page }) => {
    const api = await mock(page, new ApiError("INTERNAL_SERVER_ERROR", 500), ACCOUNT); await store(page, {});
    await page.goto("/settings?group=privacy");
    await expect(page.getByText("Chưa kiểm tra được tài khoản")).toBeVisible();
    api.me = ME;
    await page.getByRole("tabpanel").getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByText("Chưa kiểm tra được tài khoản")).toHaveCount(0);
    expect((await tabs(page)).selected).toEqual(["Riêng tư"]);
    expect((await tabs(page)).names).toHaveLength(6);
  });

  test("F02-6 | Đăng nhập từ lời mời thì về đúng nhóm đã xin mở", async ({ page }) => {
    const api = await mock(page, null, { ...ACCOUNT, "cfopAccount.login": () => { api.me = ME; return ME; } }); await store(page, {});
    await page.goto("/settings?group=privacy");
    await page.getByRole("tabpanel").getByRole("button", { name: "Đăng nhập" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email").fill(ME.email);
    await dialog.getByLabel("Mật khẩu", { exact: true }).fill("QA-password-2026");
    await dialog.getByRole("button", { name: "Đăng nhập", exact: true }).last().click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/group=privacy/);
    expect((await tabs(page)).selected).toEqual(["Riêng tư"]);
    await expect(page.getByText("Đăng nhập để chỉnh")).toHaveCount(0);
  });

  test("F02-7 | Hết phiên khi trang đang mở: thay bằng lời mời, không còn nội dung riêng tư", async ({ page }) => {
    const api = await mock(page, ME, ACCOUNT); await store(page, {});
    await page.goto("/settings?group=account");
    await expect(page.getByRole("tabpanel").getByRole("link", { name: "Đổi mật khẩu" })).toBeVisible();
    api.me = null;
    await page.clock.install(); // không đợi thật 60 giây
    await page.reload();
    await expect(page.getByRole("tabpanel")).toContainText("Đăng nhập để chỉnh Đăng nhập & thiết bị");
    await expect(page.getByRole("link", { name: "Đổi mật khẩu" })).toHaveCount(0);
    expect((await tabs(page)).selected).toHaveLength(1);
  });

  test("F02-8 | Đổi 1023 ↔ 1024: giữ nhóm, luôn có đúng một chỗ mở", async ({ page }) => {
    await mock(page, null); await store(page, {});
    await page.goto("/settings?group=privacy");
    for (const width of [1023, 1024, 1023, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      if (width === 1023) {
        await expect(page.getByRole("button", { name: "Riêng tư", exact: true })).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator("button[aria-expanded=true][id^=settings-header]")).toHaveCount(1);
        await expect(page.getByText("Đăng nhập để chỉnh Riêng tư")).toBeVisible();
      } else expect((await tabs(page)).selected).toEqual(["Riêng tư"]);
      await expect(page).toHaveURL(/group=privacy/);
    }
  });
});

test("F02-9 | 390×844: khách mở nhóm bị giới hạn thấy lý do và lối về nhóm mặc định", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await mock(page, null); await store(page, {});
  await page.goto("/settings?group=account");
  await expect(page.getByText("Đăng nhập để chỉnh Đăng nhập & thiết bị")).toBeInViewport();
  await page.getByRole("button", { name: "Về cài đặt lời giải" }).tap();
  await expect(page.getByRole("button", { name: "Lời giải", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: "Đăng nhập & thiết bị" })).toHaveCount(0);
  await context.close();
});

const GROUPS = [["solver", "Lời giải"], ["timer", "Bấm giờ"], ["study", "Học tập"], ["appearance", "Giao diện"], ["privacy", "Riêng tư"], ["account", "Đăng nhập & thiết bị"]] as const;
for (const signedIn of [true, false])
  for (const [width, height] of [[390, 844], [320, 568], [844, 390]] as const)
    test(`F03-1 | ${signedIn ? "Sáu nhóm có tài khoản" : "Bốn nhóm của khách"} ${width}×${height}: Enter mở, Space thu, chạm mở, focus đứng yên, ARIA đúng`, async ({ browser, browserName }) => {
      const context = await touchContext(browser, [width, height], browserName); const page = await context.newPage();
      await mock(page, signedIn ? ME : null, ACCOUNT); await store(page, {});
      await page.goto("/settings");
      const list = signedIn ? GROUPS : GROUPS.slice(0, 4);
      await expect(page.locator("[id^=settings-header-]")).toHaveCount(list.length);
      for (const [id, name] of list) {
        const header = page.locator(`#settings-header-${id}`);
        await header.focus(); await page.keyboard.press("Enter");
        await expect(header).toBeFocused();
        await expect(header).toHaveAttribute("aria-expanded", "true");
        await expect(page).toHaveURL(new RegExp(`group=${id}`));
        const region = page.locator(`#${await header.getAttribute("aria-controls")}`);
        await expect(region).toBeVisible(); await expect(region).toHaveAccessibleName(name);
        await expect(header).toBeInViewport();
        const same = await region.locator("h2:visible").evaluateAll((nodes, text) => nodes.filter(node => node.textContent?.trim() === text && !node.classList.contains("sr-only") && getComputedStyle(node).position !== "absolute").length, name);
        expect(same, `${name}: tiêu đề trùng`).toBe(0);
        await page.keyboard.press("Tab");
        expect(await page.evaluate(sel => Boolean(document.querySelector(sel)?.contains(document.activeElement)), `#settings-panel-${id}`), `${name}: Tab sau nút phải vào nội dung nhóm`).toBe(true);
        await header.focus(); await page.keyboard.press("Space");
        await expect(header).toHaveAttribute("aria-expanded", "false"); await expect(header).toBeFocused();
        await expect(region).toBeHidden(); await expect(page).not.toHaveURL(/group=/);
        await header.tap(); await expect(header).toHaveAttribute("aria-expanded", "true");
        await header.tap(); await expect(header).toHaveAttribute("aria-expanded", "false");
      }
      await context.close();
    });

test("F03-2 | Đổi nhóm không mất lựa chọn đã lưu; tự lưu có thông báo; đặt lại nhóm và hoàn tác", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await mock(page, null); await store(page, {});
  await page.goto("/settings?group=timer");
  const panel = page.locator("#settings-panel-timer");
  const toggle = panel.getByRole("switch").first();
  const before = await toggle.getAttribute("aria-checked");
  await toggle.tap();
  await expect(toggle).not.toHaveAttribute("aria-checked", before!);
  await expect(page.getByRole("status").filter({ hasText: /Đã lưu|Đang lưu/ })).toHaveCount(1);
  await page.locator("#settings-header-study").tap(); await page.locator("#settings-header-timer").tap();
  await expect(toggle).not.toHaveAttribute("aria-checked", before!);
  await page.getByRole("button", { name: "Đặt lại nhóm Bấm giờ" }).tap();
  await expect(toggle).toHaveAttribute("aria-checked", before!);
  await expect(page.getByText("Đã đặt lại nhóm Bấm giờ")).toBeVisible();
  await page.getByRole("button", { name: "Hoàn tác" }).tap();
  await expect(toggle).not.toHaveAttribute("aria-checked", before!);
  await page.reload();
  await expect(page.locator("#settings-panel-timer").getByRole("switch").first()).not.toHaveAttribute("aria-checked", before!);
  await context.close();
});

test("F03-3 | Lưu lỗi (bộ nhớ đầy) thì báo, không giả vờ đã lưu", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await mock(page, null); await store(page, {});
  await page.goto("/settings?group=timer");
  await expect(page.locator("#settings-panel-timer").getByRole("switch").first()).toBeVisible();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await page.locator("#settings-panel-timer").getByRole("switch").first().tap();
  await page.waitForTimeout(800);
  const status = await page.getByRole("status").allInnerTexts();
  note("trạng thái", status);
  expect(status.join(" ")).toMatch(/[Kk]hông lưu|[Cc]hưa lưu|không thể lưu/i);
  await context.close();
});

test("F03-4 | Xoay máy khi nhóm đang mở: vẫn mở, focus còn nguyên", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await mock(page, null); await store(page, {});
  await page.goto("/settings");
  const header = page.locator("#settings-header-study");
  await header.focus(); await page.keyboard.press("Enter");
  for (const size of [{ width: 844, height: 390 }, { width: 390, height: 844 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(size); await page.waitForTimeout(200);
    await expect(header).toHaveAttribute("aria-expanded", "true"); await expect(header).toBeFocused();
  }
  await context.close();
});
