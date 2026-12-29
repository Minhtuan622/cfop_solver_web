import { chromiumOnly, digits, enableSplits, expect, history, note, openTimer, solvesOf, test, tick, touchContext, type Page } from "./h";

/** Ghi mọi câu được đẩy vào vùng thông báo (role=status, aria-live) từ lúc gọi. */
const watchLive = (page: Page) => page.evaluate(() => {
  const state = window as unknown as { said: string[]; watching?: boolean }; state.said = [];
  if (state.watching) return; state.watching = true;
  const last = new Map<Element, string>();
  const live = "[role=status],[role=alert],[aria-live=polite],[aria-live=assertive]";
  document.querySelectorAll(live).forEach(node => last.set(node, node.textContent ?? ""));
  new MutationObserver(() => document.querySelectorAll(live).forEach(node => {
    if (node.closest("[inert]")) return;
    const text = (node.textContent ?? "").trim();
    if (last.get(node) === text) return;
    last.set(node, text);
    if (text) state.said.push(text);
  })).observe(document.body, { subtree: true, childList: true, characterData: true });
});
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);

for (const [width, height] of [[390, 844], [1440, 900]] as const)
  test(`T02-1 | Số chạy không nằm trong vùng đọc liên tục, 3 giây chỉ có câu trạng thái (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openTimer(page);
    await watchLive(page);
    await page.keyboard.press("Space");
    await tick(page, 3000);
    const place = await page.locator(".cfop-digits-text").evaluate(node => ({ timer: Boolean(node.closest("[role=timer]")), live: Boolean(node.closest("[aria-live=polite],[aria-live=assertive],[role=status],[role=alert]")) }));
    expect(place).toEqual({ timer: true, live: false });
    const list = await said(page);
    note("câu được đọc trong 3 giây chạy", list);
    expect(list.length).toBeLessThanOrEqual(2);
    expect(list.join(" ")).not.toMatch(/\d\.\d/);
  });

test("T02-2 | Kết quả cuối được thông báo đúng một lần, kèm phạt nếu có", async ({ page }) => {
  await openTimer(page, { "cfop-solve-history-v1": history([{ ms: 5000 }]) });
  await watchLive(page);
  await page.keyboard.press("Space"); await tick(page, 12_340); await page.keyboard.press("Space"); await tick(page, 1500);
  let list = await said(page);
  note("sau lượt thường", list);
  expect(list.filter(text => text.includes("Đã dừng: 12.3"))).toHaveLength(1);
  await watchLive(page);
  await page.keyboard.press("Space"); await tick(page, 4000); await page.keyboard.press("Escape"); await tick(page, 1500);
  list = await said(page);
  note("sau lượt DNF", list);
  expect(list.filter(text => /Đã dừng: .* · DNF/.test(text))).toHaveLength(1);
});

for (const voice of ["on", "off"])
  test(`T02-3 | Mốc quan sát 8 và 12 giây theo thiết lập, không đọc trùng với giọng nói (giọng ${voice})`, async ({ page }) => {
    await page.addInitScript(() => {
      const state = window as unknown as { spoken: string[] }; state.spoken = [];
      Object.defineProperty(window, "speechSynthesis", { value: { cancel() {}, speak(item: { text: string }) { state.spoken.push(item.text); }, getVoices: () => [], addEventListener() {}, removeEventListener() {} } });
      (window as any).SpeechSynthesisUtterance = class { text: string; constructor(text: string) { this.text = text; } };
    });
    await openTimer(page, { "cfop-timer-inspection": "on", "cfop-inspection-voice": voice });
    await watchLive(page);
    await page.keyboard.press("Space");
    for (let i = 0; i < 17; i += 1) await tick(page, 1000);
    const list = await said(page);
    const spoken = await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);
    note("vùng đọc / giọng nói", { list, spoken });
    expect(list.filter(text => text === "Tám giây")).toHaveLength(voice === "on" ? 0 : 1);
    expect(list.filter(text => text === "Mười hai giây")).toHaveLength(voice === "on" ? 0 : 1);
    expect(spoken.length > 0).toBe(voice === "on");
    expect(list.some(text => text.includes("+2"))).toBe(true);
    expect(list.length).toBeLessThanOrEqual(6);
  });

test("T02-4 | Đồng hồ có tên và hướng dẫn cho chạm, phím", async ({ page }) => {
  await openTimer(page);
  const group = page.getByRole("group", { name: "Đồng hồ bấm giờ" });
  await expect(group).toHaveCount(1);
  const help = await group.evaluate(node => document.getElementById(node.getAttribute("aria-describedby") ?? "")?.textContent ?? "");
  note("hướng dẫn", help);
  expect(help).toMatch(/phím cách/i);
  expect(help).toMatch(/[Cc]hạm/);
});

test("T02-5 | Ẩn thời gian khi chạy: số không lộ trong cây trợ năng lẫn vùng đọc", async ({ page }) => {
  await openTimer(page, { "cfop-hide-running-time": "on" });
  await watchLive(page);
  await page.keyboard.press("Space"); await tick(page, 5000);
  expect((await digits(page)).text).toBe("Đang giải…");
  const readable = await page.locator("section[role=group]").evaluate(node => node.textContent ?? "");
  expect(readable).not.toMatch(/\d\d?\.\d/);
  expect((await said(page)).join(" ")).not.toMatch(/\d\.\d/);
  await page.keyboard.press("Space"); await tick(page, 1000);
  expect((await said(page)).filter(text => /Đã dừng/.test(text))).toHaveLength(1);
});

test("T02-6 | Tắt âm thì không phát tiếng, tắt rung thì không rung", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName);
  const page = await context.newPage();
  await page.addInitScript(() => {
    const state = window as unknown as { beeps: number; buzz: number }; state.beeps = 0; state.buzz = 0;
    const proto = (window as any).OscillatorNode?.prototype; const start = proto?.start;
    if (start) proto.start = function (...args: unknown[]) { state.beeps += 1; return start.apply(this, args); };
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: () => { state.buzz += 1; return true; } });
  });
  await openTimer(page, { "cfop-timer-inspection": "on", "cfop-inspection-sound": "off", "cfop-timer-haptics": "off" });
  const clock = page.locator("section[role=group]"); const at = (await clock.boundingBox())!; const spot = [at.x + at.width / 2, at.y + at.height - 30] as const;
  await page.touchscreen.tap(...spot); await tick(page, 100); await expect(page.locator("body")).toHaveAttribute("data-timer-focus", /.*/);
  for (let i = 0; i < 13; i += 1) await tick(page, 1000);
  await page.touchscreen.tap(...spot); await tick(page, 2000); await page.touchscreen.tap(...spot); await tick(page, 500);
  expect(await page.evaluate(() => { const s = window as unknown as { beeps: number; buzz: number }; return [s.beeps, s.buzz]; })).toEqual([0, 0]);
  expect(await solvesOf(page)).toHaveLength(1);
  await context.close();
});

test("T02-7 | Bịt mắt: không có quan sát, màn đo không để lộ đề", async ({ page }) => {
  await openTimer(page, { "cfop-timer-event": "333bf", "cfop-timer-inspection": "on" });
  await page.keyboard.press("Space"); await tick(page, 2000);
  await expect(page.locator("body")).toHaveAttribute("data-timer-focus", "true");
  await expect(page.locator("[data-timer-header]")).toHaveCount(0);
  await page.keyboard.press("Space"); await tick(page, 500);
  expect(await solvesOf(page)).toHaveLength(1);
});

test("T02-8 | Duyệt bằng Tab qua mọi điều khiển, bấm Enter/Space trên nút không vô tình bật đồng hồ", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page, { "cfop-solve-history-v1": history([{ ms: 9000 }, { ms: 8000 }]) });
  const names: string[] = [];
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press("Tab");
    names.push(await page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || "").trim().slice(0, 30)));
    await expect(page.locator("body")).not.toHaveAttribute("data-timer-focus", /.*/);
  }
  note("đích Tab", names);
  const options = page.getByRole("button", { name: "Tùy chọn", exact: true });
  await options.focus(); await page.keyboard.press("Space"); await tick(page, 300);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape"); await tick(page, 300);
  await expect(options).toBeFocused();
  await expect(page.locator("body")).not.toHaveAttribute("data-timer-focus", /.*/);
  expect(await solvesOf(page)).toHaveLength(2);
});

test("T02-9 | Đánh dấu giai đoạn và lỗi lưu có câu thông báo ngắn", async ({ page }) => {
  await openTimer(page);
  await enableSplits(page);
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await watchLive(page);
  await page.keyboard.press("Space"); await tick(page, 2000); await page.keyboard.press("KeyS"); await tick(page, 2000);
  await page.keyboard.press("Space"); await tick(page, 1500);
  const list = await said(page);
  note("câu đọc", list);
  expect(list.some(text => text.includes("Đã ghi 1/3 mốc"))).toBe(true);
  expect(list.some(text => text.includes("Không lưu được lịch sử"))).toBe(true);
});
