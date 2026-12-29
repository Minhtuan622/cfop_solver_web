import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/** W01–W05: bảng trực tiếp, trình chiếu, lịch giải, xếp hạng và so sánh WCA trên màn hẹp và thấp. */

const LONG_COMPETITION = "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026";
const LONG_NAME = "Nguyễn Hoàng Phạm Trần Minh Anh Bảo Châu Tôn Nữ Công Tằng";
const UNBROKEN_NAME = "Nguyenhoangphamtranminhanhbaochautonnucongtang";

const attempts = ["1:02.34", "9.12", "DNF", "8.50", "9.90"].map((text, i) => ({ text, mark: i === 1 ? "best" : i === 2 ? "worst" : null }));
const liveRows = Array.from({ length: 21 }, (_, i) => ({
  position: i + 1,
  name: i === 0 ? LONG_NAME : `Người thi số ${i + 1}`,
  wcaId: `2020TEST${String(i + 1).padStart(2, "0")}`,
  countryIso2: "VN",
  attempts,
  average: "1:02.34",
  best: "9.12",
  singleRecord: i === 0 ? "NR" : null,
  averageRecord: null,
  advancing: i < 8,
  advancingQuestionable: false,
}));

const person = (wcaId: string, name: string) => ({
  wcaId, name, countryIso2: "VN", countryName: "Vietnam", avatarUrl: null, competitionCount: 18,
  medals: { gold: 4, silver: 3, bronze: 2, total: 9 }, records: { total: 2 },
});

function today(offset = 0) {
  return new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
}

const responses: Record<string, unknown> = {
  "cfopAccount.me": null,
  "wca.liveCompetition": {
    id: "HCM2026", name: LONG_COMPETITION, timezone: "Asia/Ho_Chi_Minh",
    rounds: [{ id: "r1", eventId: "333", eventName: "3x3x3", number: 1, status: "live", startsAt: "2026-12-23T02:00:00Z" }],
  },
  "wca.liveRound": { roundId: "r1", attemptCount: 5, sortBy: "average", rows: liveRows, updatedAt: "2026-12-23T02:10:00Z" },
  "wca.countries": [{ iso2: "VN", name: "Vietnam", continentId: "_Asia" }],
  "wca.competitions": [{
    id: "Live2026", name: "Live Open 2026", status: "approved", startDate: today(-1), endDate: today(1), cityName: "Hà Nội",
    countryIso2: "VN", countryName: "Vietnam", venueName: "[Nhà thi đấu](https://example.org)", eventIds: ["333", "222"],
    latitude: 21, longitude: 105.8,
  }],
  "wca.exportMeta": { exportDate: "2026-12-25T00:00:00Z" },
  "wca.exportRanking": { entries: [{ rank: 1, personId: "2016ABCD01", name: UNBROKEN_NAME, countryIso2: "VN", best: 500 }] },
  "wca.recordDetail": {
    competition: { id: "HCM2026", name: LONG_COMPETITION, city: "Hồ Chí Minh", countryIso2: "VN", startDate: "2026-12-20" },
    roundTypeId: "f", recordTag: "NR", attempts: [{ n: 1, value: 500, counts: true, scramble: null }], scrambleStatus: "none", groups: [],
  },
  "wca.compare": {
    a: person("2016ABCD01", LONG_NAME),
    b: person("2018EFGH02", "Trần Thị Bình"),
    events: ["333", "222", "444"].map(eventId => ({ eventId, single: { a: 625, b: 710 }, average: { a: 790, b: 790 } })),
    headToHead: {
      rounds: 1, aWins: 1, bWins: 0, ties: 0, competitions: 1,
      byEvent: [{ eventId: "333", rounds: 1, aWins: 1, bWins: 0 }],
      recent: [{ competitionId: "HCM2026", eventId: "333", roundTypeId: "f", aPos: 2, bPos: 5 }],
    },
  },
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/trpc/**", async route => {
    const names = decodeURIComponent(new URL(route.request().url()).pathname.replace(/^.*\/api\/trpc\//, "")).split(",");
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        names.map(name =>
          name in responses
            ? { result: { data: { json: responses[name] } } }
            : { error: { json: { message: "x", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } }
        )
      ),
    });
  });
});

/** Tâm phần tử nhận đúng cú bấm, không bị lớp khác che. */
async function centerHits(target: Locator) {
  return target.evaluate(node => {
    const box = node.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return hit !== null && node.contains(hit);
  });
}

const exitButton = (page: Page) => page.getByRole("button", { name: "Thoát toàn màn hình" });

for (const width of [320, 390, 639]) {
  test(`WCA Live ${width}px: mở từng lượt bằng bàn phím, Esc về đúng hàng`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/wca/live/HCM2026");
    const rows = page.locator("tbody").getByRole("button");
    await expect(rows).toHaveCount(21);
    const second = page.getByRole("button", { name: "Xem lượt của Người thi số 2, hạng 2" });
    expect((await second.boundingBox())!.height).toBeGreaterThanOrEqual(43);
    await rows.first().focus();
    await page.keyboard.press("Tab");
    await expect(second).toBeFocused();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "Người thi số 2" });
    await expect(sheet.getByText("Lượt 5", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(second).toBeFocused();
    await page.keyboard.press("Space");
    await expect(sheet).toBeVisible();
  });
}

test("WCA Live từ 640px hiện sẵn các lượt, không thêm nút trong bảng", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 844 });
  await page.goto("/wca/live/HCM2026");
  await expect(page.locator("tbody tr")).toHaveCount(21);
  await expect(page.locator("tbody").getByRole("button")).toHaveCount(0);
  await expect(page.locator("tbody tr").first().getByText("8.50")).toBeVisible();
});

for (const [width, height] of [[320, 568], [390, 844], [568, 320], [640, 360], [768, 1024], [844, 390], [1280, 720], [1920, 1080]] as const) {
  test(`Bảng trình chiếu ${width}×${height}: đọc được, không chồng nút thoát`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/wca/live/HCM2026?tv=1");
    const board = page.getByRole("dialog").locator("tbody");
    await expect(board.locator("tr").first()).toBeVisible();
    await expect(exitButton(page)).toBeFocused();
    expect(await centerHits(exitButton(page))).toBe(true);

    const measured = await board.evaluate(body => {
      const row = body.querySelector("tr")!;
      const name = row.children[1] as HTMLElement;
      const zoom = Number.parseFloat(getComputedStyle(body.closest("table")!).getPropertyValue("zoom")) || 1;
      const frame = body.closest("table")!.parentElement!.getBoundingClientRect();
      const rows = [...body.querySelectorAll("tr")].map(item => item.getBoundingClientRect());
      return {
        font: Number.parseFloat(getComputedStyle(name).fontSize),
        zoom,
        rank: row.children[0]!.textContent,
        rowHeight: rows[0]!.height,
        lastBottom: rows.at(-1)!.bottom,
        frameBottom: frame.bottom,
        right: rows[0]!.right,
      };
    });
    // Trình duyệt có thể trả cỡ chữ đã nhân zoom hoặc chưa; hàng cao ít nhất 30px là đủ cho chữ 14px ở cả hai cách.
    expect(measured.font).toBeGreaterThanOrEqual(14);
    expect(measured.rowHeight).toBeGreaterThanOrEqual(29);
    expect(measured.rank).toBe("1");
    expect(measured.lastBottom).toBeLessThanOrEqual(measured.frameBottom + 1);
    expect(measured.right).toBeLessThanOrEqual(width + 1);
  });
}

test("Trình chiếu màn hẹp: mở người đầu thấy đủ tên và từng lượt, Esc hai lần mới thoát", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/wca/live/HCM2026?tv=1");
  await page.getByRole("button", { name: `Xem lượt của ${LONG_NAME}, hạng 1` }).click();
  const sheet = page.getByRole("dialog", { name: LONG_NAME });
  await expect(sheet.getByText("Kỷ lục quốc gia")).toBeVisible();
  await expect(page.getByRole("heading", { name: LONG_NAME })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(exitButton(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(exitButton(page)).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("Toàn màn hình giữ Tab bên trong bảng, thoát thì về nút đã mở", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/wca/live/HCM2026");
  const enter = page.getByRole("button", { name: "Toàn màn hình" });
  await enter.click();
  await expect(exitButton(page)).toBeFocused();
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  }
  await page.getByRole("button", { name: "Tạm dừng lật trang" }).click();
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page.getByRole("dialog").getByText(LONG_NAME)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(enter).toBeFocused();
});

test("Lịch giải trên điện thoại: đổi mục và lọc là hai nút tên khác nhau, nút Trực tiếp bấm riêng được", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/wca");
  const main = page.getByRole("main");
  await expect(main.getByRole("button", { name: "Tùy chọn", exact: true })).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Bộ lọc lịch giải" })).toBeVisible();
  const live = main.getByRole("link", { name: "Kết quả trực tiếp" }).first();
  await live.scrollIntoViewIfNeeded();
  expect(await centerHits(live)).toBe(true);
  await main.getByRole("button", { name: "Đổi mục WCA: Lịch giải" }).click();
  await page.getByRole("radio", { name: "Bảng xếp hạng" }).click();
  await expect(page).toHaveURL(/tab=rankings/);
  await expect(main.getByRole("button", { name: "Đổi mục WCA: Bảng xếp hạng" })).toBeVisible();
});

test("Hộp kỷ lục 320px hiện trọn tên dài không khoảng trắng; xem hồ sơ rồi quay lại vẫn giữ bộ lọc", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/wca?tab=rankings");
  await page.getByRole("combobox", { name: "Loại kết quả" }).click();
  await page.getByRole("option").nth(1).click();
  const type = await page.getByRole("combobox", { name: "Loại kết quả" }).textContent();
  await page.getByRole("button", { name: "Xem chi tiết 5.00" }).click();
  const link = page.getByRole("dialog").getByRole("link", { name: UNBROKEN_NAME });
  await expect(link).toBeVisible();
  const clipped = await link.evaluate(node => {
    const holder = node.parentElement!;
    return [...node.getClientRects()].some(rect => rect.right > holder.getBoundingClientRect().right + 1);
  });
  expect(clipped).toBe(false);
  await link.click();
  await expect(page).toHaveURL(/\/wca\/persons\/2016ABCD01/);
  await expect(page.getByRole("heading", { level: 1, name: "Hồ sơ WCA" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/tab=rankings/);
  await expect(page.getByRole("combobox", { name: "Loại kết quả" })).toHaveText(type!);
});

test("Mạng chậm, bấm Quay lại khi trang hồ sơ chưa mở xong thì hộp kỷ lục không còn che danh sách", async ({ page }) => {
  await page.route("**/WcaPersonPage*", async route => {
    await new Promise(resolve => setTimeout(resolve, 4_000));
    await route.continue().catch(() => undefined);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/wca?tab=rankings");
  await page.getByRole("button", { name: "Xem chi tiết 5.00" }).click();
  await page.getByRole("dialog").getByRole("link", { name: UNBROKEN_NAME }).click();
  await expect(page).toHaveURL(/\/wca\/persons\/2016ABCD01/);
  await page.goBack();
  await expect(page.getByRole("combobox", { name: "Loại kết quả" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("So sánh hai người ở 320px: danh sách định nghĩa hợp lệ, không tràn ngang, mỗi môn có tên hai bên", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/wca/compare?a=2016ABCD01&b=2018EFGH02");
  await expect(page.getByRole("heading", { name: "Đối đầu trực tiếp" })).toBeVisible();
  const result = await new AxeBuilder({ page }).withRules(["definition-list", "dlitem"]).analyze();
  expect(result.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByRole("listitem").filter({ hasText: "7.10" }).filter({ hasText: "Trần Bình" })).toHaveCount(3);
});

test("So sánh trên máy tính: hàng tên hai người còn thấy khi cuộn bảng", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/wca/compare?a=2016ABCD01&b=2018EFGH02");
  const lastRow = page.getByRole("rowheader").last();
  await lastRow.scrollIntoViewIfNeeded();
  await expect(page.getByRole("columnheader").filter({ hasText: "Trần Bình" }).first()).toBeInViewport();
});
