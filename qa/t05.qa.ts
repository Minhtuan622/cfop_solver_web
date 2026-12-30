import { expect, note, openTimer, solvesOf, test, type Page } from "./h";

type Fake = { fail?: string; hang?: boolean; name?: string };
/** GAN Timer giả ở tầng Web Bluetooth: `window.gan` điều khiển số và rớt kết nối. */
async function bluetooth(page: Page, fake: Fake) {
  await page.addInitScript(({ fail, hang, name }) => {
    const target = new EventTarget();
    const w = window as any;
    w.gan = { ms: 0, last: [0, 0, 0], drop: () => target.dispatchEvent(new Event("gattserverdisconnected")), stop(ms: number) { this.last = [ms, this.last[0], this.last[1]]; this.ms = ms; } };
    const bytes = (ms: number) => [Math.floor(ms / 60000), Math.floor((ms % 60000) / 1000), ms % 1000 & 255, (ms % 1000) >> 8];
    const tag = (kind: string, value: object) => Object.assign(value, { [Symbol.toStringTag]: kind });
    const characteristic = tag("BluetoothRemoteGATTCharacteristic", { readValue: () => new Promise(resolve => setTimeout(() => resolve({ buffer: new Uint8Array([...bytes(w.gan.ms), ...w.gan.last.flatMap(bytes)]).buffer }), 30)) });
    const service = tag("BluetoothRemoteGATTService", { getCharacteristic: async () => characteristic });
    const device: any = Object.assign(target, { id: "AA:BB:CC:DD:EE:FF", name: name ?? "GAN-SECRET1" });
    const server: any = tag("BluetoothRemoteGATTServer", { device, getPrimaryService: async () => service, disconnect() {} });
    server.connect = async () => server; device.gatt = server;
    Object.defineProperty(navigator, "bluetooth", { configurable: true, value: { getAvailability: async () => true, requestDevice: () => (hang ? new Promise(() => undefined) : fail ? Promise.reject(new DOMException("x", fail)) : Promise.resolve(device)) } });
  }, fake);
}
const openDevices = async (page: Page) => { await page.getByRole("button", { name: "Tùy chọn", exact: true }).click(); return page.getByRole("dialog"); };
const handSolve = async (page: Page, count: number) => {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space"); await page.waitForTimeout(500); await page.keyboard.press("Space");
  await expect.poll(async () => (await solvesOf(page)).length).toBe(count);
};

test("T05-1 | Trình duyệt không hỗ trợ: nói rõ cần gì, không hứa kết nối, vẫn bấm tay được", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "bluetooth", { configurable: true, value: undefined }));
  await openTimer(page, {}, { clock: false });
  const dialog = await openDevices(page);
  await expect(dialog.getByText("Trình duyệt này không kết nối được Smart Cube và GAN Timer (cần Chrome hoặc Edge).")).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Kết nối/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await handSolve(page, 1);
});

for (const [fail, text] of [["NotFoundError", "Đã hủy kết nối."], ["NotAllowedError", /quyền|chặn|cho phép/i], ["NetworkError", /./], ["UnknownError", /./]] as const)
  test(`T05-2 | Ghép thất bại (${fail}): nêu lý do và việc làm tiếp, không báo thành công giả, vẫn bấm tay được`, async ({ page }) => {
    await bluetooth(page, { fail });
    await openTimer(page, {}, { clock: false });
    const dialog = await openDevices(page);
    await dialog.getByRole("button", { name: "Kết nối GAN Timer" }).click();
    const alert = dialog.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toHaveText(text);
    note("câu báo", await alert.innerText());
    await expect(dialog.getByRole("button", { name: "Kết nối lại" }).first()).toBeEnabled();
    await expect(page.getByText("đã kết nối")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await handSolve(page, 1);
  });

test("T05-3 | Đang ghép: nút hiện trạng thái chờ, bấm tay vẫn dùng được", async ({ page }) => {
  await bluetooth(page, { hang: true });
  await openTimer(page, {}, { clock: false });
  const dialog = await openDevices(page);
  await dialog.getByRole("button", { name: "Kết nối GAN Timer" }).click();
  await expect(dialog.getByRole("button", { name: "Đang kết nối…" })).toBeDisabled();
  await expect(page.getByText("đã kết nối")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await handSolve(page, 1);
});

test("T05-4 | Kết nối, đo, rớt giữa lượt, kết nối lại: đúng số lượt, không đổi phiên, không lộ mã máy trong log", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", async message => {
    const parts = await Promise.all(message.args().map(arg => arg.evaluate((value: any) => { try { return `${String(value)} ${JSON.stringify(value)} ${value?.device?.id ?? ""} ${value?.device?.name ?? ""}`; } catch { return String(value); } }).catch(() => "")));
    logs.push(`${message.text()} ${parts.join(" ")}`);
  });
  await bluetooth(page, {});
  await openTimer(page, {}, { clock: false });
  const session = await page.evaluate(() => localStorage.getItem("cfop-timer-session-333"));
  let dialog = await openDevices(page);
  await dialog.getByRole("button", { name: "Kết nối GAN Timer" }).click();
  await expect(dialog.getByText(/GAN Timer · đã kết nối/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "GAN TIMER" })).toBeVisible();
  await page.evaluate(() => { (window as any).gan.ms = 1500; }); await page.waitForTimeout(200);
  await page.evaluate(() => { (window as any).gan.ms = 9000; }); await page.waitForTimeout(200);
  await page.evaluate(() => (window as any).gan.stop(12_340));
  await expect.poll(async () => (await solvesOf(page)).map(item => [item.elapsedMs, item.source])).toEqual([[12_340, "bluetooth"]]);
  await page.waitForTimeout(500);
  expect(await solvesOf(page)).toHaveLength(1);
  // Rớt khi đang chạy: không ghi thêm lượt.
  await page.evaluate(() => { (window as any).gan.ms = 0; }); await page.waitForTimeout(200);
  await page.evaluate(() => { (window as any).gan.ms = 3000; }); await page.waitForTimeout(200);
  await page.evaluate(() => (window as any).gan.drop());
  const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Mất kết nối với GAN Timer." });
  await expect(toast).toBeVisible();
  await expect(toast).toContainText("Bạn vẫn bấm giờ tay được.");
  await expect(page.locator(".cfop-digits-text")).toBeVisible();
  expect(await solvesOf(page)).toHaveLength(1);
  await toast.getByRole("button", { name: "Tùy chọn" }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Kết nối lại" }).click();
  await expect(dialog.getByText(/GAN Timer · đã kết nối/)).toBeVisible();
  await expect(dialog.getByText("Mất kết nối với GAN Timer.")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Ngắt kết nối" }).first().click();
  await page.keyboard.press("Escape");
  await handSolve(page, 2);
  expect(await page.evaluate(() => localStorage.getItem("cfop-timer-session-333"))).toBe(session);
  expect(logs.filter(line => /AA:BB:CC|GAN-SECRET1/.test(line))).toEqual([]);
});

test("T05-5 | Chọn nhầm máy không phải khối/đồng hồ: báo lỗi, không coi là đã kết nối", async ({ page }) => {
  await bluetooth(page, { name: "Tai nghe" });
  await openTimer(page, {}, { clock: false });
  const dialog = await openDevices(page);
  for (const name of ["Kết nối GAN Timer", "Kết nối Smart Cube"]) {
    await dialog.getByRole("button", { name }).click();
    await expect(dialog.getByRole("alert").first()).toBeVisible();
    await expect(page.getByText("đã kết nối")).toHaveCount(0);
  }
  await page.keyboard.press("Escape");
  await handSolve(page, 1);
});
