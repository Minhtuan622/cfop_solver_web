import { ApiError, ME, TIMER, chromiumOnly, digits, enableSplits, expect, focusInfo, history, mock, mouseContext, note, openTimer, pushPath, solvesOf, store, swipe, test, tick, touchContext, type Page } from "./h";

const RELAY = { "cfop-timer-relay": "relay-2-4", "cfop-timer-relay-last": "relay-2-4" };
const relayResults = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("cfop-relay-results-v1") ?? "[]") as unknown[]).length);
const onlyClock = async (page: Page, key: string, times: number) => {
  const seen: string[] = [];
  for (let i = 0; i < times; i += 1) {
    await page.keyboard.press(key);
    const at = await focusInfo(page);
    seen.push(`${at.tag}:${at.name}`);
    expect(at.tag === "BODY" || (at.inClock && at.visible) || at.tag === "HTML", `${key} lần ${i + 1} rơi vào ${at.tag} "${at.name}"`).toBe(true);
  }
  return seen;
};

for (const [width, height, touch] of [[1440, 900, false], [390, 844, true], [768, 1024, true], [844, 390, true]] as const)
  for (const surface of ["thường", "relay"] as const)
    test(`F01-1 | Tab và Shift+Tab chỉ tới phần còn nhìn thấy khi đang giải (${surface}, ${width}×${height}${touch ? " cảm ứng" : " chuột"})`, async ({ browser, browserName }) => {
      const context = touch ? await touchContext(browser, [width, height], browserName) : await mouseContext(browser, [width, height]);
      const page = await context.newPage();
      await openTimer(page, surface === "relay" ? RELAY : {});
      await expect(page.getByText(/[RUFLDB][2']? /).first()).toBeVisible();
      await tick(page, 1000);
      await page.keyboard.press("Space");
      await expect(page.locator("body")).toHaveAttribute("data-timer-focus", "true");
      const forward = await onlyClock(page, "Tab", 9);
      const back = await onlyClock(page, "Shift+Tab", 9);
      note("focus", { forward, back });
      await tick(page, 3000);
      await page.keyboard.press("Space");
      await tick(page, 500);
      expect(surface === "relay" ? await relayResults(page) : (await solvesOf(page)).length).toBe(1);
      await expect(page.locator("[inert]")).toHaveCount(0);
      await context.close();
    });

test("F01-1 | Tab chỉ tới phần nhìn thấy khi đang quan sát 15 giây", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, { "cfop-timer-inspection": "on" });
  await page.keyboard.press("Space");
  await expect(page.getByText("ESC · HỦY QUAN SÁT")).toBeVisible();
  await onlyClock(page, "Tab", 8);
  await onlyClock(page, "Shift+Tab", 8);
});

test("F01-1 | Tab chỉ tới phần nhìn thấy khi giải ở phòng thi và Thử thách ngày", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const scramble = "R2 U' F2 D B2 U2 R2 D' L2 F2 U' R' F' L D2 B' U R' F2 D'";
  await mock(page, ME, {
    "daily.today": { dateKey: "2026-12-29", weekStart: "2026-12-28", events: [] }, "daily.scramble": { dateKey: "2026-12-29", scramble },
    "daily.me": { streak: 0, bestStreak: 5, totalDays: 7, recent: [], history: [] }, "daily.leaderboard": { dateKey: "2026-12-29", period: "day", total: 0, top: [], myRank: null, scope: "all" },
    "competition.state": {
      room: { id: 1, code: "ABCD", name: "Phòng", eventId: "333", format: "ao5", status: "active", currentRound: 1, maxPlayers: 4, multiBlindCubes: 2 },
      members: [{ accountId: 701, displayName: "QA", role: "player" }], players: [{ accountId: 701, displayName: "QA", currentResult: null }], activeRound: { id: 9, sequence: 1, scramble, scrambleBundle: [scramble] },
      canStartRound: true, isHost: true, isModerator: false, isSpectator: false, roundLimit: 5, standings: [], messages: [], moderationLogs: [], integrityFlags: [], onlineSpectators: [], onlineSpectatorCount: 0,
    },
  });
  for (const path of ["/daily", "/rooms/ABCD"]) {
    await openTimer(page, {}, { path, clock: false });
    await page.keyboard.press("Space"); // quan sát
    await page.waitForTimeout(150);
    await page.keyboard.press("Space"); // giải
    await page.waitForTimeout(150);
    await onlyClock(page, "Tab", 8);
    await onlyClock(page, "Shift+Tab", 8);
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Nộp kết quả" })).toBeVisible();
    await expect(page.locator("[inert]")).toHaveCount(0);
  }
});

test("F01-2 | Space khi định focus menu Cộng đồng: chỉ dừng một lượt, không mở menu, focus không sang Bảng tin", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page);
  await page.keyboard.press("Space");
  await tick(page, 2000);
  const reached = await page.getByRole("button", { name: "Cộng đồng", includeHidden: true }).first().evaluate(node => { node.focus(); return document.activeElement === node; });
  expect(reached, "menu đang ẩn vẫn nhận focus").toBe(false);
  await page.keyboard.press("Space");
  await tick(page, 500);
  expect(await solvesOf(page)).toHaveLength(1);
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  expect((await focusInfo(page)).name).not.toContain("Bảng tin");
});

test("F01-3 | Rời trang giữa lượt thì điều hướng phục hồi đầy đủ", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install();
  await store(page, TIMER);
  await page.goto("/about");
  await pushPath(page, "/timer");
  await expect(page.locator(".cfop-digits-text")).toBeVisible();
  await page.keyboard.press("Space");
  await tick(page, 1000);
  await expect(page.locator("header[data-app-nav]")).toHaveAttribute("inert", "");
  await page.goBack();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator("[inert]")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveAttribute("data-timer-focus", /.*/);
  const menu = page.getByRole("button", { name: "Cộng đồng" }).first();
  await menu.focus();
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem").first()).toBeVisible();
  expect(await solvesOf(page)).toHaveLength(0);
});

for (const [key, result] of [["Space", "none"], ["Enter", "none"], ["KeyA", "none"], ["Escape", "DNF"]] as const)
  test(`F01-4 | Phím ${key} khi đang giải ghi đúng một lượt (${result})`, async ({ page }) => {
    await openTimer(page);
    await page.keyboard.press("Space");
    await tick(page, 12_340);
    await page.keyboard.press(key);
    await tick(page, 500);
    const solves = await solvesOf(page);
    expect(solves).toHaveLength(1);
    expect(solves[0].penalty).toBe(result);
    expect(Math.abs(solves[0].elapsedMs - 12_340)).toBeLessThanOrEqual(60);
  });

test("F01-4 | Chia giai đoạn: S và nút đánh dấu ghi mốc, không dừng; Space mới dừng", async ({ page, browserName }) => {
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab"; // Safari chỉ Tab tới nút khi giữ Option
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page);
  await enableSplits(page);
  await page.keyboard.press("Space");
  await tick(page, 2000);
  await page.keyboard.press("KeyS");
  await expect(page.getByText("Đã ghi 1/3 mốc")).toBeVisible();
  await tick(page, 3000);
  await page.keyboard.press(tab);
  if (!(await focusInfo(page)).name) await page.keyboard.press(tab); // WebKit dừng ở khung trang một nhịp
  // Safari không đưa Tab tới nút nếu chưa bật điều hướng bàn phím đầy đủ, nên đặt focus thẳng.
  if (browserName === "webkit") await page.getByRole("button", { name: "Xong F2L" }).focus();
  expect((await focusInfo(page)).name).toBe("Xong F2L");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Đã ghi 2/3 mốc")).toBeVisible();
  expect(await solvesOf(page)).toHaveLength(0);
  await tick(page, 2000);
  await page.keyboard.press("KeyS");
  await tick(page, 1000);
  await page.keyboard.press("KeyS"); // hết mốc: S không dừng đồng hồ
  await tick(page, 500);
  expect(await solvesOf(page)).toHaveLength(0);
  await page.locator(".cfop-digits-text").click(); // chuột: bỏ focus khỏi nút
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await tick(page, 1000);
  const solves = await solvesOf(page);
  expect(solves).toHaveLength(1);
  expect(solves[0].phaseSplits.map((item: any) => item.phase)).toEqual(["Cross", "F2L", "OLL", "PLL"]);
  expect(solves[0].phaseSplits.reduce((sum: number, item: any) => sum + item.elapsedMs, 0)).toBe(solves[0].elapsedMs);
});

test("F01-5 | Không bắt phím khi gõ trong hộp thoại", async ({ page }) => {
  await openTimer(page);
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  const own = page.getByRole("textbox", { name: "Scramble của bạn" });
  await own.click();
  await page.keyboard.type("R U R' S");
  await expect(own).toHaveValue("R U R' S");
  await page.getByRole("dialog").getByRole("heading").first().click();
  await page.keyboard.press("Space");
  await tick(page, 500);
  await expect(page.locator("body")).not.toHaveAttribute("data-timer-focus", /.*/);
  expect(await solvesOf(page)).toHaveLength(0);
});

test("F01-6 | Chờ → giữ → quan sát → giữ → chạy → dừng", async ({ page }) => {
  await openTimer(page, { "cfop-timer-inspection": "on", "cfop-timer-hold-ms": "550" });
  const running = page.locator("body[data-timer-focus=true]");
  await page.keyboard.down("Space"); await tick(page, 100); await page.keyboard.up("Space");
  await expect(page.getByText("ESC · HỦY QUAN SÁT")).toBeVisible();
  await tick(page, 4000);
  // Giữ chưa đủ lâu thì chưa chạy.
  await page.keyboard.down("Space"); await tick(page, 200);
  await expect(page.getByText("GIỮ THÊM…")).toBeVisible();
  await page.keyboard.up("Space"); await tick(page, 100);
  await expect(running).toHaveCount(0);
  await page.keyboard.down("Space"); await tick(page, 700); await page.keyboard.up("Space");
  await expect(running).toHaveCount(1);
  await tick(page, 9_870);
  await page.keyboard.down("Space"); await tick(page, 300); await page.keyboard.up("Space"); await tick(page, 300);
  await expect(running).toHaveCount(0);
  const solves = await solvesOf(page);
  expect(solves).toHaveLength(1);
  expect(solves[0].penalty).toBe("none");
  expect(solves[0].inspectionMs).toBeGreaterThan(4000);
});

test("F01-7 | Hủy quan sát bằng Esc không ghi lượt", async ({ page }) => {
  await openTimer(page, { "cfop-timer-inspection": "on" });
  await page.keyboard.press("Space");
  await tick(page, 3000);
  await page.keyboard.press("Escape");
  await tick(page, 500);
  await expect(page.getByText("ESC · HỦY QUAN SÁT")).toHaveCount(0);
  expect(await solvesOf(page)).toHaveLength(0);
  await expect(page.locator("[inert]")).toHaveCount(0);
});

for (const [wait, penalty] of [[14_500, "none"], [16_000, "+2"], [17_500, "DNF"]] as const)
  test(`F01-8 | Quan sát ${wait} ms thì lượt nhận ${penalty}`, async ({ page }) => {
    await openTimer(page, { "cfop-timer-inspection": "on" });
    await page.keyboard.press("Space");
    await tick(page, wait);
    await page.keyboard.press("Space");
    await tick(page, 5000);
    await page.keyboard.press("Space");
    await tick(page, 500);
    const solves = await solvesOf(page);
    expect(solves).toHaveLength(1);
    expect(solves[0].penalty).toBe(penalty);
  });

test("F01-9 | Relay: một lần dừng tạo đúng một lượt, Esc là DNF", async ({ page }) => {
  await openTimer(page, RELAY);
  await expect(page.getByText(/[RUFLDB][2']? /).first()).toBeVisible();
  await page.keyboard.press("Space"); await tick(page, 30_000); await page.keyboard.press("Space"); await tick(page, 1500);
  expect(await relayResults(page)).toBe(1);
  await page.keyboard.press("Space"); await tick(page, 3000); await page.keyboard.press("Escape"); await tick(page, 1500);
  expect(await relayResults(page)).toBe(2);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-relay-results-v1")!).map((item: any) => item.penalty))).toEqual(["DNF", "none"]);
  expect(await solvesOf(page)).toHaveLength(0);
});

test("F01-10 | Giữ phím lặp, bấm hai lần liền hay chạm khi dừng cũng chỉ một bản ghi", async ({ page }) => {
  await openTimer(page);
  await page.keyboard.press("Space"); await tick(page, 5000);
  await page.keyboard.down("Space"); await page.keyboard.down("Space"); await page.keyboard.down("Space");
  await tick(page, 400); await page.keyboard.up("Space"); await tick(page, 400);
  expect(await solvesOf(page)).toHaveLength(1);
  await expect(page.locator("body[data-timer-focus=true]")).toHaveCount(0);
});

test("F01-10 | Chạm thật: giữ, thả để chạy, chạm để dừng, đúng một lượt", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName);
  const page = await context.newPage();
  await openTimer(page);
  const box = (await page.locator(".cfop-digits-text").boundingBox())!;
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.touchscreen.tap(...at);
  await expect(page.locator("body[data-timer-focus=true]")).toHaveCount(1);
  await tick(page, 7000);
  await page.touchscreen.tap(20, 700);
  await tick(page, 500);
  await expect(page.locator("body[data-timer-focus=true]")).toHaveCount(0);
  expect(await solvesOf(page)).toHaveLength(1);
  await context.close();
});

test("F01-11 | Không tự chạy do đổi bố cục, đóng menu hay xoay máy; xoay khi đang chạy không dừng", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName);
  const page = await context.newPage();
  await openTimer(page);
  const running = page.locator("body[data-timer-focus=true]");
  await page.setViewportSize({ width: 844, height: 390 }); await tick(page, 400);
  await expect(running).toHaveCount(0);
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.keyboard.press("Escape"); await tick(page, 400);
  await expect(running).toHaveCount(0);
  await page.getByRole("combobox", { name: "Kiểu giải" }).click();
  await page.keyboard.press("Escape"); await tick(page, 400);
  await expect(running).toHaveCount(0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space"); await tick(page, 2000);
  await page.setViewportSize({ width: 390, height: 844 }); await tick(page, 2000);
  await page.setViewportSize({ width: 1024, height: 768 }); await tick(page, 2000);
  await expect(running).toHaveCount(1);
  await page.keyboard.press("Space"); await tick(page, 500);
  const solves = await solvesOf(page);
  expect(solves).toHaveLength(1);
  expect(Math.abs(solves[0].elapsedMs - 6000)).toBeLessThanOrEqual(80);
  await context.close();
});

test("F01-12 | Liên kết Bỏ qua điều hướng và menu nổi không nhận phím khi đang giải; Alt+2, Alt+Z không sửa lượt trước", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, { "cfop-solve-history-v1": history([{ ms: 9000 }]) });
  await page.keyboard.press("Space"); await tick(page, 1000);
  await expect(page.locator('a[href="#main-content"]')).toHaveAttribute("inert", "");
  await page.keyboard.press("Alt+Digit2"); await page.keyboard.press("Alt+KeyZ"); await tick(page, 300);
  const before = await solvesOf(page);
  expect(before).toHaveLength(1);
  expect(before[0].penalty).toBe("none");
  await page.keyboard.press("Space"); await tick(page, 500);
  expect(await solvesOf(page)).toHaveLength(2);
});
