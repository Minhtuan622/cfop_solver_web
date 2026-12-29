import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { Fail, mockTrpc, serverDown, type Reply } from "./helpers/mockTrpc";

/** Tiêu chí W01–W05 chưa có trong wca-responsive: số mới về lúc đang xem, đồng hồ lật trang, lịch, hồ sơ, luật. */

const COMP = "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026";
const day = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const row = (n: number, extra: Record<string, unknown> = {}) => ({
  position: n, name: `Người thi số ${n}`, wcaId: `2020TEST${String(n % 100).padStart(2, "0")}${n > 99 ? "x" : ""}`, countryIso2: "VN",
  attempts: ["1:02.34", "9.12", "DNF", "8.50", "9.90"].map((text, i) => ({ text, mark: i === 1 ? "best" : i === 2 ? "worst" : null })),
  average: "1:02.34", best: "9.12", singleRecord: null, averageRecord: null, advancing: n < 8, advancingQuestionable: false, ...extra,
});
const rows = (count: number) => Array.from({ length: count }, (_, i) => row(i + 1));
const round = (id: string, number: number, status = "live") => ({ id, eventId: "333", eventName: "3x3x3", number, status, startsAt: "2026-12-23T02:00:00Z" });

type Live = { rows: ReturnType<typeof row>[]; fail: Fail | null; rounds: ReturnType<typeof round>[] };

async function live(page: Page, initial: Partial<Live> = {}) {
  const state: Live = { rows: rows(21), fail: null, rounds: [round("r1", 1)], ...initial };
  await mockTrpc(page, name => {
    if (name === "wca.liveCompetition") return state.fail ?? { id: "HCM2026", name: COMP, timezone: "Asia/Ho_Chi_Minh", rounds: state.rounds };
    if (name === "wca.liveRound") return state.fail ?? { roundId: "r1", attemptCount: 5, sortBy: "average", rows: state.rows, updatedAt: "2026-12-23T02:10:00Z" };
    return undefined;
  });
  return state;
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const exit = (page: Page) => page.getByRole("button", { name: "Thoát toàn màn hình" });
const boardRows = (page: Page) => page.getByRole("dialog").locator("tbody");

test.describe("W01 bảng trực tiếp trên điện thoại", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("chạm vào hàng mở đúng một lần, đủ quốc gia, DNS, lượt bỏ và kỷ lục bằng chữ", async ({ page }) => {
    const special = row(1, {
      countryIso2: "JP", singleRecord: "WR", averageRecord: "PR", advancing: false, advancingQuestionable: true,
      attempts: [{ text: "DNS", mark: "worst" }, { text: "9.12", mark: "best" }, { text: "DNF", mark: null }, { text: null, mark: null }, { text: "9.90", mark: null }],
    });
    await live(page, { rows: [special, row(2)] });
    await page.goto("/wca/live/HCM2026");
    await page.locator("tbody tr").first().locator("td").last().tap();
    const sheet = page.getByRole("dialog", { name: "Người thi số 1" });
    await expect(sheet).toHaveCount(1);
    for (const text of ["Nhật Bản", "DNS", "Không thi lượt này, không tính vào trung bình", "Không hoàn thành", "Kỷ lục thế giới", "Kỷ lục cá nhân", "Có thể vào vòng sau", "Nhanh nhất, không tính vào trung bình"])
      await expect(sheet.getByText(text).first(), text).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  });

  test("hạng đổi khi đang xem vẫn đúng người; người đó biến mất thì nói rõ", async ({ page }) => {
    test.slow();
    const state = await live(page);
    await page.goto("/wca/live/HCM2026");
    await page.getByRole("button", { name: "Xem lượt của Người thi số 3, hạng 3" }).press("Enter");
    const sheet = page.getByRole("dialog", { name: "Người thi số 3" });
    await expect(sheet).toBeVisible();
    state.rows = [{ ...row(3), position: 1 }, { ...row(1), position: 2 }, { ...row(2), position: 3 }, ...rows(21).slice(3)];
    await expect(sheet.locator("dd").first()).toHaveText(/^1/, { timeout: 25_000 });
    state.rows = rows(21).filter(item => item.position !== 3);
    await expect(sheet.getByText("Người này không còn trong kết quả mới nhất")).toBeVisible({ timeout: 25_000 });
  });

  test("tải thêm rồi mở hàng cuối, đóng vẫn về đúng hàng", async ({ page }) => {
    await live(page, { rows: rows(120) });
    await page.goto("/wca/live/HCM2026");
    await page.getByRole("button", { name: "Xem thêm 20 người" }).click();
    const last = page.getByRole("button", { name: "Xem lượt của Người thi số 118, hạng 118" });
    await last.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport();
  });
});

test.describe("W02 trình chiếu", () => {
  for (const [width, height] of [[390, 844], [844, 390]] as const) {
    test(`chừa tai thỏ khi ${width}×${height}`, async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "Chỉ Chromium giả lập được vùng an toàn");
      const cdp = await page.context().newCDPSession(page);
      const insets = width < height ? { top: 47, bottom: 34, left: 0, right: 0 } : { top: 0, bottom: 21, left: 47, right: 47 };
      await cdp.send("Emulation.setSafeAreaInsetsOverride" as never, { insets } as never);
      await page.setViewportSize({ width, height });
      await live(page);
      await page.goto("/wca/live/HCM2026?tv=1");
      await expect(boardRows(page).locator("tr").first()).toBeVisible();
      const box = (await exit(page).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(insets.top);
      expect(box.x + box.width).toBeLessThanOrEqual(width - insets.right);
      for (const label of ["Trang trước", "Trang sau"]) {
        const control = (await page.getByRole("button", { name: label }).boundingBox())!;
        expect(control.y + control.height).toBeLessThanOrEqual(height - insets.bottom);
        expect(control.x + control.width).toBeLessThanOrEqual(width - insets.right);
      }
    });
  }

  test("xoay máy khi đang chiếu: luôn còn ít nhất một hàng đọc trọn, tên không đè nút thoát", async ({ page }) => {
    await live(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/wca/live/HCM2026?tv=1");
    for (const [width, height] of [[390, 844], [320, 568], [568, 320], [640, 360], [1280, 720], [3840, 2160], [844, 390]] as const) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          boardRows(page).evaluate(body => {
            const frame = body.closest("table")!.parentElement!.getBoundingClientRect();
            const all = [...body.querySelectorAll("tr")].map(item => item.getBoundingClientRect());
            const title = document.querySelector('[role="dialog"] h2')!.getBoundingClientRect();
            const button = document.querySelector('[role="dialog"] header button')!.getBoundingClientRect();
            return all.length > 0 && all.every(box => box.bottom <= frame.bottom + 1 && box.right <= window.innerWidth + 1) && title.right <= button.left + 1;
          })
        , { message: `${width}×${height}` })
        .toBe(true);
    }
  });

  test("mất mạng khi đang chiếu: giữ bảng cũ kèm lời báo; có mạng lại thì cập nhật", async ({ page }) => {
    test.slow();
    const state = await live(page, { rounds: [round("r1", 1, "done"), round("r2", 2)] });
    await page.goto("/wca/live/HCM2026?tv=1");
    await expect(page.getByRole("dialog").getByText("Vòng 2")).toBeVisible();
    await expect(boardRows(page).locator("tr").first()).toBeVisible();
    await page.getByRole("button", { name: "Tạm dừng lật trang" }).click();
    state.fail = serverDown;
    await expect(page.getByRole("dialog").getByText("Chưa lấy được số mới")).toBeVisible({ timeout: 40_000 });
    await expect(boardRows(page).locator("tr").first()).toBeVisible();
    state.fail = null;
    state.rows = [row(1, { name: "Người mới dẫn đầu" }), ...rows(21).slice(1)];
    await expect(page.getByRole("dialog").getByText("Người mới dẫn đầu")).toBeVisible({ timeout: 40_000 });
    await expect(page.getByRole("dialog").getByText("Chưa lấy được số mới")).toHaveCount(0);
  });
});

test.describe("W03 nhịp lật trang", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const at of [9_399, 9_400, 9_999, 10_000]) {
    test(`đổi kích thước ở ${at} ms không để bảng trống`, async ({ page }) => {
      await page.clock.install();
      await live(page);
      await page.goto("/wca/live/HCM2026?tv=1");
      const body = page.getByTestId("live-board-rows");
      await expect(body.locator("tr").first()).toBeVisible();
      await page.clock.runFor(at);
      await page.setViewportSize({ width: 3840, height: 2160 });
      await page.clock.runFor(200);
      await expect(body.locator("tr")).toHaveCount(21);
      await expect.poll(() => body.evaluate(node => (node as HTMLElement).style.opacity)).toBe("1");
      await page.clock.runFor(30_000);
      await expect.poll(() => body.evaluate(node => (node as HTMLElement).style.opacity)).toBe("1");
      await expect(page.getByText("Người thi số 21")).toBeVisible();
    });
  }

  test("về 0 hàng, có hàng lại, thoát rồi vào lại đều đúng; tạm dừng thì không tự lật", async ({ page }) => {
    await page.clock.install();
    const state = await live(page);
    await page.goto("/wca/live/HCM2026");
    const enter = page.getByRole("button", { name: "Toàn màn hình" });
    await enter.click();
    const body = page.getByTestId("live-board-rows");
    await expect(body.getByText("Người thi số 1", { exact: true })).toBeVisible();
    state.rows = [];
    await page.clock.runFor(11_000);
    await expect(page.getByRole("dialog").getByText("Vòng này chưa có kết quả")).toBeVisible();
    state.rows = rows(21);
    await page.clock.runFor(11_000);
    await expect(body.locator("tr").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(exit(page)).toHaveCount(0);
    await enter.click();
    await expect(body.getByText("Người thi số 1", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Tạm dừng lật trang" }).click();
    await page.clock.runFor(25_000);
    await expect(body.getByText("Người thi số 1", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục lật trang" }).click();
    await page.clock.runFor(10_100);
    await expect(body.getByText("Người thi số 1", { exact: true })).toHaveCount(0);
  });

  test("giảm chuyển động thì bảng không mờ đi; nút thoát đủ tương phản", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.install();
    await live(page);
    await page.goto("/wca/live/HCM2026?tv=1");
    const body = page.getByTestId("live-board-rows");
    await expect(body.locator("tr").first()).toBeVisible();
    await page.clock.runFor(9_700);
    expect(await body.evaluate(node => (node as HTMLElement).style.opacity)).toBe("1");
    const seen = await exit(page).evaluate(node => {
      let opacity = 1;
      for (let at: Element | null = node; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
      return opacity;
    });
    expect(seen).toBe(1);
    const { violations } = await new AxeBuilder({ page }).include('[role="dialog"]').withRules(["color-contrast"]).analyze();
    expect(violations.flatMap(item => item.nodes.map(node => node.html.slice(0, 120)))).toEqual([]);
  });
});

const competition = (id: string, extra: Record<string, unknown> = {}) => ({
  id, name: id, status: "approved", startDate: day(-1), endDate: day(1), cityName: "Hà Nội", countryIso2: "VN", countryName: "Vietnam",
  venueName: "[Nhà thi đấu](https://example.org/venue)", eventIds: ["333", "222"], latitude: 21, longitude: 105.8, ...extra,
});

test.describe("W04 lịch giải", () => {
  const calendar = (page: Page, list: () => unknown) =>
    mockTrpc(page, name => {
      if (name === "wca.competitions") return list();
      if (name === "wca.countries") return [{ iso2: "VN", name: "Vietnam", continentId: "_Asia" }, { iso2: "JP", name: "Japan", continentId: "_Asia" }];
      return undefined;
    });

  test("đang diễn ra, đã hủy, đã qua: mỗi loại có chữ riêng; bộ lọc ghi số, tóm tắt và đặt lại được", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await calendar(page, () => [
      competition("DangThi2026"),
      competition("DaHuy2026", { status: "cancelled", startDate: day(3), endDate: day(4) }),
      competition("DaQua2026", { startDate: day(-20), endDate: day(-19) }),
    ]);
    await page.goto("/wca");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "Đang diễn ra" })).toBeVisible();
    await expect(main.getByText("Đã hủy").first()).toBeVisible();
    await expect(main.getByRole("heading", { name: "Giải đã diễn ra gần đây" })).toBeVisible();
    const card = main.getByRole("listitem").filter({ hasText: "DangThi2026" }).first();
    await expect(card.getByRole("link", { name: "Kết quả trực tiếp" })).toHaveAttribute("href", "/wca/live/DangThi2026");
    await expect(card.getByRole("link", { name: "DangThi2026" })).toHaveAttribute("href", "/wca/competitions/DangThi2026");
    await main.getByRole("button", { name: /Bộ lọc lịch giải/ }).click();
    await page.getByRole("dialog").getByRole("combobox", { name: "Quốc gia" }).click();
    await page.getByRole("option", { name: "Japan" }).click();
    await page.keyboard.press("Escape");
    await expect(main.getByRole("button", { name: /Bộ lọc lịch giải.*1/ })).toBeVisible();
    await expect(main.getByText(/Japan/).first()).toBeVisible();
    await main.getByRole("button", { name: "Đặt lại" }).first().click();
    await expect(main.getByText(/Vietnam/).first()).toBeVisible();
    const names = await main.getByRole("button").evaluateAll(items => items.filter(item => item.getClientRects().length).map(item => item.getAttribute("aria-label") ?? item.textContent));
    expect(new Set(names).size).toBe(names.length);
  });

  test("lịch trống và lịch tải hỏng nói khác nhau", async ({ page }) => {
    test.slow();
    let list: unknown = [];
    await calendar(page, () => list);
    await page.goto("/wca");
    await expect(page.getByText("Chưa có giải nào kết thúc gần đây.")).toBeVisible();
    await expect(page.getByText("Không thể tải dữ liệu WCA")).toHaveCount(0);
    list = serverDown;
    await page.reload();
    await expect(page.getByText("Không thể tải dữ liệu WCA").first()).toBeVisible({ timeout: 30_000 });
    list = [];
    await page.getByRole("main").getByRole("button", { name: "Thử lại" }).first().click();
    await expect(page.getByText("Không thể tải dữ liệu WCA")).toHaveCount(0);
  });

  test("trang giải: hai nút tên khác nhau, đổi được mục", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await competitionPage(page);
    await page.goto("/wca/competitions/HCM2026");
    const main = page.getByRole("main");
    await expect(main.getByRole("button", { name: "Bố cục trang giải" })).toBeVisible();
    await main.getByRole("button", { name: /^Đổi mục giải: / }).click();
    await page.getByRole("radio", { name: "Lịch thi" }).click();
    await expect(main.getByRole("button", { name: "Đổi mục giải: Lịch thi" })).toBeVisible();
    await expect(main.getByRole("button", { name: "Tùy chọn", exact: true })).toHaveCount(0);
  });
});

const NONE = [
  "shortName", "venueAddress", "venueDetails", "registrationOpen", "registrationClose", "announcedAt", "cancelledAt", "resultsPostedAt", "competitorLimit", "entryFee",
  "guestsEnabled", "guestsPerRegistrationLimit", "guestsEntryFee", "eventsPerRegistrationLimit", "onTheSpotRegistration", "onTheSpotEntryFee", "refundPolicyPercent",
  "refundPolicyLimitDate", "eventChangeDeadlineDate", "waitingListDeadlineDate", "qualificationResults", "spotsLeft", "waitingListCount", "registrationFull",
  "numberOfBookmarks", "scoretakingSoftware", "information", "extraRegistrationRequirements", "externalRegistrationPage", "website",
];
const info = {
  ...Object.fromEntries(NONE.map(key => [key, null])),
  id: "HCM2026", name: COMP, city: "Hồ Chí Minh", countryIso2: "VN", venue: "Nhà thi đấu", latitude: 10, longitude: 106, startDate: day(-1), endDate: day(1),
  eventIds: ["333"], mainEventId: "333", seriesIds: [], delegates: [], organizers: [], wcaUrl: "https://example.org/c", liveUrl: "https://example.org/live",
};
function competitionPage(page: Page, extra: Reply = () => undefined) {
  return mockTrpc(page, (name, input) => {
    const own = extra(name, input);
    if (own !== undefined) return own;
    if (name === "wca.competitionInfo") return info;
    if (name === "wca.competitionSchedule")
      return {
        competitorCount: 21, me: null,
        activities: [{ id: 1, parentId: null, code: "333-r1", name: "3x3x3, Round 1", startTime: "2026-12-23T18:30:00Z", endTime: "2026-12-23T19:30:00Z", timezone: "Asia/Ho_Chi_Minh", roomName: "Phòng 1", venueName: "Nhà thi đấu" }],
      };
    return undefined;
  });
}

test.describe("W05 hồ sơ, so sánh, nguồn số liệu", () => {
  const person = (wcaId: string, name: string, extra: Record<string, unknown> = {}) => ({
    wcaId, name, countryIso2: "VN", countryName: "Vietnam", avatarUrl: null, competitionCount: 18, medals: { gold: 0, silver: 0, bronze: 0, total: 0 }, records: { total: 0 }, ...extra,
  });
  const h2h = { rounds: 0, aWins: 0, bWins: 0, ties: 0, competitions: 0, byEvent: [], recent: [] };
  const full = (wcaId: string, name: string, extra: Record<string, unknown> = {}) => ({ ...person(wcaId, name), profileUrl: "https://example.org/p", personalRecords: [], totalSolves: 0, ...extra });

  const compare = (page: Page) =>
    mockTrpc(page, (name, input) => {
      if (name === "wca.compare") {
        if (input.b === "2099ZZZZ99" || input.a === "2099ZZZZ99") return new Fail("NOT_FOUND", 404, "Không tìm thấy người này trên WCA.");
        const all: Record<string, unknown> = { "2016ABCD01": person("2016ABCD01", "Nguyễn Văn An"), "2018EFGH02": person("2018EFGH02", "Trần Thị Bình") };
        return {
          a: all[input.a], b: all[input.b], headToHead: h2h,
          events: [
            { eventId: "333", single: input.a === "2016ABCD01" ? { a: 625, b: 710 } : { a: 710, b: 625 }, average: { a: 790, b: 790 } },
            { eventId: "444", single: { a: 3000, b: null }, average: { a: null, b: -1 } },
          ],
        };
      }
      if (name === "wca.person") return input.wcaId === "2099ZZZZ99" ? new Fail("NOT_FOUND", 404) : full(input.wcaId, "Nguyễn Văn An");
      return undefined;
    });

  test("0 huy chương, thiếu kết quả, DNF, hòa đều có chữ; đổi A/B đổi cả nhãn, URL và số", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await compare(page);
    await page.goto("/wca/compare?a=2016ABCD01&b=2018EFGH02");
    await expect(page.getByText("Hai người chưa từng thi cùng một vòng.")).toBeVisible();
    const cube = page.getByRole("listitem").filter({ hasText: "6.25" });
    await expect(cube.getByText("Tốt hơn")).toHaveCount(1);
    await expect(cube.getByText("Bằng nhau")).toHaveCount(2);
    await expect(page.getByRole("listitem").filter({ hasText: "30.00" }).getByText("Chưa có kết quả")).toHaveCount(3);
    const { violations } = await new AxeBuilder({ page }).withRules(["definition-list", "dlitem"]).analyze();
    expect(violations).toEqual([]);
    const names = () => cube.locator("div").first().innerText();
    expect((await names()).indexOf("An")).toBeLessThan((await names()).indexOf("Bình"));
    await page.getByRole("button", { name: "Đổi vị trí A và B" }).click();
    await expect(page).toHaveURL(/a=2018EFGH02&b=2016ABCD01/);
    await expect(page.getByLabel("WCA ID người A")).toHaveValue("2018EFGH02");
    await expect.poll(async () => (await names()).indexOf("Bình") < (await names()).indexOf("An")).toBe(true);
  });

  test("ID sai, trùng ID: lỗi ngay ô sai, ô đúng giữ nguyên", async ({ page }) => {
    await compare(page);
    await page.goto("/wca/compare?a=2016ABCD01&b=2099ZZZZ99");
    await expect(page.getByText("WCA không có người nào mang ID này")).toHaveCount(1);
    await expect(page.getByLabel("WCA ID người B")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("WCA ID người A")).not.toHaveAttribute("aria-invalid", "true");
    await page.getByLabel("WCA ID người B").fill("2016ABCD01");
    await page.getByRole("button", { name: "So sánh", exact: true }).click();
    await expect(page.getByText("Hai ô đang cùng một WCA ID")).toBeVisible();
    await expect(page.getByLabel("WCA ID người B")).toBeFocused();
    await expect(page.getByLabel("WCA ID người A")).toHaveValue("2016ABCD01");
  });

  test("chữ 200% ở 320px: tên, ID và kết quả không tràn, không ghép nhầm", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await compare(page);
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; }));
    await page.goto("/wca/compare?a=2016ABCD01&b=2018EFGH02");
    await expect(page.getByText("6.25").last()).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const cut = await page.getByRole("main").locator("li, dl, section").evaluateAll(items =>
      items.filter(item => item.getClientRects().length && item.scrollWidth > item.clientWidth + 1).map(item => item.textContent!.slice(0, 80)));
    expect(cut).toEqual([]);
  });

  test("người chưa có thành tích và trang chi tiết có đường về hồ sơ", async ({ page }) => {
    await compare(page);
    await page.goto("/wca/persons/2016ABCD01");
    await expect(page.getByText("Chưa có kết quả chính thức.")).toBeVisible();
    await page.goto("/wca/persons/2016ABCD01/details");
    await page.getByRole("link", { name: "Về hồ sơ Nguyễn Văn An" }).click();
    await expect(page).toHaveURL(/\/wca\/persons\/2016ABCD01$/);
  });

  test("lịch thi theo giờ của giải dù máy ở múi giờ khác", async ({ browser }) => {
    const context = await browser.newContext({ locale: "vi-VN", timezoneId: "America/New_York", baseURL: "http://127.0.0.1:3000" });
    const page = await context.newPage();
    await competitionPage(page);
    await page.goto("/wca/competitions/HCM2026");
    await expect(page.getByText("01:30–02:30")).toBeVisible();
    await expect(page.getByText(/GMT\+7|UTC\+7/).first()).toBeVisible();
    await expect(page.getByText(/GMT-5|UTC-5|GMT−5|UTC−5/).first()).toBeVisible();
    await context.close();
  });

  test("luật, delegate, đội ngũ: trống khác với chưa tải được, phần này hỏng phần kia vẫn dùng", async ({ page }) => {
    test.slow();
    let source: unknown = { delegates: [], teams: [] };
    await mockTrpc(page, name => {
      if (name === "wca.community") return source;
      if (name === "wca.regulations") return [];
      return undefined;
    });
    await page.goto("/wca?tab=community");
    await expect(page.getByRole("heading", { name: "Delegate WCA (0)" })).toBeVisible();
    await expect(page.getByText("Không tải được dữ liệu WCA")).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Từ khóa trong luật" }).fill("khongco");
    await page.getByRole("button", { name: "Tìm", exact: true }).click();
    await expect(page.getByText("Không có điều luật nào khớp.")).toBeVisible();
    source = serverDown;
    await page.reload();
    await expect(page.getByText("Không tải được dữ liệu WCA")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("searchbox", { name: "Từ khóa trong luật" })).toBeVisible();
  });

  test("lịch sử kỷ lục giữ thứ tự ngày, tách thành tích với thời gian giữ; /records mở đúng bảng", async ({ page }) => {
    await mockTrpc(page, name => {
      if (name === "wca.exportWrHistory")
        return { steps: [{ date: "2015-01-01", value: 500, personId: "2010AAAA01", name: "Người cũ" }, { date: "2020-01-01", value: 400, personId: "2012BBBB01", name: "Người mới" }] };
      if (name === "wca.exportMeta") return { exportDate: "2026-12-25T00:00:00Z" };
      return undefined;
    });
    await page.goto("/records");
    await expect(page).toHaveURL(/\/wca\?tab=rankings/);
    await page.goto("/wca?tab=rankings&view=history");
    const items = page.getByRole("main").locator("ol > li");
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText("4.00");
    await expect(items.first()).toContainText("Kỷ lục hiện tại");
    await expect(items.last()).toContainText("Đứng 5 năm");
    await expect(page.getByText(/số liệu WCA tính đến/)).toBeVisible();
  });

  test("bảng xếp hạng: chữ 200% ở 320px vẫn đọc trọn tên và kết quả; giữ chỗ cuộn khi quay lại", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await mockTrpc(page, name => {
      if (name === "wca.exportRanking")
        return { entries: Array.from({ length: 40 }, (_, i) => ({ rank: i + 1, personId: `2016ABCD${String(i + 1).padStart(2, "0")}`, name: `Nguyễn Hoàng Phạm Trần Minh ${i + 1}`, countryIso2: "VN", best: 500 + i })) };
      if (name === "wca.person") return full("2016ABCD30", "Nguyễn Hoàng Phạm Trần Minh 30");
      return undefined;
    });
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; }));
    await page.goto("/wca?tab=rankings");
    const link = page.getByRole("link", { name: "Nguyễn Hoàng Phạm Trần Minh 30" });
    await expect(link).toBeAttached();
    const cut = await page.getByRole("main").locator("ol > li").evaluateAll(items => items.filter(item => item.scrollWidth > item.clientWidth + 1).length);
    expect(cut).toBe(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(page.getByRole("heading", { level: 1, name: /Minh 30/ })).toBeVisible();
    await page.goBack();
    await expect(link).toBeInViewport();
  });
});
