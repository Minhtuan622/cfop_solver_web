import { expect, test, type Page } from "@playwright/test";

// Giữ các lỗi đã sửa ở phòng thi, sảnh và Thử thách ngày không quay lại. Dữ liệu giả, không cần cơ sở dữ liệu.

const me = { id: 1, email: "e2e@example.test", displayName: "Minh", avatarUrl: "", bio: "", goalMs: null, wcaId: null, isAdmin: false };
const scramble = "R2 U' F2 D B2 U2 R2 D' L2 F2 U' R' F' L D2 B' U R' F2 D'";
const result = (elapsedMs: number) => ({ elapsedMs, inspectionMs: 0, penalty: "none" });

function room({ everyoneSubmitted }: { everyoneSubmitted: boolean }) {
  return {
    room: { id: 1, code: "ABCD", name: "Phòng E2E", eventId: "333", format: "ao5", status: "active", currentRound: 1, maxPlayers: 4, multiBlindCubes: 2 },
    members: [{ accountId: 1, displayName: "Minh", role: "player" }, { accountId: 2, displayName: "Huy", role: "player" }],
    players: everyoneSubmitted ? [{ accountId: 1, displayName: "Minh", currentResult: result(10870) }, { accountId: 2, displayName: "Huy", currentResult: result(8120) }] : [],
    activeRound: { id: 9, sequence: 1, scramble, scrambleBundle: [scramble] },
    canStartRound: true, isHost: true, isModerator: false, isSpectator: false, roundLimit: 5,
    standings: [], messages: [], moderationLogs: [], integrityFlags: [], onlineSpectators: [], onlineSpectatorCount: 0,
  };
}

async function mockApi(page: Page, data: Record<string, unknown>, { fail = [] as string[], delayMs = 0 } = {}) {
  await page.route("**/events**", route => route.fulfill({ contentType: "text/event-stream", body: ": ok\n\n" }));
  await page.route("**/api/trpc/**", async route => {
    const paths = decodeURIComponent(new URL(route.request().url()).pathname.replace("/api/trpc/", "")).split(",");
    if (delayMs && !paths.includes("cfopAccount.me")) await new Promise(resolve => setTimeout(resolve, delayMs));
    const body = paths.map(path => fail.includes(path)
      ? { error: { json: { message: "E2E", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } }
      : { result: { data: { json: path === "cfopAccount.me" ? me : data[path] ?? null } } });
    await route.fulfill({ status: paths.some(path => fail.includes(path)) ? 207 : 200, contentType: "application/json", body: JSON.stringify(body) });
  });
}

test("cả phòng đã nộp thì có nút Lượt tiếp ngay trong thẻ kết quả", async ({ page }) => {
  await mockApi(page, { "competition.state": room({ everyoneSubmitted: true }) });
  await page.goto("/rooms/ABCD");
  await expect(page.getByText("Mọi người đã nộp.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lượt tiếp" })).toHaveCount(1);
});

test("tải danh sách phòng lỗi thì không báo là chưa có phòng", async ({ page }) => {
  await mockApi(page, {}, { fail: ["competition.listMine"] });
  await page.goto("/rooms");
  await expect(page.getByText("Không tải được danh sách phòng.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Chưa có phòng.", { exact: false })).toHaveCount(0);
});

test.describe("điện thoại xoay ngang", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test("phòng thi vẫn thấy đủ đồng hồ, không bị nút Chat đè", async ({ page }) => {
    await mockApi(page, { "competition.state": room({ everyoneSubmitted: false }) });
    await page.goto("/rooms/ABCD");
    const clock = page.getByText(/^00\.00$/).first();
    await expect(clock).toBeInViewport({ ratio: 1 });
    const chat = (await page.getByRole("button", { name: /bảng điểm/i }).boundingBox())!;
    const digits = (await clock.boundingBox())!;
    const overlaps = chat.x < digits.x + digits.width && digits.x < chat.x + chat.width && chat.y < digits.y + digits.height && digits.y < chat.y + chat.height;
    expect(overlaps).toBe(false);
  });
});

// C01: nút "Bảng điểm · Chat" từng nằm dưới thanh điều hướng, chạm vào lại về Trang chủ.
for (const [width, height] of [[320, 568], [390, 844], [480, 320], [568, 320], [640, 360], [667, 375], [844, 390]] as const) {
  test.describe(`phòng thi ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test("chạm nút Bảng điểm mở đúng bảng, không về Trang chủ", async ({ page }) => {
      await mockApi(page, { "competition.state": room({ everyoneSubmitted: false }) });
      await page.goto("/rooms/ABCD");
      const button = page.getByRole("button", { name: /bảng điểm/i });
      await expect(button).toBeVisible();
      // Tâm và bốn điểm cách mép 6px đều phải trúng chính nút này (không tự cuộn, không ép bấm).
      // Chờ thông báo nổi trượt vào chỗ; thanh điều hướng mà che thì chờ bao lâu cũng vẫn che.
      await expect.poll(() => button.evaluate(element => {
          const box = element.getBoundingClientRect();
          const describe = (node: Element | null) => (node ? `${node.tagName}.${node.getAttribute("class") ?? ""}`.slice(0, 120) : "ngoài màn hình");
          const points = [[box.width / 2, box.height / 2], [6, box.height / 2], [box.width - 6, box.height / 2], [box.width / 2, 6], [box.width / 2, box.height - 6]];
          // Tổ tiên nào biến `fixed` thành định vị theo nó thì nêu ra, để lỗi tự nói nguyên nhân.
          const anchors: string[] = [];
          for (let node = element.parentElement; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (style.transform !== "none" || style.filter !== "none" || style.contain !== "none" || style.containerType !== "normal") anchors.push(describe(node));
          }
          return points
            .map(([x, y]) => [box.left + x!, box.top + y!] as const)
            .filter(([x, y]) => !element.contains(document.elementFromPoint(x, y)))
            .map(([x, y]) => `(${Math.round(x)}, ${Math.round(y)}) / ${window.innerWidth}×${window.innerHeight}: ${describe(document.elementFromPoint(x, y))}; ${anchors.join(" | ")}`);
      })).toEqual([]);
      const box = (await button.boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.getByRole("dialog", { name: "Bảng điểm và chat" })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe("/rooms/ABCD");
    });
  });
}

test.describe("điện thoại dọc", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("Thử thách ngày không nhảy bố cục khi scramble tải xong", async ({ page }) => {
    await page.addInitScript(() => {
      const state = window as unknown as { shift: number };
      state.shift = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!entry.hadRecentInput) state.shift += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await mockApi(page, {
      "daily.today": { dateKey: "2026-12-22", weekStart: "2026-12-21", events: [] },
      "daily.scramble": { dateKey: "2026-12-22", scramble },
      "daily.me": { streak: 1, bestStreak: 1, totalDays: 1, recent: [], history: [] },
      "daily.leaderboard": { dateKey: "2026-12-22", period: "day", total: 0, top: [], myRank: null, scope: "all" },
      "groups.mine": [],
    }, { delayMs: 500 });
    await page.goto("/daily");
    await expect(page.getByText(scramble)).toBeVisible();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.1);
  });
});

const solvedDaily = {
  "daily.today": { dateKey: "2026-12-22", weekStart: "2026-12-21", events: [{ eventId: "333", mine: { elapsedMs: 10870, penalty: "none" } }] },
  "daily.scramble": { dateKey: "2026-12-22", scramble },
  "daily.me": { streak: 1, bestStreak: 1, totalDays: 1, recent: [], history: [] },
  "daily.leaderboard": { dateKey: "2026-12-22", period: "day", total: 1, top: [{ accountId: 1, displayName: "Minh", avatarUrl: null, elapsedMs: 10870, penalty: "none", days: 1, rank: 1 }], myRank: 1, scope: "all" },
  "groups.mine": [],
};

test("máy tính thấy bảng xếp hạng cạnh sân giải, không phải cuộn", async ({ page }) => {
  await mockApi(page, solvedDaily);
  await page.goto("/daily");
  await expect(page.getByRole("heading", { name: "Bảng xếp hạng hôm nay" })).toBeInViewport();
});

test.describe("điện thoại đã nộp bài", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("bảng xếp hạng tự mở", async ({ page }) => {
    await mockApi(page, solvedDaily);
    await page.goto("/daily");
    await expect(page.getByRole("button", { name: "Bảng xếp hạng hôm nay" })).toHaveAttribute("aria-expanded", "true");
  });
});

test("rooms shows a retry, without a request storm, when the account cannot load", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/trpc/**", route => {
    calls += 1;
    return route.fulfill({ status: 500, body: "x" });
  });
  await page.goto("/rooms");
  await expect(page.getByRole("main").getByRole("button", { name: /Thử lại|Try again/ })).toBeVisible();
  await page.waitForTimeout(3000);
  expect(calls).toBeLessThan(30);
  await page.getByRole("main").getByRole("button", { name: /Thử lại|Try again/ }).click();
  await expect(page.getByRole("main").getByRole("button", { name: /Thử lại|Try again/ })).toBeVisible();
});

// C02: từ 400px hàng chọn nội dung từng bị số liệu ép còn 44px.
for (const width of [280, 320, 399, 400, 412, 430, 448, 640]) {
  test.describe(`thử thách ngày rộng ${width}px`, () => {
    test.use({ viewport: { width, height: 869 }, hasTouch: true, isMobile: true });

    test("ô chọn nội dung không bị số liệu ép", async ({ page }) => {
      await mockApi(page, {
        "daily.today": { dateKey: "2026-12-22", weekStart: "2026-12-21", events: [] },
        "daily.scramble": { dateKey: "2026-12-22", scramble },
        "daily.me": { streak: 0, bestStreak: 5, totalDays: 7, recent: [], history: [] },
        "daily.leaderboard": { dateKey: "2026-12-22", period: "day", total: 0, top: [], myRank: null, scope: "all" },
        "groups.mine": [],
      });
      await page.goto("/daily");
      await expect(page.getByText(scramble)).toBeVisible();
      const picker = page.getByRole("combobox", { name: "Chọn nội dung" });
      const clipped = await picker.evaluate(element => element.scrollWidth - element.clientWidth);
      expect(clipped).toBeLessThanOrEqual(1);
    });
  });
}

test("lịch sử thi đấu phân biệt DNF, chưa đủ lượt và MBLD 0 điểm", async ({ page }) => {
  const date = "2026-12-22T00:00:00.000Z";
  const cases = [
    { name: "Ao5 DNF", eventId: "333", format: "ao5", score: null, count: 5, label: "DNF" },
    { name: "Ao5 thiếu lượt", eventId: "333", format: "ao5", score: undefined, count: 4, label: "—" },
    { name: "MBLD không điểm", eventId: "333mbf", format: "best_of_3", score: 0, count: 1, label: "0 điểm" },
  ];
  await mockApi(page, {
    "competition.playerHistory": cases.map((fixture, index) => ({
      room: { id: index + 1, name: fixture.name, eventId: fixture.eventId, format: fixture.format, updatedAt: date },
      myRank: 1, myScore: fixture.score, roundLimit: fixture.eventId === "333mbf" ? 1 : 5, joinedAt: date,
      results: Array.from({ length: fixture.count }, (_, roundIndex) => ({
        roundId: index * 10 + roundIndex + 1, accountId: 1, roundSequence: roundIndex + 1,
        elapsedMs: 10_000, inspectionMs: 0, submittedAt: date,
        penalty: fixture.score === null && (roundIndex === 1 || roundIndex === 3) ? "DNF" : "none",
        multiBlindAttempted: fixture.eventId === "333mbf" ? 4 : null,
        multiBlindSolved: fixture.eventId === "333mbf" ? 2 : null,
        multiBlindScore: fixture.eventId === "333mbf" ? 0 : null,
      })),
      standings: [{ accountId: 1, displayName: "Minh", score: fixture.score }],
    })),
  });
  await page.goto("/competition/player/1");
  for (const fixture of cases) {
    const section = page.locator("section").filter({ has: page.getByRole("heading", { name: fixture.name, exact: true }) });
    await expect(section.getByText(/Kết quả tổng/).locator("strong")).toHaveText(fixture.label);
  }
});

// C05: ở 280px lưới 12 cột của hồ sơ thi đấu từng rộng hơn thẻ.
test.describe("hồ sơ thi đấu rất hẹp", () => {
  test.use({ viewport: { width: 280, height: 653 }, hasTouch: true, isMobile: true });

  test("bảng xếp hạng phòng nằm trọn trong thẻ", async ({ page }) => {
    await mockApi(page, {
      "competition.playerHistory": [{
        room: { id: 1, code: "ABCD", name: "Phòng E2E", eventId: "333", format: "ao5", updatedAt: "2026-12-22T00:00:00.000Z" },
        myRank: 1, myScore: 10870, roundLimit: 5,
        results: [{ roundId: 1, accountId: 1, roundSequence: 1, elapsedMs: 10870, inspectionMs: 0, penalty: "none", submittedAt: "2026-12-22T00:00:00.000Z" }],
        standings: [{ accountId: 1, displayName: "Minh", score: 10870 }],
      }],
    });
    await page.goto("/competition/player/1");
    const toggle = page.getByRole("button", { name: "Bảng xếp hạng phòng" });
    await expect(toggle).toBeVisible();
    const overflow = await toggle.evaluate(element => element.getBoundingClientRect().right - element.closest("section")!.getBoundingClientRect().right);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test("Thử thách ngày ở 320px, chữ 200%: tên môn không bị cắt", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 869 });
  await mockApi(page, {
    "daily.today": { dateKey: "2026-12-29", weekStart: "2026-12-28", events: [] },
    "daily.scramble": { dateKey: "2026-12-29", scramble },
    "daily.me": { streak: 365, bestStreak: 1204, totalDays: 1310, recent: [], history: [] },
  });
  await page.goto("/daily");
  const event = page.getByRole("main").getByRole("combobox").first();
  await expect(event).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await expect.poll(() => event.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
});
