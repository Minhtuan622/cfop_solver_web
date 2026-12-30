import { expect, test, type Locator, type Page } from "@playwright/test";
import { Fail, serverDown } from "./helpers/mockTrpc";
import { wsaAccount, wsaCompetition, wsaFixture } from "./helpers/wsaFixture";

/** Phần tiêu chí W/S/A chưa có ca ở các tệp *-acceptance: chuyển trang bảng chiếu, dữ liệu dự báo, gửi lỗi, lối phục hồi. Dữ liệu giả hết. */

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true } as const;
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const go = (page: Page, path: string) => page.evaluate(next => window.history.pushState(null, "", next), path);

test.describe("W02–W03 bảng chiếu", () => {
  for (const [width, height] of [[390, 844], [568, 320], [1280, 720]] as const)
    test(`lật hết các trang ở ${width}×${height} vẫn đủ 21 hạng, không trùng không sót`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await wsaFixture(page, { signedIn: false });
      await page.goto("/wca/live/HCM2026?tv=1");
      const body = page.getByTestId("live-board-rows");
      await expect(body.locator("tr").first()).toBeVisible();
      await page.getByRole("button", { name: "Tạm dừng lật trang" }).click();
      const ranks = () => body.locator("tr > td:first-child").allInnerTexts();
      while ((await ranks())[0] !== "1") await page.getByRole("button", { name: "Trang sau" }).click();
      const seen: string[] = [];
      for (let at = 0; at < 21 && seen.length < 21; at += 1) {
        seen.push(...(await ranks()));
        await page.getByRole("button", { name: "Trang sau" }).click();
      }
      expect(seen).toEqual(Array.from({ length: 21 }, (_, i) => String(i + 1)));
      expect((await ranks())[0]).toBe("1");
      await page.keyboard.press("Escape");
      // Vào thẳng bằng link: thoát ra thì tiêu đề trang nhận focus, không rơi về body.
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    });
});

test.describe("W04 lịch giải", () => {
  test("link địa điểm mở trang ngoài mà không mở trang giải; đổi mục ghi vào URL và quay lại được", async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await context.route("https://example.org/**", route => route.fulfill({ contentType: "text/html", body: "địa điểm" }));
    await wsaFixture(page, { signedIn: false });
    await page.goto("/wca");
    const venue = page.getByRole("main").getByRole("link", { name: "Nhà thi đấu" }).first();
    const popup = page.waitForEvent("popup");
    await venue.click();
    expect((await popup).url()).toBe("https://example.org/venue");
    await expect(page).toHaveURL(/\/wca$/);
    await page.getByRole("main").getByRole("link", { name: /Mo2026$/ }).first().click();
    await expect(page).toHaveURL(/\/wca\/competitions\/Mo2026$/);
    await page.goBack();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("main").getByRole("button", { name: /^Đổi mục WCA|Lịch giải/ }).first().click();
    await page.getByRole("radio", { name: "Xếp hạng" }).click();
    await expect(page).toHaveURL(/tab=rankings/);
    await page.reload();
    await expect(page.getByRole("main").getByRole("link", { name: /Nguyễn Hoàng/ }).first()).toBeVisible();
  });
});

test.describe("W05 dự báo và kết quả chính thức", () => {
  const history = Array.from({ length: 60 }, (_, i) => ({ id: `f${i}`, createdAt: Date.now() - i * 3_600_000, elapsedMs: 12_000 + (i % 9) * 300, inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333" }));
  test("mỗi mục nói rõ là dự đoán, hạng khởi điểm hay kết quả; chưa có kết quả khác với nguồn hỏng", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 390, height: 844 });
    let results: unknown = { events: [] };
    await page.addInitScript(value => localStorage.setItem("cfop-solve-history-v1", JSON.stringify(value)), history);
    await wsaFixture(page, { signedIn: false, reply: name => (name === "wca.competitionResults" ? results : undefined) });
    await page.goto("/wca/competitions/HCM2026");
    const pick = async (name: string) => {
      await page.getByRole("main").getByRole("button", { name: /^Đổi mục giải: / }).click();
      await page.getByRole("radio", { name, exact: true }).click();
    };
    for (const section of ["Dự đoán", "Kết quả"]) {
      await pick(section);
      await expect(page.getByRole("button", { name: `Đổi mục giải: ${section}` })).toBeVisible();
      if (process.env.QA_SHOTS) await page.screenshot({ path: `qa-out/shots/w05-${section}.jpg`, type: "jpeg", quality: 50 });
    }
    const empty = await page.getByRole("main").innerText();
    expect(empty).toMatch(/[Cc]hưa có kết quả/);
    results = serverDown;
    await page.reload();
    await pick("Kết quả");
    await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("main")).not.toContainText(/[Cc]hưa có kết quả/);
  });

  test("bảng kết quả, hạng khởi điểm, lịch và vòng thi có tiêu đề cột và không tràn ở 320 px, chữ 200%", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; }));
    await wsaFixture(page, { signedIn: false, reply: name => (name === "wca.competitionInfo" ? { ...wsaCompetition, startDate: "2026-01-01", endDate: "2026-01-02" } : undefined) });
    await page.goto("/wca/competitions/HCM2026");
    await expect(page.getByRole("button", { name: "Đổi mục giải: Kết quả" })).toBeVisible();
    for (const section of ["Kết quả", "Psych sheet", "Lịch thi", "Thể thức vòng", "Thông tin"]) {
      if (section !== "Kết quả") {
        await page.getByRole("main").getByRole("button", { name: /^Đổi mục giải: / }).click();
        const options = await page.getByRole("radio").evaluateAll(items => items.map(item => item.getAttribute("aria-label") ?? item.textContent));
        const target = page.getByRole("radio", { name: section, exact: true });
        expect(options.join("|"), section).toContain(section);
        await target.click();
      }
      await page.waitForTimeout(400);
      expect(await overflow(page), section).toBeLessThanOrEqual(0);
      for (const table of await page.getByRole("main").getByRole("table").all()) {
        const shown = (nodes: Element[]) => nodes.filter(node => node.checkVisibility()).length;
        const heads = await table.locator("thead th").evaluateAll(shown);
        const cells = await table.locator("tbody tr").first().locator("td, th").evaluateAll(shown);
        expect(heads, section).toBe(cells);
      }
    }
  });
});

test.describe("S01–S02 bài viết", () => {
  test.use({ hasTouch: true });
  for (const width of [280, 320])
    test(`mọi nơi có bài: lệnh dưới bài nằm trong thẻ và bấm được, ${width}px`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width, height: 653 });
      await wsaFixture(page);
      for (const path of ["/community", "/community/saved", "/community/u/9", "/community/p/1", "/community/tag/3x3oh", "/community/g/5"]) {
        await page.goto(path);
        const actions = page.locator("[data-post-actions]").first().getByRole("button");
        await expect(actions.first()).toBeVisible();
        for (const target of await actions.all())
          expect(await target.evaluate(node => {
            node.scrollIntoView({ block: "center", behavior: "instant" });
            const box = node.getBoundingClientRect();
            const card = node.closest("article")!.getBoundingClientRect();
            const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
            return Boolean(hit && node.contains(hit)) && box.left >= card.left - 1 && box.right <= card.right + 1;
          }), path).toBe(true);
      }
    });

  test("đăng lại: thấy bài gốc trước khi gửi, gửi lỗi giữ lời viết, bấm hai lần chỉ gửi một", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let down = true;
    const calls = await wsaFixture(page, { reply: async name => {
      if (name !== "feed.share") return undefined;
      if (down) return serverDown;
      await new Promise(resolve => setTimeout(resolve, 500));
      return { id: 77 };
    } });
    await page.goto("/community/p/1");
    const open = page.locator("[data-post-actions]").first().getByRole("button", { name: "Chia sẻ lên trang của bạn" });
    await open.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Người theo dõi bạn sẽ thấy bài này trên bảng tin.")).toBeVisible();
    await expect(dialog.getByText(/Bài số 2/)).toBeVisible();
    const field = dialog.getByRole("textbox", { name: "Vài dòng về bài này" });
    await field.fill("Đáng đọc");
    const submit = dialog.getByRole("button", { name: "Chia sẻ", exact: true });
    await submit.click();
    await expect.poll(() => calls.filter(call => call.name === "feed.share").length).toBe(1);
    await expect(submit).toBeEnabled();
    await expect(field).toHaveValue("Đáng đọc");
    down = false;
    await submit.evaluate(node => { (node as HTMLButtonElement).click(); (node as HTMLButtonElement).click(); });
    await expect(dialog).toHaveCount(0);
    expect(calls.filter(call => call.name === "feed.share")).toHaveLength(2);
    expect(calls.filter(call => call.name === "feed.send" || call.name === "chat.send")).toHaveLength(0);
  });

  test("tin nhắn và bài đã lưu: rỗng, lỗi, có dữ liệu nói khác nhau", async ({ page }) => {
    test.slow();
    let state: unknown = [];
    await wsaFixture(page, { reply: name => (name === "chat.conversations" ? state : name === "feed.saved" ? (Array.isArray(state) ? { posts: state, nextCursor: null } : state) : undefined) });
    await page.goto("/community/messages");
    await expect(page.getByRole("main").getByRole("link", { name: /bạn bè/i })).toBeVisible();
    await page.goto("/community/saved");
    await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
    await expect(page.getByRole("main").getByText(/lưu/i).last()).toBeVisible();
    state = serverDown;
    for (const path of ["/community/messages", "/community/saved"]) {
      await page.goto(path);
      await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 40_000 });
    }
  });
});

test.describe("S03 trò chuyện", () => {
  test.use(phone);
  const field = (page: Page) => page.getByRole("textbox", { name: "Tin nhắn", exact: true });

  test("ảnh hỏng báo lỗi mà giữ chữ; gửi lỗi giữ cả ảnh lẫn chữ, gửi lại một lần là xong", async ({ page }) => {
    let down = true;
    const calls = await wsaFixture(page, { reply: name => (name === "chat.send" ? (down ? serverDown : { id: 99 }) : undefined) });
    await page.goto("/community/chat/10");
    await field(page).fill("kèm ảnh nhé");
    const input = page.getByRole("main").locator("input[type=file]");
    await input.setInputFiles({ name: "hong.png", mimeType: "image/png", buffer: Buffer.from("khong phai anh") });
    await expect(page.getByText("Ảnh đính kèm không hợp lệ. Hãy chọn ảnh JPG, PNG hoặc WebP.")).toBeVisible();
    await expect(field(page)).toHaveValue("kèm ảnh nhé");
    const png = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 40; c.getContext("2d")!.fillRect(0, 0, 40, 40); return c.toDataURL("image/png").split(",")[1]!; });
    await input.setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    const thumb = page.getByRole("main").locator("form img");
    await expect(thumb).toBeVisible();
    const send = page.getByRole("button", { name: "Gửi", exact: true });
    await send.click();
    await expect.poll(() => calls.filter(call => call.name === "chat.send").length).toBe(1);
    await expect(send).toBeEnabled();
    await expect(thumb).toBeVisible();
    await expect(field(page)).toHaveValue("kèm ảnh nhé");
    down = false;
    await send.click();
    await expect(thumb).toHaveCount(0);
    await expect(field(page)).toHaveValue("");
    expect(calls.filter(call => call.name === "chat.send")).toHaveLength(2);
  });

  test("chat nhóm, bàn phím giả lập mở: gợi ý @, ô soạn, Gửi đều nằm trên bàn phím", async ({ page }) => {
    await wsaFixture(page, { reply: name => (name === "chat.thread" ? { id: 10, kind: "group", person: null, online: false, group: { id: 5, name: "Nhóm thử", memberCount: 12 }, canSend: true, reads: [], muted: false, mutedUntil: null, lastRead: 9999, pins: [], canPin: false } : name === "chat.mentionCandidates" ? { people: [1, 2, 3, 4, 5].map(id => ({ id, displayName: `Lan Anh ${id}`, avatarUrl: "" })) } : undefined) });
    await page.goto("/community/g/5?tab=chat");
    await expect(field(page)).toBeVisible();
    await field(page).focus();
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport!, "height", { configurable: true, get: () => 509 });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    });
    await field(page).pressSequentially("chào @L");
    const option = page.getByRole("option").first();
    await expect(option).toBeVisible();
    for (const target of [option, page.getByRole("option").last(), field(page), page.getByRole("button", { name: "Gửi", exact: true })])
      await expect.poll(async () => { const box = (await target.boundingBox())!; return box.y >= 0 && box.y + box.height <= 509 ? "" : `${Math.round(box.y)}–${Math.round(box.y + box.height)}`; }).toBe("");
  });
});

test.describe("bấm hai lần liền nhau", () => {
  test("tin nhắn, bình luận, buổi tập, giải câu lạc bộ đều chỉ gửi một", async ({ page }) => {
    test.slow();
    const calls = await wsaFixture(page, { reply: async name => {
      if (name === "groupComps.list") return { canManage: true, comps: [] };
      if (!["chat.send", "feed.comment", "groups.createEvent", "groupComps.create"].includes(name)) return undefined;
      await new Promise(resolve => setTimeout(resolve, 400));
      return { id: 7 };
    } });
    const sent = (name: string) => calls.filter(call => call.name === name).length;
    const twice = async (name: string, button: Locator) => {
      await button.evaluate(node => { (node as HTMLButtonElement).click(); (node as HTMLButtonElement).click(); });
      await expect.poll(() => sent(name)).toBe(1);
      await page.waitForTimeout(700);
      expect(sent(name), name).toBe(1);
    };
    await page.goto("/community/chat/10");
    await page.getByRole("textbox", { name: "Tin nhắn", exact: true }).fill("một");
    await twice("chat.send", page.getByRole("button", { name: "Gửi", exact: true }));
    await page.goto("/community/p/1");
    await page.getByRole("textbox", { name: /bình luận/i }).last().fill("hai");
    await twice("feed.comment", page.getByRole("button", { name: "Gửi bình luận" }));
    await page.goto("/community/g/5");
    await page.getByRole("button", { name: /^Hẹn buổi tập$/ }).first().click();
    await page.getByRole("dialog").getByRole("textbox").first().fill("Tập tối nay");
    await twice("groups.createEvent", page.getByRole("dialog").locator("button[type=submit]"));
    await page.goto("/community/g/5?tab=comps");
    await page.getByRole("main").getByRole("button", { name: /^Tạo giải$/ }).first().click();
    await page.getByRole("dialog").getByRole("textbox").first().fill("Giải thử");
    await twice("groupComps.create", page.getByRole("dialog").locator("button[type=submit]"));
  });
});

test.describe("S04–S05 nhóm và thảo luận", () => {
  test.use(phone);
  test("mở giải từ mục Giải rồi quay lại vẫn ở mục Giải", async ({ page }) => {
    await wsaFixture(page, { reply: name => (name === "groupComps.list" ? { canManage: true, comps: [{ id: 7, name: "Giải giao lưu", heldOn: "2026-12-20", events: [{ eventId: "333", format: "ao5" }], competitorCount: 2 }] } : undefined) });
    await page.goto("/community/g/5?tab=comps");
    await page.getByRole("main").getByRole("link", { name: /Giải giao lưu/ }).click();
    await expect(page).toHaveURL(/\/comps\/7/);
    await expect(page.locator("[data-standing-row]").first()).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/tab=comps/);
    await expect(page.getByRole("button", { name: /^Đổi mục nhóm, hiện tại.*Giải/ }).or(page.getByRole("button", { name: /Giải/ }).first()).first()).toBeVisible();
  });

  test("đang kiểm tra giải thì nói đang kiểm tra, đọc được bài, chưa có ô viết; đăng nhập xong vẫn ở đúng thảo luận", async ({ page }) => {
    let release = () => {};
    const hold = new Promise<void>(resolve => { release = resolve; });
    let account: unknown = null;
    await wsaFixture(page, { reply: async (name, input) => {
      if (name === "cfopAccount.me") return account;
      if (name === "cfopAccount.login") { account = wsaAccount; return wsaAccount; }
      if (name === "wca.competitionInfo") return { ...wsaCompetition, id: input.id };
      return undefined;
    } });
    await page.route("**/api/trpc/**wca.competitionInfo**", async route => { await hold; await route.fallback(); });
    await page.goto("/community/tag/wca_c__hcm2026");
    await expect(page.getByText("Đang kiểm tra giải trên WCA. Bạn vẫn đọc được các bài bên dưới.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Viết bài mới" })).toHaveCount(0);
    release();
    await expect(page.getByText(/^Đang kiểm tra giải/)).toHaveCount(0);
    await expect(page.getByRole("article").first()).toBeVisible();
    await page.getByRole("button", { name: "Đăng nhập để tham gia thảo luận" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Email" }).fill("ai@example.test");
    await dialog.getByLabel("Mật khẩu", { exact: true }).fill("matkhau-gia-01");
    await dialog.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Viết bài mới" })).toBeVisible();
    await expect(page).toHaveURL(/wca_c__hcm2026$/);
  });
});

test.describe("A02–A04 tài khoản, cài đặt, quản trị", () => {
  test("đăng nhập WCA bị máy chủ từ chối thì báo ngay trong hộp và bấm lại được", async ({ page }) => {
    await wsaFixture(page, { signedIn: false, reply: name => (name === "cfopAccount.wca.startLogin" ? serverDown : undefined) });
    await page.goto("/profile");
    await page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const wca = dialog.getByRole("button", { name: /WCA/ });
    await wca.click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(wca).toBeEnabled();
  });

  test("đặt lại mặc định ghi rõ phạm vi, giữ lịch sử, tiến độ, nháp, giao diện; hoàn tác được", async ({ page }) => {
    await wsaFixture(page, { signedIn: false });
    const keep = { "cfop-solve-history-v1": '[{"id":"a"}]', "cfop-ui-style": '{"style":"ios","updatedAt":1}', "cfop-theme": "dark", "cfop-du-lieu-khac": "giữ" };
    await page.addInitScript(value => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      for (const [key, item] of Object.entries(value)) localStorage.setItem(key, item);
      localStorage.setItem("cfop-metronome", "on");
    }, keep);
    await page.goto("/settings?group=timer");
    const read = () => page.evaluate(keys => keys.map(key => localStorage.getItem(key)), Object.keys(keep));
    const before = await read();
    const reset = page.getByRole("button", { name: "Đặt lại cài đặt mặc định" });
    await expect(reset).toHaveAccessibleDescription(/Chỉ đặt lại Lời giải, Bấm giờ và Học tập/);
    await reset.click();
    const metronome = () => page.evaluate(() => localStorage.getItem("cfop-metronome"));
    await expect.poll(metronome).toBe("off");
    expect(await read()).toEqual(before);
    await page.getByRole("button", { name: "Hoàn tác" }).click();
    await expect.poll(metronome).toBe("on");
  });

  test("trình duyệt chặn hẳn bộ nhớ: Cài đặt vẫn mở và chỉnh được, không báo đã lưu", async ({ page }) => {
    await wsaFixture(page, { signedIn: false });
    await page.addInitScript(() => {
      // Trình duyệt chặn dữ liệu trang: chỉ đọc window.localStorage đã ném lỗi.
      for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } });
    });
    const crash: string[] = [];
    page.on("pageerror", error => crash.push(error.message));
    await page.goto("/settings?group=timer");
    await expect(page.getByRole("switch").first()).toBeAttached();
    await page.getByRole("switch").first().press("Space");
    await expect(page.getByText(/Chưa lưu được|could not be saved|couldn.t save/i).first()).toBeVisible();
    await expect(page.getByText(/^(Đã lưu|Saved)$/)).toHaveCount(0);
    expect(crash).toEqual([]);
  });

  test("đổi kiểu, sáng tối và kiểu thanh ngay trong Cài đặt: mẫu chữ đổi theo, tải lại vẫn giữ, không tràn", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await wsaFixture(page, { signedIn: false });
    await page.goto("/settings?group=appearance");
    const main = page.getByRole("main");
    const sample = page.getByRole("group", { name: "Xem thử chữ và số" });
    const look = () => sample.evaluate(node => { const style = getComputedStyle(node.querySelector("p") ?? node); return `${style.fontFamily}|${style.color}`; });
    const before = await look();
    await main.getByRole("radiogroup", { name: "Phong cách" }).getByRole("radio").nth(2).click();
    await expect.poll(look).not.toBe(before);
    const styled = await look();
    for (const nav of await main.getByRole("group", { name: "Kiểu thanh điều hướng" }).getByRole("button").all()) {
      await nav.click();
      await expect(nav).toHaveAttribute("aria-pressed", "true");
      await expect(sample).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    }
    await page.reload();
    await expect(sample).toBeVisible();
    await expect.poll(look).toBe(styled);
  });

  test("quản trị: danh sách hỏng thì thử lại được; xử lý lỗi giữ nguyên báo cáo và số", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 390, height: 844 });
    let list = true;
    let resolve = true;
    await wsaFixture(page, { reply: name => (name === "admin.reports" && list ? serverDown : name === "admin.resolve" && resolve ? new Fail("INTERNAL_SERVER_ERROR", 500) : undefined) });
    await page.goto("/admin");
    const main = page.getByRole("main");
    await expect(main.getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 40_000 });
    await expect(main.getByText("Không có báo cáo nào đang chờ.")).toHaveCount(0);
    list = false;
    await main.getByRole("button", { name: "Thử lại" }).click();
    await expect(main.getByRole("article")).toHaveCount(2);
    const button = main.getByRole("article").first().getByRole("button", { name: "Bỏ qua" });
    await button.click();
    await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
    await expect(main.getByRole("article")).toHaveCount(2);
    await expect(button).toBeEnabled();
    resolve = false;
  });
});

test.describe("A06–A09", () => {
  test("giấy phép: khi chưa lọc, mọi gói có sẵn trong trang để Ctrl+F tìm được", async ({ page }) => {
    await wsaFixture(page, { signedIn: false });
    await page.goto("/licenses");
    const items = page.getByRole("list", { name: "Gói mã nguồn mở" }).getByRole("listitem");
    await expect(items.first()).toBeAttached();
    const total = await page.getByRole("button", { name: / · \d+$/ }).evaluateAll(nodes => nodes.reduce((sum, node) => sum + Number(node.textContent!.match(/\d+$/)![0]), 0));
    expect(await items.count()).toBe(total);
    expect(await items.last().evaluate(node => node.checkVisibility({ contentVisibilityAuto: false }))).toBe(true);
  });

  for (const path of ["/report-bug", "/contact"])
    test(`${path}: bàn phím mở (cao 490) vẫn tới được ô đang gõ và nút gửi`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await wsaFixture(page, { signedIn: false });
      await page.goto(path);
      const last = page.getByRole("main").locator("textarea").last();
      await last.focus();
      await page.setViewportSize({ width: 390, height: 490 });
      await page.keyboard.type("noi dung thu");
      await expect(last).toBeInViewport();
      const submit = page.getByRole("main").locator("button[type=submit]").last();
      await submit.scrollIntoViewIfNeeded();
      expect(await submit.evaluate(node => { const box = node.getBoundingClientRect(); const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2); return Boolean(hit && node.contains(hit)); })).toBe(true);
    });

  test("trang vẽ lỗi: còn thanh điều hướng, có lối về, trang khác vẫn mở, không tự tải lại", async ({ page }) => {
    await wsaFixture(page, { signedIn: false, reply: name => (name === "wca.person" ? { wcaId: "2016ABCD01", name: "Hỏng", countryIso2: "VN", countryName: "Vietnam" } : undefined) });
    let loads = 0;
    page.on("load", () => { loads += 1; });
    await page.goto("/wca/persons/2016ABCD01");
    await expect(page.getByRole("heading", { level: 1, name: "Đã xảy ra lỗi không mong muốn." })).toBeVisible();
    await expect(page.getByRole("navigation").first()).toBeVisible();
    await expect(page.getByRole("alert").getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/");
    await go(page, "/about");
    await expect(page.getByRole("heading", { level: 1, name: /Rubik/ })).toBeVisible();
    expect(loads).toBe(1);
  });

  test("bấm giờ xong rồi chuyển sang trang tải hỏng: lượt vừa đo còn nguyên", async ({ page }) => {
    await wsaFixture(page, { signedIn: false });
    await page.route(/\/pages\/Donate/, route => route.abort());
    await page.addInitScript(() => localStorage.setItem("cfop-solve-history-v1", localStorage.getItem("cfop-solve-history-v1") ?? '[{"id":"giu","createdAt":1,"elapsedMs":12340,"inspectionMs":0,"input":"R U","inputKind":"scramble","moves":0,"penalty":"none","solution":"","note":"","tags":[],"phaseSplits":[]}]'));
    await page.goto("/history");
    await expect(page.getByText("12.34").first()).toBeVisible();
    await go(page, "/donate");
    await expect(page.getByRole("heading", { name: "Chưa tải được trang này" })).toBeVisible();
    await page.goBack();
    await expect(page.getByText("12.34").first()).toBeVisible();
  });
});

