import { ME, chromiumOnly, digits, enableSplits, expect, mock, mouseContext, note, openTimer, setFont, solvesOf, test, tick, touchContext, type Page } from "./h";

const STYLES = ["paper", "clean", "neon", "candy", "stackmat", "brutal", "sketch", "pixel", "blueprint", "editorial", "clay", "glass", "ios", "android", "win11", "macos", "winxp", "win95", "ubuntu", "kde"];
const SIZES = [[320, 568, 1], [390, 844, 1], [568, 320, 1], [844, 390, 1], [768, 1024, 1], [1024, 768, 1], [1440, 900, 0], [1920, 1080, 0]] as const;
const fits = async (page: Page, where: string) => {
  const box = await digits(page);
  expect(box.left, `${where} "${box.text}" tràn trái`).toBeGreaterThanOrEqual(1);
  expect(box.right, `${where} "${box.text}" tràn phải`).toBeLessThanOrEqual(box.w - 1);
  expect(box.top, `${where} "${box.text}" tràn trên`).toBeGreaterThanOrEqual(-1);
  expect(box.bottom, `${where} "${box.text}" tràn dưới`).toBeLessThanOrEqual(box.h + 1);
  expect(box.lines, `${where} xuống dòng`).toBe(1);
  return Math.round((box.right - box.left) * 10) / 10;
};
const STAGES = [[59_990, "59.9"], [60_000, "01:0"], [599_990, "09:59"], [600_000, "10:0"], [6_000_000, "100:0"], [60_000_000, "1000:0"]] as const;

for (const style of STYLES)
  test(`T01-1 | ${style}: mọi ký tự nằm trong vùng an toàn từ 00.00 tới 1000:00, 8 kích thước`, async ({ browser, browserName }) => {
    test.setTimeout(240_000);
    const table: Record<string, number[]> = {};
    for (const touch of [1, 0]) {
      const sizes = SIZES.filter(size => size[2] === touch);
      const context = touch ? await touchContext(browser, [sizes[0]![0], sizes[0]![1]], browserName) : await mouseContext(browser, [sizes[0]![0], sizes[0]![1]]);
      const page = await context.newPage();
      await openTimer(page, { "cfop-ui-style": style, "cfop-timer-pace": "off" });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const sweep = async (label: string) => {
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(150); await tick(page, 60);
          (table[`${width}×${height}`] ??= []).push(await fits(page, `${label} ${width}×${height}`));
        }
      };
      await sweep("chờ");
      await page.keyboard.press("Space");
      let now = 0;
      for (const [ms, text] of STAGES) {
        await page.clock.fastForward(Math.max(20, ms - now)); now = Math.max(ms, now + 20);
        await tick(page, 40); now += 40;
        await sweep(text); now += 60 * sizes.length;
      }
      await page.keyboard.press("Space"); await tick(page, 600);
      await sweep("đã dừng");
      expect(await solvesOf(page)).toHaveLength(1);
      await context.close();
    }
    note("bề ngang số (px): chờ, 59.99, 1:00, 9:59, 10:00, 100:00, 1000:00, dừng", table);
  });

for (const [height, touch] of [[844, true], [900, false]] as const)
  test(`T01-2 | paper quét từng 1px ${touch ? "280–480 cảm ứng" : "768–1440 chuột (bước 4)"} sau phút đầu`, async ({ browser, browserName }) => {
    test.setTimeout(240_000);
    const context = touch ? await touchContext(browser, [280, height], browserName) : await mouseContext(browser, [768, height]);
    const page = await context.newPage();
    await openTimer(page, { "cfop-timer-pace": "off" });
    await page.keyboard.press("Space");
    await page.clock.fastForward(62_710); await tick(page, 60);
    const bad: string[] = [];
    let narrow = 9999;
    for (let width = touch ? 280 : 768; width <= (touch ? 480 : 1440); width += touch ? 1 : 4) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(browserName === "webkit" ? 60 : 20); await tick(page, 40);
      const box = await digits(page);
      narrow = Math.min(narrow, box.left, box.w - box.right);
      if (box.left < 0 || box.right > box.w) bad.push(`${width}: ${box.left.toFixed(1)}…${box.right.toFixed(1)}`);
    }
    note("khoảng thở nhỏ nhất mỗi bên (px)", narrow);
    expect(bad).toEqual([]);
    await context.close();
  });

test("T01-3 | Dưới một phút số vẫn đủ lớn", async ({ browser, browserName }) => {
  const sizes: Record<string, number> = {};
  for (const [width, height] of [[320, 568], [390, 844], [844, 390]] as const) {
    const context = await touchContext(browser, [width, height], browserName);
    const page = await context.newPage();
    await openTimer(page);
    await page.keyboard.press("Space"); await tick(page, 12_340);
    const box = await digits(page);
    sizes[`${width}×${height}`] = box.font;
    expect(box.font).toBeGreaterThanOrEqual(72);
    await context.close();
  }
  note("cỡ chữ (px)", sizes);
});

test("T01-4 | Chữ gốc 200%, đang giữ và quan sát vẫn vừa khung", async ({ browser, browserName }) => {
  for (const [width, height] of [[320, 568], [390, 844], [568, 320]] as const) {
    const context = await touchContext(browser, [width, height], browserName);
    const page = await context.newPage();
    await openTimer(page, { "cfop-timer-inspection": "on", "cfop-timer-hold-ms": "550" });
    await setFont(page, 200); await tick(page, 100);
    await page.locator(".cfop-digits-text").evaluate(node => node.scrollIntoView({ block: "center" }));
    const frame = await page.locator(".cfop-digits-text").evaluate(node => { const box = node.getBoundingClientRect(); for (let el = node.parentElement; el; el = el.parentElement) if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) { const r = el.getBoundingClientRect(); return { số: [box.top, box.bottom], khung: [r.top, r.bottom] }; } return { số: [box.top, box.bottom], khung: null }; });
    note(`chờ 200% ${width}×${height}`, frame);
    await fits(page, `chờ 200% ${width}`);
    await page.keyboard.press("Space"); await tick(page, 1000);
    await fits(page, `quan sát 200% ${width}`);
    await page.keyboard.down("Space"); await tick(page, 700); await fits(page, `đang giữ 200% ${width}`);
    await page.keyboard.up("Space");
    await page.clock.fastForward(3_700_000); await tick(page, 60);
    await fits(page, `61 phút 200% ${width}`);
    await context.close();
  }
});

test("T01-5 | Tách giai đoạn: số và nút đánh dấu cùng vừa màn khi quá một phút", async ({ browser, browserName }) => {
  for (const [width, height] of [[320, 568], [390, 844], [568, 320]] as const) {
    const context = await touchContext(browser, [width, height], browserName);
    const page = await context.newPage();
    await openTimer(page);
    await enableSplits(page);
    await page.keyboard.press("Space");
    await page.clock.fastForward(700_000); await tick(page, 60);
    await fits(page, `tách giai đoạn ${width}×${height}`);
    for (const name of ["Xong Cross", "Bỏ mốc"]) {
      const box = (await page.getByRole("button", { name }).boundingBox())!;
      expect(box.y + box.height, `${name} ${width}×${height}`).toBeLessThanOrEqual(height);
      expect(box.y).toBeGreaterThanOrEqual(0);
    }
    await context.close();
  }
});

test("T01-6 | Bật pace, relay, Thử thách ngày, phòng thi: số quá phút vẫn vừa", async ({ browser, browserName }) => {
  const scramble = "R2 U' F2 D B2 U2 R2 D' L2 F2 U' R' F' L D2 B' U R' F2 D'";
  const history = JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, eventId: "333", input: "R U", inputKind: "scramble", inspectionMs: 0, moves: 0, solution: "", note: "", tags: [], phaseSplits: [], source: "manual", penalty: "none", createdAt: 1_790_000_000_000 - i * 1000, elapsedMs: 70_000 + i })));
  for (const [name, path, values] of [["pace", "/timer", { "cfop-timer-pace": "on", "cfop-solve-history-v1": history }], ["relay", "/timer", { "cfop-timer-relay": "relay-2-4" }], ["daily", "/daily", {}], ["phòng", "/rooms/ABCD", {}]] as const)
    for (const [width, height] of [[320, 568], [568, 320], [1440, 900]] as const) {
      const context = width < 1000 ? await touchContext(browser, [width, height], browserName) : await mouseContext(browser, [width, height]);
      const page = await context.newPage();
      if (name === "daily" || name === "phòng") await mock(page, ME, {
        "daily.today": { dateKey: "2026-12-29", weekStart: "2026-12-28", events: [] }, "daily.scramble": { dateKey: "2026-12-29", scramble },
        "daily.me": { streak: 0, bestStreak: 5, totalDays: 7, recent: [], history: [] }, "daily.leaderboard": { dateKey: "2026-12-29", period: "day", total: 0, top: [], myRank: null, scope: "all" },
        "competition.state": { room: { id: 1, code: "ABCD", name: "Phòng", eventId: "333", format: "ao5", status: "active", currentRound: 1, maxPlayers: 4, multiBlindCubes: 2 }, members: [{ accountId: 701, displayName: "QA", role: "player" }], players: [], activeRound: { id: 9, sequence: 1, scramble, scrambleBundle: [scramble] }, canStartRound: true, isHost: true, isModerator: false, isSpectator: false, roundLimit: 5, standings: [], messages: [], moderationLogs: [], integrityFlags: [], onlineSpectators: [], onlineSpectatorCount: 0 },
      });
      await openTimer(page, values, { path });
      if (name === "relay") await expect(page.getByText(/[RUFLDB][2']? /).first()).toBeVisible();
      await page.keyboard.press("Space"); await tick(page, 200);
      if (path !== "/timer") { await page.keyboard.press("Space"); await tick(page, 100); }
      await page.clock.fastForward(754_000); await tick(page, 60);
      expect((await digits(page)).text).toContain("12:3");
      await fits(page, `${name} ${width}×${height}`);
      await page.keyboard.press("Space"); await tick(page, 300);
      await context.close();
    }
});

test("T01-7 | Kết quả lưu, số lượt và thống kê đúng thời gian đã đo", async ({ page }) => {
  await openTimer(page);
  const planned = [9_870, 62_710, 599_990, 12_000, 6_001_230];
  for (const ms of planned) {
    await page.keyboard.press("Space");
    await page.clock.fastForward(ms); 
    await page.keyboard.press("Space"); await tick(page, 700);
    await expect(page.locator("body[data-timer-focus=true]")).toHaveCount(0);
  }
  const saved = (await solvesOf(page)).map(item => item.elapsedMs).reverse();
  note("đo / lưu (ms)", { planned, saved });
  expect(saved).toHaveLength(planned.length);
  saved.forEach((ms, index) => expect(Math.abs(ms - planned[index]!)).toBeLessThanOrEqual(5));
});

test("T01-8 | Đo lại sau khi đổi kiểu, đổi cỡ chữ và xoay khi đang chạy", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName);
  const page = await context.newPage();
  await openTimer(page);
  await page.keyboard.press("Space"); await page.clock.fastForward(665_000); await tick(page, 60);
  await fits(page, "đầu");
  for (const step of [() => setFont(page, 150), () => page.setViewportSize({ width: 320, height: 568 }), () => page.setViewportSize({ width: 844, height: 390 }), () => page.evaluate(() => { document.documentElement.dataset.uiStyle = "editorial"; }), () => setFont(page, 100), () => page.setViewportSize({ width: 390, height: 844 })]) {
    await step(); await tick(page, 100);
    await fits(page, String(step));
  }
  await context.close();
});

test("T01-9 | Không đo lại DOM theo từng phần trăm giây", async ({ page }) => {
  await openTimer(page);
  await page.evaluate(() => {
    const state = window as unknown as { probes: number }; state.probes = 0;
    new MutationObserver(records => records.forEach(record => { if (Array.from(record.addedNodes).some(node => node instanceof HTMLElement && node.matches(".cfop-digits-text"))) state.probes += 1; }))
      .observe(document.querySelector("[role=timer]")!, { childList: true, subtree: false });
  });
  await page.keyboard.press("Space"); await tick(page, 5000);
  const probes = await page.evaluate(() => (window as unknown as { probes: number }).probes);
  note("số lần dựng chuỗi mẫu trong 5 giây chạy", probes);
  expect(probes).toBeLessThanOrEqual(6);
});
