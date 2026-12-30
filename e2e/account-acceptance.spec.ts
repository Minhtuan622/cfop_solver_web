import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { Fail, mockTrpc, serverDown, type Reply } from "./helpers/mockTrpc";

/** Tiêu chí A01–A09 chưa có trong account-and-help. Tài khoản, quản trị, dịch vụ đăng nhập đều là giả. */

const base = {
  id: 802, email: "account@example.test", displayName: "Tài khoản thử", bio: "", avatarUrl: "", goalMs: null, wcaId: null, isAdmin: false,
  createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
};

type Session = { account: Record<string, unknown> | null };
async function setup(target: BrowserContext | Page, account: Record<string, unknown> | null, reply: Reply = () => undefined) {
  const session: Session = { account };
  const calls = await mockTrpc(target, (name, input) => {
    const own = reply(name, input);
    if (own !== undefined) return own;
    if (name === "cfopAccount.me") return session.account;
    if (name === "cfopAccount.wca.oauthStatus" || name === "cfopAccount.wca.loginStatus") return { configured: true };
    if (name === "cfopAccount.googleConfigured" || name === "cfopAccount.facebookConfigured") return true;
    if (name === "cfopAccount.cloudState.get") return { payload: null, revision: null, updatedAt: null };
    if (name === "cfopAccount.sessions.list") return { sessions: [{ id: "a", current: true, deviceType: "phone", clientKind: "web", browser: "Safari", os: "iOS", lastSeenAt: "2026-12-28T00:00:00.000Z", ipMasked: "" }] };
    if (name === "social.privacy") return { province: "", isPrivate: false, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true };
    if (name === "feedback.bugReportStatus") return { email: true };
    return undefined;
  });
  await target.addInitScript(() => { if (!localStorage.getItem("cfop-language")) localStorage.setItem("cfop-language", "vi"); });
  return { session, calls };
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true } as const;

test.describe("A01 thẻ liên kết WCA", () => {
  const LONG = "Nguyễn Hoàng Phạm Trần Minh Anh Bảo Châu Tôn Nữ Công Tằng";
  for (const [label, size, font, language, account] of [
    ["dịch vụ tắt, tên dài, 1440", { width: 1440, height: 900 }, "100%", "vi", { ...base, displayName: LONG }],
    ["tiếng Anh, chữ 200%, 1440", { width: 1440, height: 900 }, "200%", "en", base],
    ["320 px", { width: 320, height: 568 }, "100%", "vi", { ...base, displayName: LONG }],
    ["2560 px", { width: 2560, height: 1440 }, "100%", "vi", base],
    ["đã liên kết", { width: 1440, height: 900 }, "100%", "vi", { ...base, wcaId: "2016ABCD01" }],
  ] as const) {
    test(label, async ({ page }) => {
      await page.setViewportSize(size);
      await page.addInitScript(value => localStorage.setItem("cfop-language", value), language);
      await setup(page, account, name => (label.startsWith("dịch vụ tắt") && name === "cfopAccount.wca.oauthStatus" ? { configured: false } : undefined));
      await page.addInitScript(value => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = value; }), font);
      await page.goto("/profile");
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      if (account.wcaId) await expect(page.getByText("2016ABCD01").first()).toBeVisible();
      else {
        const title = page.getByRole("heading", { name: language === "vi" ? "Liên kết WCA ID" : "Link your WCA ID" });
        await expect(title).toBeVisible();
        const card = title.locator("xpath=ancestor::div[contains(@class,'@container')][1]");
        const fit = await card.evaluate(node => {
          const text = [...node.querySelectorAll("p")].filter(item => item.getClientRects().length).at(-1)!;
          const range = document.createRange();
          range.selectNodeContents(text);
          const lines = new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
          return { inside: node.scrollWidth <= node.clientWidth + 1, wordsPerLine: text.textContent!.trim().split(/\s+/).length / lines };
        });
        expect(fit.inside).toBe(true);
        expect(fit.wordsPerLine).toBeGreaterThan(1.9);
      }
      if (label.startsWith("dịch vụ tắt")) {
        await expect(page.getByText("Tạm thời chưa liên kết WCA được.").first()).toBeVisible();
        await expect(page.getByRole("button", { name: "Liên kết bằng WCA" })).toBeDisabled();
      }
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("A02 đăng nhập", () => {
  test.use(phone);

  for (const [state, button] of [["loginError", "Thử đăng nhập lại"], ["loginEmail", "Đăng nhập cách khác"], ["loginNoId", "Đăng nhập cách khác"], ["loginUnverified", "Đăng nhập cách khác"], ["loginLocked", "Mở trang Liên hệ"]] as const) {
    test(`khách quay về với ${state}: một lời báo, một cách đi tiếp, còn cuộn tới phần dưới`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await setup(page, null);
      await page.goto(`/profile?wca=${state}`);
      await expect(page.getByRole("main").getByRole("alert")).toHaveCount(1);
      const next = page.getByRole("main").getByRole(state === "loginLocked" ? "link" : "button", { name: button });
      await expect(next).toBeInViewport();
      const last = page.getByRole("main").getByRole("listitem").last();
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
      if (state === "loginLocked") return;
      await next.click();
      await expect(page.getByRole("dialog", { name: "Đăng nhập Cubivance" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(next).toBeFocused();
    });
  }

  test("đã đăng nhập: liên kết WCA lỗi và thành công báo khác nhau", async ({ page }) => {
    await setup(page, base);
    await page.goto("/profile?wca=error");
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(1);
    await page.goto("/profile?wca=linked");
    await expect(page.getByText("Đã xác minh và liên kết tài khoản WCA.")).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("sai mật khẩu giữ email và lỗi nối với ô; hiện chữ giữ con trỏ; đăng nhập xong mở đúng việc đang chờ", async ({ page }) => {
    let wrong: "bad" | "down" | "ok" = "bad";
    const { session } = await setup(page, null, name => {
      if (name !== "cfopAccount.login") return undefined;
      if (wrong === "bad") return new Fail("UNAUTHORIZED", 401, "Email hoặc mật khẩu không đúng.");
      if (wrong === "down") return serverDown;
      session.account = base;
      return base;
    });
    await page.goto("/profile?action=password");
    await page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const email = dialog.getByRole("textbox", { name: "Email" });
    const password = dialog.getByLabel("Mật khẩu", { exact: true });
    await expect(email).toHaveAttribute("autocomplete", "email");
    await expect(password).toHaveAttribute("autocomplete", "current-password");
    await email.fill("ai@example.test");
    await password.fill("matkhau-gia-01");
    await password.evaluate(node => (node as HTMLInputElement).setSelectionRange(3, 3));
    await dialog.getByRole("button", { name: "Hiện chữ đang gõ" }).click();
    await expect(password).toHaveAttribute("type", "text");
    expect(await password.evaluate(node => (node as HTMLInputElement).selectionStart)).toBe(3);
    const submit = dialog.getByRole("button", { name: "Đăng nhập", exact: true });
    for (const next of ["bad", "down"] as const) {
      wrong = next;
      await submit.click();
      await expect(dialog.getByRole("alert")).toBeVisible();
      await expect(email).toHaveValue("ai@example.test");
      const described = await password.getAttribute("aria-describedby");
      await expect(page.locator(`#${described}`)).toBeVisible();
    }
    wrong = "ok";
    await submit.click();
    await expect(page.getByRole("dialog", { name: "Đổi mật khẩu" })).toBeVisible();
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("quên mật khẩu: gửi xong phải chờ mới gửi lại; đặt lại bằng liên kết hết hạn báo lỗi và không lộ mã", async ({ page }) => {
    await page.clock.install();
    await setup(page, null, name => {
      if (name === "cfopAccount.requestPasswordReset") return { emailConfigured: true };
      if (name === "cfopAccount.resetPassword") return new Fail("BAD_REQUEST", 400, "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
      return undefined;
    });
    await page.goto("/profile");
    await page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Quên mật khẩu?" }).click();
    await dialog.getByRole("textbox", { name: "Email" }).fill("ai@example.test");
    await dialog.getByRole("button", { name: "Gửi liên kết" }).click();
    await expect(dialog.getByRole("button", { name: /Gửi lại sau \d+ giây/ })).toBeDisabled();
    await page.clock.runFor(61_000);
    await expect(dialog.getByRole("button", { name: "Gửi liên kết" })).toBeEnabled();
    await expect(dialog.getByRole("textbox", { name: "Email" })).toHaveValue("ai@example.test");

    const token = "ma-gia-khong-that-1234567890";
    const outside: string[] = [];
    page.on("request", request => {
      const url = request.url();
      if (url.includes(token) && !url.includes("/profile?reset=")) outside.push(url);
    });
    await page.goto(`/profile?reset=${token}`);
    expect(await page.title()).not.toContain(token);
    await page.getByLabel("Mật khẩu mới").fill("mat-khau-moi-01");
    await page.getByRole("button", { name: "Đặt lại mật khẩu" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText(token);
    expect(outside).toEqual([]);
  });

  test("máy chủ lỗi khi hỏi tài khoản thì mời thử lại, không mời đăng nhập nhầm", async ({ page }) => {
    let down = true;
    await setup(page, base, name => (name === "cfopAccount.me" && down ? serverDown : undefined));
    await page.goto("/profile");
    await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true })).toHaveCount(0);
    down = false;
    await page.getByRole("main").getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByText("Tài khoản thử").first()).toBeVisible();
  });

  test("cắt ảnh đại diện bằng nút, bàn phím và thanh phóng; lưu lỗi vẫn ở lại hộp", async ({ page }) => {
    const { calls } = await setup(page, base, name => (name === "cfopAccount.avatar.save" ? serverDown : undefined));
    await page.goto("/profile");
    await page.getByRole("main").getByRole("button", { name: "Tùy chọn", exact: true }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: /Chỉnh sửa hồ sơ/ }).click();
    const edit = page.getByRole("dialog", { name: "Chỉnh sửa hồ sơ" });
    await edit.locator("input[type=file]").setInputFiles({ name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
    await expect(edit.getByRole("alert")).toBeVisible();
    const wide = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 800; canvas.height = 400;
      const paint = canvas.getContext("2d")!;
      paint.fillStyle = "red"; paint.fillRect(0, 0, 400, 400); paint.fillStyle = "blue"; paint.fillRect(400, 0, 400, 400);
      return canvas.toDataURL("image/png").split(",")[1]!;
    });
    await edit.locator("input[type=file]").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(wide, "base64") });
    const crop = page.getByRole("dialog", { name: "Cắt ảnh đại diện" });
    await expect(crop).toBeVisible();
    const canvas = crop.locator("canvas");
    const centre = () => canvas.evaluate(node => [...(node as HTMLCanvasElement).getContext("2d")!.getImageData(128, 128, 1, 1).data].slice(0, 3).join());
    for (let at = 0; at < 6; at += 1) await crop.getByRole("button", { name: "Sang phải" }).click();
    await expect.poll(centre).toBe("0,0,255");
    await canvas.focus();
    for (let at = 0; at < 14; at += 1) await page.keyboard.press("ArrowLeft");
    await expect.poll(centre).toBe("255,0,0");
    await crop.getByRole("slider", { name: "Phóng to" }).fill("2");
    await crop.getByRole("button", { name: "Dùng ảnh này" }).click();
    await expect(crop.getByRole("alert")).toBeVisible({ timeout: 20_000 });
    expect(calls.some(call => call.name === "cfopAccount.avatar.save")).toBe(true);
    await page.keyboard.press("Escape");
    await expect(edit).toBeVisible();
  });

  test("xóa tài khoản: có đường tới sao lưu, hủy bằng bàn phím, không gửi gì khi chỉ đóng", async ({ page }) => {
    const { calls } = await setup(page, base);
    await page.goto("/profile");
    await page.getByRole("main").getByRole("button", { name: "Tùy chọn" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: /Xóa tài khoản/ }).click();
    const dialog = page.getByRole("dialog", { name: /Xóa/ });
    await expect(dialog.getByRole("link", { name: "Tải bản sao lưu lượt giải trước" })).toHaveAttribute("href", "/history?backup");
    await dialog.getByRole("button", { name: "Hủy" }).press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(calls.some(call => call.name === "cfopAccount.deleteAccount")).toBe(false);
  });
});

const STYLES = ["paper", "clean", "neon", "candy", "stackmat", "brutal", "sketch", "pixel", "blueprint", "editorial", "clay", "glass", "ios", "android", "win11", "macos", "winxp", "win95", "ubuntu", "kde"] as const;

test.describe("A03 cài đặt", () => {
  for (const style of STYLES) {
    for (const theme of ["light", "dark"] as const) {
      test(`${style} ${theme}: mẫu chữ đọc trọn, nhóm Giao diện không tràn, chữ đủ tương phản`, async ({ page }) => {
        await setup(page, null);
        await page.addInitScript(([id, mode]) => {
          localStorage.setItem("cfop-ui-style", JSON.stringify({ style: id, updatedAt: 1 }));
          localStorage.setItem("cfop-theme", mode!);
        }, [style, theme]);
        for (const size of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
          await page.setViewportSize(size);
          await page.goto("/settings?group=appearance");
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
          await page.evaluate(() => document.fonts.ready);
          if (size.width === 320) await page.getByRole("button", { name: /^Màu giao diện/ }).click();
          const sample = page.getByRole("group", { name: "Xem thử chữ và số" });
          await sample.scrollIntoViewIfNeeded();
          await expect(sample.getByText("12:34.56")).toBeVisible();
          await expect(sample.getByText("Xoay mặt trên nửa vòng, giữ Cross ở đáy.")).toBeVisible();
          const cut = await sample.evaluate(node => [node, ...node.querySelectorAll("p")].some(item => item.scrollWidth > item.clientWidth + 1));
          expect(cut).toBe(false);
          expect(await overflow(page)).toBeLessThanOrEqual(0);
          const { violations } = await new AxeBuilder({ page }).include('[role="group"][aria-label="Xem thử chữ và số"]').withRules(["color-contrast"]).analyze();
          expect(violations.flatMap(item => item.nodes.map(node => `${node.html.slice(0, 60)} ${node.any[0]?.message}`))).toEqual([]);
          if (process.env.QA_SHOTS) await page.screenshot({ path: `qa-out/shots/a03-${style}-${theme}-${size.width}.png` });
        }
      });
    }
  }

  test("đặt lại riêng Bấm giờ có hoàn tác, không đụng nhóm khác hay lịch sử; tải lại giữ đúng nhóm", async ({ page }) => {
    await setup(page, null);
    await page.addInitScript(() => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("cfop-metronome", "on");
      localStorage.setItem("cfop-inspection-color", "yellow");
      localStorage.setItem("cfop-du-lieu-khac", "giữ");
    });
    await page.goto("/settings?group=timer");
    const read = () => page.evaluate(() => ["cfop-metronome", "cfop-inspection-color", "cfop-du-lieu-khac"].map(key => localStorage.getItem(key)));
    await page.getByRole("button", { name: "Đặt lại nhóm Bấm giờ" }).click();
    await expect.poll(async () => (await read())[0]).toBe("off");
    await expect(page.getByText("Đã lưu", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Hoàn tác" }).click();
    await expect.poll(async () => (await read())[0]).toBe("on");
    expect((await read())[2]).toBe("giữ");
    await page.reload();
    await expect(page.getByRole("tab", { name: /Bấm giờ/ })).toHaveAttribute("aria-selected", "true");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("button", { name: "Bấm giờ", exact: true }).first()).toHaveAttribute("aria-expanded", "true");
  });

  test("bộ nhớ đầy: báo chưa lưu được, không báo đã lưu", async ({ page }) => {
    await setup(page, null);
    await page.goto("/settings?group=timer");
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
    await page.getByRole("button", { name: "Đặt lại nhóm Bấm giờ" }).click();
    await page.getByRole("switch").first().press("Space");
    await expect(page.getByText(/Chưa lưu được/)).toHaveCount(1);
    await expect(page.getByText("Đã lưu", { exact: true })).toHaveCount(0);
  });

  test("đổi ngôn ngữ giữ nguyên nhóm đang mở", async ({ page }) => {
    await setup(page, null);
    await page.goto("/settings?group=appearance");
    await page.getByRole("main").getByRole("button", { name: "Đổi ngôn ngữ" }).click();
    await page.getByRole("menuitemradio", { name: "Tiếng Anh" }).click();
    await expect(page.getByRole("tab", { name: /Appearance/ })).toHaveAttribute("aria-selected", "true");
    await page.reload();
    await expect(page.getByRole("tab", { name: /Appearance/ })).toHaveAttribute("aria-selected", "true");
  });
});

test.describe("A04 quản trị", () => {
  test.use(phone);
  const admin = { ...base, isAdmin: true };
  const author = { id: 9, displayName: "Người bị báo cáo", avatarUrl: "", lockedAt: null };
  const report = (id: number, extra: Record<string, unknown> = {}, target: Record<string, unknown> = {}) => ({
    id, status: "open", resolution: "", targetType: "post", targetId: id, reason: "spam", details: "", createdAt: "2026-12-20T00:00:00.000Z", autoHidden: false,
    reporter: { id: 4, displayName: "Người gửi", avatarUrl: "" },
    target: { gone: false, author, text: `Nội dung ${id}`, imageUrl: null, hiddenAt: null, recalledAt: null, chatGroup: null, ...target }, ...extra,
  });
  const backoffice = async (page: Page, initial: ReturnType<typeof report>[]) => {
    const state = { reports: initial, fail: null as Fail | null, me: admin as Record<string, unknown> };
    const { calls, session } = await setup(page, admin, (name, input) => {
      if (name === "admin.reports") return state.fail ?? (input.status === "open" ? state.reports : []);
      if (name === "admin.openCount") return state.fail ?? { count: state.reports.length };
      if (name === "admin.resolve") { state.reports = state.reports.filter(item => item.id !== input.reportId); return { ok: true }; }
      if (name === "admin.lockedAccounts") return [];
      if (name === "admin.backupStatus") return { mailReady: false, recipients: [], hasKey: false, keyCreatedAt: null, lastSuccessAt: null, lastSizeBytes: null, lastError: null };
      return undefined;
    });
    return { state, calls, session };
  };

  test("số đọc cùng nghĩa; bài dài, ảnh lỗi, nội dung đã xóa; xử lý xong focus sang báo cáo kế rồi trạng thái rỗng", async ({ page }) => {
    await page.route("**/anh-hong.png", route => route.abort());
    const { calls } = await backoffice(page, [report(1, {}, { text: "Rất dài ".repeat(200) }), report(2, { targetType: "message" }, { imageUrl: "/anh-hong.png", text: "" }), report(3, {}, { gone: true, author: null })]);
    await page.goto("/admin");
    const main = page.getByRole("main");
    await expect(main.getByRole("article")).toHaveCount(3);
    await expect(main.getByText("3 báo cáo")).toBeAttached();
    await expect(main.getByText("Nội dung này đã bị xóa.")).toBeVisible();
    await main.getByRole("article").nth(1).scrollIntoViewIfNeeded();
    await expect(main.getByText("Ảnh không tải được.")).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await main.getByRole("article").nth(0).getByRole("button", { name: "Ẩn nội dung" }).press("Enter");
    await expect(main.getByRole("article")).toHaveCount(2);
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[data-focus-id]")?.getAttribute("data-focus-id"))).toBe("2");
    await expect(main.getByText("2 báo cáo")).toBeAttached();
    for (const _ of [1, 2]) {
      const before = await main.getByRole("article").count();
      await main.getByRole("article").first().getByRole("button", { name: "Bỏ qua" }).press("Enter");
      await expect(main.getByRole("article")).toHaveCount(before - 1);
    }
    await expect(main.getByText("Không có báo cáo nào đang chờ.")).toBeVisible();
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
    expect(calls.filter(call => call.name === "admin.resolve").map(call => call.input.action)).toEqual(["hide", "dismiss", "dismiss"]);
  });

  test("khóa: nêu tên, tác động, hủy đứng trước lệnh; đóng hộp ở 568×320 không khóa ai", async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    const { calls } = await backoffice(page, [report(1)]);
    await page.goto("/admin");
    const open = page.getByRole("button", { name: "Khóa tài khoản" });
    await open.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Khóa tài khoản Người bị báo cáo?" });
    await expect(dialog).toBeVisible();
    const order: string[] = [];
    for (let at = 0; at < 8; at += 1) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? ""));
      await expect.poll(() => page.evaluate(() => { const at = document.activeElement!; const box = at.getBoundingClientRect(); return box.top >= -1 && box.bottom <= window.innerHeight + 1 ? "" : `${at.tagName} ${at.textContent!.slice(0, 40)} ${Math.round(box.top)}–${Math.round(box.bottom)}`; })).toBe("");
    }
    expect(order.indexOf("Hủy")).toBeGreaterThanOrEqual(0);
    expect(order.indexOf("Hủy")).toBeLessThan(order.lastIndexOf("Khóa tài khoản"));
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
    expect(calls.some(call => /admin\.(resolve|lockAccount)/.test(call.name))).toBe(false);
  });

  test("đang kiểm tra quyền không lộ gì; mất quyền giữa chừng thì ẩn dữ liệu; đổi mục có tên riêng", async ({ page }) => {
    const { state, session } = await backoffice(page, [report(1)]);
    let release = () => {};
    const hold = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/trpc/**cfopAccount.me**", async route => { await hold; await route.fallback(); });
    await page.goto("/admin");
    await expect(page.getByRole("main").getByText("Đang tải").first()).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
    release();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByRole("main").getByRole("button", { name: "Tùy chọn", exact: true })).toHaveCount(0);
    await page.getByRole("main").getByRole("button", { name: /^Đổi mục quản trị: Đang chờ/ }).click();
    state.fail = new Fail("FORBIDDEN", 403, "Bạn không có quyền vào trang quản trị.");
    await page.getByRole("radio", { name: "Đã xử lý" }).click();
    await expect(page.getByRole("article")).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible({ timeout: 40_000 });
    session.account = { ...base, isAdmin: false };
    await page.reload();
    await expect(page.getByText("Trang này dành cho quản trị viên")).toBeVisible();
  });

  test("sao lưu chưa cấu hình nói rõ, không có nút gửi", async ({ page }) => {
    await backoffice(page, []);
    await page.goto("/admin?tab=backup");
    await expect(page.getByRole("heading", { name: "Sao lưu dữ liệu" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Sao lưu ngay|Tạo khóa/ })).toHaveCount(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe("A05–A06 hướng dẫn và văn bản dài", () => {
  test.use(phone);

  test("mọi nhóm hướng dẫn có liên kết mở công cụ dùng được; FAQ mở bằng Enter và Space", async ({ page }) => {
    await setup(page, null);
    for (const group of ["learn", "practice", "compete", "wca"]) {
      await page.goto(`/guide/${group}`);
      const sections = page.getByRole("main").locator("section[id^=guide-]");
      await expect(sections.nth(1)).toBeVisible();
      const count = await sections.count();
      expect(count).toBeGreaterThan(1);
      for (let at = 0; at < count; at += 1) await expect(sections.nth(at).getByRole("link").first()).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    }
    await page.goto("/guide/faq");
    const first = page.locator("details").first();
    await first.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(first).toHaveAttribute("open", "");
    await page.keyboard.press("Space");
    await expect(first).not.toHaveAttribute("open", "");
    await page.goto("/guide/khong-co");
    await expect(page).toHaveURL(/\/guide$/);
  });

  test("bôi chọn chữ thật và chép được nguyên vẹn; nút và đồng hồ thì không bị bôi", async ({ page }) => {
    await setup(page, null);
    const picked = (selector: string) =>
      page.evaluate(target => {
        const node = document.querySelector(target)!;
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = getSelection()!;
        selection.removeAllRanges();
        selection.addRange(range);
        return { selected: selection.toString().trim(), text: node.textContent!.trim() };
      }, selector);
    for (const path of ["/privacy", "/terms", "/licenses", "/about", "/guide/practice", "/data-deletion", "/contact", "/report-bug"]) {
      await page.goto(path);
      const target = page.getByRole("main").locator("p").last();
      await expect(target).toBeAttached();
      await target.evaluate(node => node.setAttribute("data-qa", "p"));
      const { selected, text } = await picked("[data-qa=p]");
      expect(selected.replace(/\s+/g, " "), path).toBe(text.replace(/\s+/g, " "));
      expect(selected).not.toMatch(/[\u00ad\u200b]/);
    }
  });

  test("giấy phép: tìm gói, lọc theo nhóm, không khớp; 280 px không cắt ký tự", async ({ page }) => {
    await page.setViewportSize({ width: 280, height: 653 });
    await setup(page, null);
    await page.goto("/licenses");
    const search = page.getByRole("searchbox", { name: "Tìm gói hoặc giấy phép" });
    await search.fill("react");
    await expect(page.getByRole("status").filter({ hasText: /trên \d+ gói/ })).toBeVisible();
    await expect(page.getByRole("list", { name: "Gói mã nguồn mở" }).getByRole("listitem").first()).toContainText(/react/i);
    await search.fill("khong-co-goi-nay");
    await expect(page.getByText("Không có gói nào khớp.")).toBeVisible();
    await search.fill("");
    await page.getByRole("button", { name: /^MIT · / }).click();
    await expect(page.getByRole("button", { name: /^MIT · / })).toHaveAttribute("aria-pressed", "true");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test("mã xóa dữ liệu: không mã, 12 ký tự, 40 ký tự; diễn đạt trung tính, chép được trọn mã", async ({ page }) => {
    await setup(page, null);
    for (const width of [280, 320, 390]) {
      await page.setViewportSize({ width, height: 700 });
      for (const code of ["", "Ab3dEf6hIj9k", "Ab3".repeat(14).slice(0, 40)]) {
        await page.goto(`/data-deletion${code ? `?code=${code}` : ""}`);
        await expect(page.getByRole("link", { name: "Mở Hồ sơ" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Mở trang Liên hệ" })).toBeVisible();
        await expect(page.locator("#deletion-status")).toHaveCount(code ? 1 : 0);
        if (code) {
          await expect(page.getByText(code)).toBeVisible();
          await expect(page.getByRole("main")).not.toContainText(/đã được xử lý|đã xóa xong/);
        }
        expect(await overflow(page)).toBeLessThanOrEqual(0);
      }
    }
  });
});

test.describe("A07 báo lỗi và liên hệ", () => {
  test.use(phone);

  test("kênh hiện trước ô nhập; thiếu ô thì focus ô đầu và lỗi nối với ô; gửi lỗi, bị giới hạn vẫn giữ nháp rồi gửi lại được", async ({ page }) => {
    test.slow();
    let next: Fail | null = serverDown;
    const { calls } = await setup(page, null, name => (name === "feedback.reportBug" || name === "feedback.contact" ? next ?? { ok: true } : undefined));
    for (const [path, submit, fields, channel, call, done] of [
      ["/report-bug", "Gửi báo lỗi", [["Tóm tắt", "Đồng hồ không dừng"], ["Các bước để gặp lỗi", "Mở Bấm giờ rồi giữ phím cách"]], /không công khai/, "feedback.reportBug", "Đã nhận báo lỗi của bạn"],
      ["/contact", "Gửi tin nhắn", [["Email của bạn", "ai@example.test"], ["Nội dung", "Mình muốn hỏi cách dùng Coach"]], /không công khai/, "feedback.contact", "Cảm ơn bạn, mình nhận được rồi"],
    ] as const) {
      next = serverDown;
      await page.goto(path);
      const main = page.getByRole("main");
      await expect(main.getByText(channel).filter({ visible: true }).first()).toBeVisible();
      const send = main.getByRole("button", { name: submit, exact: true });
      await send.click();
      const first = main.getByRole("textbox", { name: fields[0][0] });
      await expect(first).toBeFocused();
      await expect(first).toHaveAttribute("aria-invalid", "true");
      const note = await first.getAttribute("aria-describedby");
      await expect(page.locator(`#${note}`)).toBeVisible();
      for (const [name, value] of fields) await main.getByRole("textbox", { name }).fill(value);
      await send.click();
      await expect(main.getByRole("alert")).toBeVisible({ timeout: 20_000 });
      next = new Fail("TOO_MANY_REQUESTS", 429, "Bạn gửi quá nhanh. Hãy thử lại sau.");
      await send.click();
      await expect(main.getByRole("alert")).toBeVisible();
      for (const [name, value] of fields) await expect(main.getByRole("textbox", { name })).toHaveValue(value);
      next = null;
      await send.click();
      await expect(main.getByRole("heading", { name: done })).toBeFocused();
      const sent = calls.filter(item => item.name === call);
      expect(sent).toHaveLength(3);
    }
  });

  test("bỏ được thông tin thiết bị; từ bộ giải sang không mang theo địa chỉ hay scramble", async ({ page }) => {
    const { calls } = await setup(page, null, name => (name === "feedback.reportBug" ? { ok: true } : undefined));
    await page.goto("/report-bug?category=solver&reset=bi-mat&scramble=R%20U");
    const main = page.getByRole("main");
    await expect(main.getByRole("combobox", { name: "Lỗi ở đâu" })).toHaveText(/Bộ giải/);
    // Mặc định không kèm gì; bật lên thì thấy trước đúng những gì sẽ gửi, bỏ ra được.
    await expect(main.getByText("Sẽ gửi kèm")).toHaveCount(0);
    const attach = main.getByRole("checkbox", { name: "Đính kèm thông tin thiết bị" });
    await attach.press("Space");
    await expect(main.getByText("Sẽ gửi kèm")).toBeVisible();
    await expect(main).not.toContainText("bi-mat");
    await attach.press("Space");
    await expect(main.getByText("Sẽ gửi kèm")).toHaveCount(0);
    await main.getByRole("textbox", { name: "Tóm tắt" }).fill("Bộ giải đứng im");
    await main.getByRole("textbox", { name: "Các bước để gặp lỗi" }).fill("Mở bộ giải rồi bấm giải");
    await main.getByRole("button", { name: "Gửi báo lỗi", exact: true }).click();
    await expect.poll(() => calls.find(call => call.name === "feedback.reportBug")?.input.environment).toBe(null);
    expect(JSON.stringify(calls)).not.toContain("bi-mat");
  });

  test("email tắt: nói GitHub công khai trước; mở nháp bị chặn vẫn có link; chép hỏng có ô chép tay; liên hệ nói cách khác", async ({ page }) => {
    await setup(page, null, name => (name === "feedback.bugReportStatus" ? { email: false } : undefined));
    await page.addInitScript(() => {
      window.open = () => null;
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error("no")) } });
      document.execCommand = () => false;
    });
    await page.goto("/report-bug");
    const main = page.getByRole("main");
    await expect(main.getByText(/GitHub: ai cũng đọc được/)).toBeVisible();
    await expect(main.getByRole("textbox", { name: /Email để mình phản hồi/ })).toHaveCount(0);
    await main.getByRole("textbox", { name: "Tóm tắt" }).fill("Đồng hồ không dừng");
    await main.getByRole("textbox", { name: "Các bước để gặp lỗi" }).fill("Mở Bấm giờ rồi giữ phím cách");
    await main.getByRole("button", { name: "Gửi báo lỗi trên GitHub" }).click();
    await expect(main.getByText(/chưa được gửi cho tới khi/)).toBeVisible();
    await expect(main.getByRole("link", { name: "Không thấy tab mới? Mở bản nháp" })).toHaveAttribute("href", /github\.com\/.*issues\/new/);
    await main.getByRole("button", { name: "Sao chép nội dung" }).click();
    await expect(main.getByRole("textbox", { name: "Nội dung để chép tay" })).toHaveValue(/Đồng hồ không dừng/);
    await page.goto("/contact");
    await expect(page.getByRole("heading", { name: "Form đang tạm tắt" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
  });
});

test.describe("A08 ủng hộ", () => {
  for (const size of [{ width: 280, height: 653 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    test(`QR đúng tỷ lệ, chép bị chặn, ảnh hỏng, tối ở ${size.width}`, async ({ page }) => {
      await page.setViewportSize(size);
      await setup(page, null);
      await page.addInitScript(() => localStorage.setItem("cfop-theme", "dark"));
      await page.goto("/support");
      await expect(page).toHaveURL(/\/donate$/);
      const code = page.getByRole("img", { name: /^Mã QR ủng hộ/ });
      await expect(code).toBeVisible();
      const shape = await code.evaluate(node => ({ ratio: node.clientWidth / node.clientHeight, natural: (node as HTMLImageElement).naturalWidth / (node as HTMLImageElement).naturalHeight, ground: getComputedStyle(node).backgroundColor }));
      expect(Math.abs(shape.ratio - shape.natural)).toBeLessThan(0.02);
      expect(shape.ground).toBe("rgb(255, 255, 255)");
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error("no")) } });
        document.execCommand = () => false;
      });
      await page.getByRole("button", { name: "Chép số tài khoản" }).click();
      await expect(page.getByText(/Trình duyệt không cho chép/)).toBeVisible();
      await expect(page.getByText("Đã chép số tài khoản")).toHaveCount(0);
      await page.route("**/donate/bank.png*", route => route.abort());
      await page.reload();
      await expect(page.getByText("Chưa tải được ảnh QR.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Chép số tài khoản" })).toBeVisible();
    });
  }
});

test.describe("A09 lối tiếp tục", () => {
  test("404: tải lại, Back và Forward không lặp chuyển hướng", async ({ page }) => {
    await setup(page, null);
    await page.goto("/about");
    await page.goto("/khong/co/trang?x=1");
    await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/\/khong\/co\/trang\?x=1$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
    await page.goForward();
    await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
  });

  test("link cũ mang khối sang bộ giải đúng dữ liệu; trang trong nhóm và hồ sơ đã mất nói khác 404", async ({ page }) => {
    await setup(page, null, name => (name === "groups.get" || name === "social.profile" ? new Fail("NOT_FOUND", 404) : undefined));
    await page.goto("/?k=cfop&s=R%20U%20R'%20U'");
    await expect(page).toHaveURL(/\/learn\/solve/);
    // Link đủ dữ liệu thì bộ giải chạy luôn và đứng ở bước Làm theo; bước Nhập khối giữ đúng đề trong link.
    await expect(page.getByRole("region", { name: "Làm theo" })).toBeVisible();
    await page.getByRole("button", { name: "Nhập khối" }).click();
    await expect(page.locator("#home-scramble")).toHaveValue(/R U R' U'/);
    await page.goto("/community/g/99");
    await expect(page.getByText("Không tìm thấy nhóm")).toBeVisible();
    await page.goto("/community/u/99");
    await expect(page.getByText("Không tìm thấy người này")).toBeVisible();
  });
});
