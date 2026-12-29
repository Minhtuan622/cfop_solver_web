import { chromiumOnly, enableSplits, expect, history, mock, note, openTimer, solvesOf, store, test, touchContext, tick, TIMER, type Page } from "./h";

const H = "cfop-solve-history-v1";
const seed = (list: Parameters<typeof history>[0], extra: Record<string, string> = {}) => ({ [H]: history(list), ...extra });
const penalties = async (page: Page) => (await solvesOf(page)).map(item => `${item.id.slice(0, 4)}:${item.elapsedMs}:${item.penalty}`);
const options = (page: Page) => page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
/** Làm bộ nhớ từ chối ghi lịch sử (giả lập đầy). */
const fill = (page: Page, on: boolean) => page.evaluate(block => {
  const w = window as any; w.__set ??= Storage.prototype.setItem;
  Storage.prototype.setItem = block ? function (this: Storage, key: string, value: string) { if (/history|relay-results/.test(key)) throw new DOMException("full", "QuotaExceededError"); return w.__set.call(this, key, value); } : w.__set;
}, on);

for (const [width, height] of [[390, 844], [568, 320]] as const)
  test(`T04-1 | Điện thoại ${width}×${height}: +2 → DNF → bỏ phạt đổi đúng một lượt, có tên lượt, trạng thái đang bật và Hoàn tác`, async ({ browser, browserName }) => {
    const context = await touchContext(browser, [width, height], browserName);
    const page = await context.newPage();
    await openTimer(page, seed([{ ms: 12_340 }, { ms: 12_340 }, { ms: 11_000 }]), { clock: false });
    await options(page);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/^Lượt vừa giải: 12\.34 · \d\d:\d\d$/)).toBeVisible();
    for (const [name, saved] of [["+2", "+2"], ["DNF", "DNF"], ["DNF", "none"]] as const) {
      await dialog.getByRole("button", { name, exact: true }).click();
      await expect.poll(async () => (await solvesOf(page)).map(item => item.penalty)).toEqual([saved, "none", "none"]);
      await expect(dialog.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", String(saved !== "none"));
      const said = saved === "+2" ? /Lượt 14\.34.*: \+2/ : saved === "DNF" ? /Lượt .*DNF.*: DNF/ : /Lượt 12\.34: không phạt/;
      await expect(page.locator("[data-sonner-toast]").filter({ hasText: said })).toBeVisible();
    }
    await dialog.getByRole("button", { name: "+2", exact: true }).click();
    await page.getByRole("button", { name: "Hoàn tác" }).click();
    await expect.poll(async () => (await solvesOf(page)).map(item => item.penalty)).toEqual(["none", "none", "none"]);
    await context.close();
  });

test("T04-2 | Xóa rồi hoàn tác trả lại đúng lượt, PB, Ao5, danh sách và chi tiết khớp nhau", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, seed([{ ms: 10_000 }, { ms: 12_000 }, { ms: 13_000 }, { ms: 14_000 }, { ms: 15_000 }, { ms: 16_000 }]), { clock: false });
  const stat = (label: string) => page.locator("button, div").filter({ has: page.locator("small", { hasText: new RegExp(`^${label}$`) }) }).last().locator("strong").innerText();
  const all = async () => ({ ao5: await stat("Ao5"), best: await stat("Tốt nhất"), count: await stat("Số lần") });
  const before = await all();
  note("trước", before);
  expect(before).toEqual({ ao5: "13.00", best: "10.00", count: "6" });
  await page.keyboard.press("Alt+KeyZ");
  await expect.poll(async () => (await solvesOf(page)).length).toBe(5);
  const removed = await all();
  note("sau xóa", removed);
  expect(removed).toEqual({ ao5: "14.00", best: "12.00", count: "5" });
  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await expect.poll(all).toEqual(before);
  await page.keyboard.press("Alt+Digit3");
  await expect.poll(all).toEqual({ ao5: "14.00", best: "12.00", count: "6" });
  await page.getByRole("button", { name: /Chỉnh sửa lượt DNF/ }).first().click();
  await expect(page.getByRole("dialog").getByText(/DNF.* · DNF/)).toBeVisible();
  await page.keyboard.press("Escape");
});

test("T04-3 | Hai lượt cùng thời gian: sửa một lượt không đụng lượt kia", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, seed([{ ms: 12_340 }, { ms: 12_340 }, { ms: 12_340 }]), { clock: false });
  await page.getByRole("button", { name: /^Chỉnh sửa lượt 00:12\.34/ }).nth(1).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "+2", exact: false }).first().click();
  await dialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
  await expect.poll(async () => (await solvesOf(page)).map(item => item.penalty)).toEqual(["none", "+2", "none"]);
});

test("T04-4 | Đổi phiên và đổi môn: phím tắt chỉ tác động lượt mới nhất đang hiện", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, seed([{ ms: 9_000, sessionId: "b" }, { ms: 4_000, eventId: "222" }, { ms: 12_000 }], {
    "cfop-solve-sessions-v1": JSON.stringify([{ id: "b", name: "Phiên B", eventId: "333", kind: "normal", createdAt: Date.now() }]),
  }), { clock: false });
  await page.keyboard.press("Alt+Digit2");
  await expect.poll(() => penalties(page)).toEqual(["s0:9000:none", "s1:4000:none", "s2:12000:+2"]);
  await page.getByRole("combobox", { name: "Phiên" }).first().click();
  await page.getByRole("option", { name: /Phiên B/ }).click();
  await page.keyboard.press("Alt+Digit3");
  await expect.poll(() => penalties(page)).toEqual(["s0:9000:DNF", "s1:4000:none", "s2:12000:+2"]);
  await page.getByRole("combobox", { name: "Loại khối" }).click();
  await page.getByRole("option", { name: "2×2×2", exact: true }).click();
  await page.keyboard.press("Alt+Digit2");
  await expect.poll(() => penalties(page)).toEqual(["s0:9000:DNF", "s1:4000:+2", "s2:12000:+2"]);
});

test("T04-5 | Ngoại tuyến vẫn đo, phạt, xóa và hoàn tác được", async ({ page, context }) => {
  await openTimer(page, seed([{ ms: 12_000 }]), { clock: false });
  await page.waitForTimeout(1000);
  await context.setOffline(true);
  await page.keyboard.press("Space"); await page.waitForTimeout(700); await page.keyboard.press("Space");
  await expect.poll(async () => (await solvesOf(page)).length).toBe(2);
  await page.keyboard.press("Alt+Digit2");
  await expect.poll(async () => (await solvesOf(page))[0].penalty).toBe("+2");
  await page.keyboard.press("Alt+KeyZ");
  await expect.poll(async () => (await solvesOf(page)).length).toBe(1);
  await page.getByRole("button", { name: "Hoàn tác" }).first().click();
  await expect.poll(async () => (await solvesOf(page)).length).toBe(2);
  // Đề kế tiếp vẫn có khi mất mạng.
  await expect(page.locator("[data-timer-header] p").first()).toContainText(/[RUFLDB]/);
  await context.setOffline(false);
});

test("T04-6 | Bộ nhớ đầy: giữ lượt vừa đo, thử lưu lại được, dữ liệu cũ nguyên vẹn", async ({ page }) => {
  await openTimer(page, seed([{ ms: 12_000 }]), { clock: false });
  await fill(page, true);
  await page.keyboard.press("Space"); await page.waitForTimeout(800); await page.keyboard.press("Space");
  const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Không lưu được lịch sử" });
  await expect(toast).toBeVisible();
  expect((await page.locator(".cfop-digits-text").textContent())!).not.toBe("00.00");
  expect(await solvesOf(page)).toHaveLength(1);
  await toast.getByRole("button", { name: "Thử lưu lại" }).click(); // vẫn đầy
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Không lưu được lịch sử" })).toBeVisible();
  await page.keyboard.press("Space"); await page.waitForTimeout(500); await page.keyboard.press("Space");
  await page.waitForTimeout(400);
  await fill(page, false);
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Thử lưu lại" }).first().click();
  await expect.poll(async () => (await solvesOf(page)).length).toBe(3);
  expect((await solvesOf(page)).at(-1).elapsedMs).toBe(12_000);
  // Đổi phạt khi đầy: báo lỗi, số cũ giữ nguyên.
  await fill(page, true);
  const before = await penalties(page);
  await page.keyboard.press("Alt+Digit2");
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Không lưu được lịch sử" }).first()).toBeVisible();
  expect(await penalties(page)).toEqual(before);
});

test("T04-7 | Alt+1/2/3/Z không chạy khi đang gõ hay đang mở hộp thoại", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, seed([{ ms: 12_000 }]), { clock: false });
  await options(page);
  for (const key of ["Digit1", "Digit2", "Digit3", "KeyZ"]) await page.keyboard.press(`Alt+${key}`);
  const own = page.getByRole("textbox", { name: "Scramble của bạn" });
  await own.click();
  for (const key of ["Digit1", "Digit2", "Digit3", "KeyZ"]) await page.keyboard.press(`Alt+${key}`);
  await page.waitForTimeout(300);
  expect(await penalties(page)).toEqual(["s0:12000:none"]);
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Alt+Digit2");
  await expect.poll(() => penalties(page)).toEqual(["s0:12000:+2"]);
  await page.keyboard.press("Alt+Digit1");
  await expect.poll(() => penalties(page)).toEqual(["s0:12000:none"]);
});

test("T04-8 | FMC và MBLD: phím phạt không phá cách tính riêng", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, seed([
    { ms: 28_000, eventId: "333fm", solution: "R U", moves: 28, fmc: { timeUsedMs: 1_000_000, notes: "" } },
    { ms: 600_000, eventId: "333mbf", multiBlind: { attempted: 3, solved: 2 }, multiBlindScrambles: ["R", "U", "F"] },
  ], { "cfop-timer-event": "333fm" }), { clock: false, path: "/timer" }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const before = JSON.stringify(await solvesOf(page));
  for (const key of ["Alt+Digit2", "Alt+Digit3", "Alt+KeyZ"]) await page.keyboard.press(key);
  await page.waitForTimeout(400);
  expect(JSON.stringify(await solvesOf(page))).toBe(before);
  await page.evaluate(() => localStorage.setItem("cfop-timer-event", "333mbf"));
  await page.reload(); await page.waitForTimeout(1500);
  for (const key of ["Alt+Digit2", "Alt+Digit3", "Alt+KeyZ"]) await page.keyboard.press(key);
  await page.waitForTimeout(400);
  expect(JSON.stringify(await solvesOf(page))).toBe(before);
});

test("T04-9 | Relay: nút cạnh kết quả đổi đúng lượt mới nhất; đầy bộ nhớ vẫn giữ lượt", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, { "cfop-timer-relay": "relay-2-4" }, { clock: false });
  const relay = () => page.evaluate(() => (JSON.parse(localStorage.getItem("cfop-relay-results-v1") ?? "[]") as any[]).map(item => item.penalty));
  await expect(page.locator("[data-timer-header] p")).toContainText(/[RUF]/, { timeout: 30_000 });
  await page.keyboard.press("Space"); await page.waitForTimeout(700); await page.keyboard.press("Space");
  await expect.poll(relay).toEqual(["none"]);
  await page.getByRole("button", { name: "DNF", exact: true }).click();
  await expect.poll(relay).toEqual(["DNF"]);
  await page.getByRole("button", { name: "Xóa lượt" }).click();
  await expect.poll(relay).toEqual([]);
  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await expect.poll(relay).toEqual(["DNF"]);
  await fill(page, true);
  for (let i = 0; i < 2; i += 1) {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect(page.locator("[data-timer-header] p")).toContainText(/[RUF]/, { timeout: 30_000 });
    await page.keyboard.press("Space"); await page.waitForTimeout(700); await page.keyboard.press("Space"); await page.waitForTimeout(400);
  }
  await fill(page, false);
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Thử lưu lại" }).first().click();
  await expect.poll(relay).toEqual(["none", "none", "DNF"]);
});

for (const [eventId, own] of [["sq1", "(1,0) / (3,-3) /"], ["clock", "UR3+ DR2- DL1+ UL4- U2+ R1- D5+ L0+ ALL2+ y2 U1- R2+"]] as const)
  test(`T04-10 | ${eventId}: đề tự nhập giữ nguyên định dạng và đi cùng lượt`, async ({ page }) => {
    await openTimer(page, { "cfop-timer-event": eventId }, { clock: false });
    await options(page);
    await page.getByRole("textbox", { name: "Scramble của bạn" }).fill(own);
    await page.getByRole("button", { name: "Dùng", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Space"); await page.waitForTimeout(700); await page.keyboard.press("Space");
    await expect.poll(async () => (await solvesOf(page)).length).toBe(1);
    const [solve] = await solvesOf(page);
    note("đề lưu", solve.input);
    expect(solve.input.replace(/\s/g, "")).toBe(own.replace(/\s/g, ""));
    expect(solve.eventId).toBe(eventId);
  });

test("T04-11 | Nhiều thông báo thành tích cùng lúc không che nút cần bấm trên điện thoại", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName);
  const page = await context.newPage();
  // Lượt thứ 100, PB mới, đủ mục tiêu ngày cùng rơi vào một lần dừng.
  await openTimer(page, seed(Array.from({ length: 99 }, (_, i) => ({ ms: 50_000 + i })), { "cfop-timer-daily-goal": "100", "cfop-daily-goal": "10" }), { clock: false });
  await page.keyboard.press("Space"); await page.waitForTimeout(600); await page.keyboard.press("Space");
  await expect.poll(async () => (await solvesOf(page)).length).toBe(100);
  await page.waitForTimeout(900);
  const toasts = await page.locator("[data-sonner-toast]").allInnerTexts();
  const covered: string[] = [];
  for (const button of [page.getByRole("button", { name: "Tùy chọn", exact: true }), page.getByRole("button", { name: "Tạo trường hợp mới" }), page.getByRole("navigation").getByRole("button", { name: "Thêm" }), page.getByRole("button", { name: /^Chỉnh sửa lượt/ }).first()]) {
    const ok = await button.evaluate(node => { const b = node.getBoundingClientRect(); return node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); });
    if (!ok) covered.push((await button.getAttribute("aria-label")) ?? (await button.innerText()));
  }
  note("thông báo / nút bị che", { toasts, covered });
  expect(covered).toEqual([]);
  const digits = (await page.locator(".cfop-digits-text").boundingBox())!;
  for (const box of await Promise.all((await page.locator("[data-sonner-toast]").all()).map(item => item.boundingBox())))
    if (box) expect(box.y + box.height <= digits.y || box.y >= digits.y + digits.height, "thông báo đè lên số").toBe(true);
  await context.close();
});
