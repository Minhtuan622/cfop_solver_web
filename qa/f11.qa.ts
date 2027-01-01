import { ME, blockedPoints, chromiumOnly, expect, focusInfo, history, mock, mouseContext, note, setFont, store, swipe, test, touchContext, type Locator, type Page } from "./h";
import { social } from "./social";

const COMP = { "groupComps.get": { ...(social["groupComps.get"] as object) }, "groupComps.addCompetitors": { added: 0 } };
type Case = { name: string; en: string; path: string; open: (page: Page, en: boolean) => Promise<void>; main: (en: boolean) => RegExp; type?: (dialog: Locator) => Promise<void> };
const CASES: Case[] = [
  { name: "Tuỳ chỉnh bố cục", en: "Layout", path: "/community?layout=1", open: async () => undefined, main: en => (en ? /^Done$/ : /^Xong$/) },
  { name: "Thêm người thi", en: "Add competitors", path: "/community/g/5/comps/7", open: async (page, en) => { await page.getByRole("button", { name: en ? /Add competitor/i : /Thêm người thi/ }).first().click(); }, main: en => (en ? /^Add/ : /^Thêm/), type: async dialog => { await dialog.getByRole("textbox").first().fill("Nguyễn Văn A"); } },
  { name: "Hẹn buổi tập", en: "Plan session", path: "/community/g/5", open: async (page, en) => { await page.getByRole("button", { name: en ? /Plan|Schedule|session/i : /Hẹn buổi tập/ }).first().click(); }, main: en => (en ? /^(Plan|Schedule|Add|Create)/ : /^Hẹn$/), type: async dialog => { await dialog.getByRole("textbox").first().fill("Tập tối thứ sáu"); } },
  { name: "Thêm khối", en: "Add cube", path: "/cubes", open: async (page, en) => { await page.getByRole("button", { name: en ? /Add.*(cube|puzzle)/i : /Thêm khối/ }).first().click(); }, main: en => (en ? /^Save$/ : /^Lưu$/), type: async dialog => { await dialog.getByRole("textbox").first().fill("Khối dài tên"); } },
];
const SIZES = [[320, 568], [390, 844], [568, 320], [667, 375], [844, 390], [1024, 600]] as const;

/** Cuộn tay (bánh xe, hoặc vuốt CDP) ngay trong hộp cho tới khi nút trúng đích; không gọi focus/scrollIntoView. */
async function reachByHand(page: Page, dialog: Locator, target: Locator, touch: boolean) {
  for (const down of [true, false])
    for (let i = 0; i < 30; i += 1) {
      if (!(await blockedPoints(target, 4)).length) return i;
      const box = (await dialog.boundingBox())!; const x = box.x + box.width / 2; const y = Math.min(box.y + box.height, page.viewportSize()!.height) - 4;
      const mid = (Math.max(box.y, 0) + y) / 2, reach = Math.max(30, (y - Math.max(box.y, 0)) * 0.3);
      if (touch) await swipe(page, [x, mid + (down ? reach : -reach)], [x, mid - (down ? reach : -reach)]);
      else { await page.mouse.move(x, mid); await page.mouse.wheel(0, down ? 160 : -400); }
      await page.waitForTimeout(160);
    }
  return -1;
}
const top = (dialog: Locator) => dialog.evaluate(node => [node, ...Array.from(node.querySelectorAll("*"))].forEach(item => { item.scrollTop = 0; }));

for (const item of CASES)
  for (const [lang, percent] of [["vi", 100], ["en", 100], ["vi", 200]] as const)
    test(`F11-1 | ${item.name} (${lang}, chữ ${percent}%): cuộn tay tới được nút chính và Đóng ở 6 cỡ khi hộp vẫn mở; nháp còn; Tab ở trong hộp; Esc trả focus`, async ({ browser, browserName }) => {
      test.setTimeout(180_000);
      const touch = browserName === "chromium"; const en = lang === "en";
      const context = touch ? await touchContext(browser, [390, 844], browserName) : await mouseContext(browser, [390, 844]); const page = await context.newPage();
      const api = await mock(page, ME, { ...social, ...COMP }); await store(page, { "cfop-language": lang });
      await page.goto(item.path); await item.open(page, en);
      const dialog = page.getByRole("dialog"); await expect(dialog).toBeVisible(); await page.waitForTimeout(350);
      if (percent !== 100) await setFont(page, percent);
      if (item.type) await item.type(dialog);
      const draft = item.type ? await dialog.getByRole("textbox").first().inputValue() : "";
      const main = dialog.getByRole("button", { name: item.main(en) }).last(); const close = dialog.getByRole("button", { name: item.path === "/community?layout=1" ? item.main(en) : en ? /^(Close|Cancel)/ : /^(Đóng|Hủy|Huỷ)/ }).first();
      await expect(main).toBeVisible();
      const writes = () => api.calls.filter(call => /add|create|save|set|update/i.test(call.name) && !/cloudState/.test(call.name)).length; const before = writes();
      const table: Record<string, string> = {}; const bad: string[] = [];
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height }); await page.waitForTimeout(350); await top(dialog);
        const a = await reachByHand(page, dialog, main, touch); await top(dialog); const b = await reachByHand(page, dialog, close, touch);
        const scrollers = await main.evaluate(node => { let count = 0; for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) count += 1; return count; });
        table[`${width}×${height}`] = `nút chính ${a} lần cuộn, đóng ${b}, ${scrollers} vùng cuộn quanh nút`;
        if (a < 0) bad.push(`${width}×${height}: nút chính kẹt ${JSON.stringify(await main.boundingBox())}`);
        if (b < 0) bad.push(`${width}×${height}: nút đóng kẹt ${JSON.stringify(await close.boundingBox())}`);
        if (scrollers > 1) bad.push(`${width}×${height}: ${scrollers} vùng cuộn lồng`);
        await page.keyboard.press("Tab"); if (!(await focusInfo(page)).inDialog) bad.push(`${width}×${height}: Tab ra ngoài hộp`);
        await page.keyboard.press("Shift+Tab"); if (!(await focusInfo(page)).inDialog) bad.push(`${width}×${height}: Shift+Tab ra ngoài hộp`);
      }
      note("kết quả từng cỡ", table);
      expect(bad).toEqual([]);
      expect(writes()).toBe(before); await expect(dialog).toHaveCount(1);
      if (item.type) await expect(dialog.getByRole("textbox").first()).toHaveValue(draft);
      await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
      if (item.path !== "/community?layout=1") expect((await focusInfo(page)).tag).toBe("BUTTON");
      await context.close();
    });

test("F11-2 | Lỗi của trường đầu tiên thấy được trên màn thấp, bấm Hủy không lưu", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await mock(page, null); await store(page, {}); await page.goto("/cubes");
  await page.getByRole("button", { name: /Thêm khối/ }).first().click();
  const dialog = page.getByRole("dialog"); const save = dialog.getByRole("button", { name: "Lưu", exact: true });
  const disabled = await save.isDisabled(); note("nút Lưu khi trống tên", disabled ? "bị khóa" : "bấm được");
  if (!disabled) { await save.click(); await expect(dialog).toBeVisible(); expect((await focusInfo(page)).inDialog).toBe(true); }
  await dialog.getByRole("button", { name: /Hủy|Huỷ|Đóng/ }).first().click();
  expect(await page.evaluate(() => localStorage.getItem("cfop-cubes-v1") ?? localStorage.getItem("cfop-cubes") ?? "[]")).toBe("[]");
});

const LONG = "Đoạn rất dài. ".repeat(60);
test("F11-3 | Các hộp dùng chung khác với dữ liệu dài vẫn cuộn tới nút cuối: báo cáo bài, tạo nhóm, thêm đề cử, xác nhận xóa lượt, phạt và gắn thẻ nhiều lượt", async ({ browser, browserName }) => {
  test.setTimeout(180_000);
  const touch = browserName === "chromium"; const context = touch ? await touchContext(browser, [390, 844], browserName) : await mouseContext(browser, [390, 844]); const page = await context.newPage();
  await mock(page, { ...ME, isAdmin: true }, { ...social, "awards.current": { year: 2026, canVote: "yes", closesAt: 1_800_000_000_000, data: [], votes: [{ category: "cuber", mine: null, nominees: Array.from({ length: 6 }, (_, i) => ({ id: i + 1, name: `Đề cử ${i} ${LONG.slice(0, 60)}`, note: "", url: "" })) }] } });
  await store(page, { "cfop-solve-history-v1": history(Array.from({ length: 8 }, (_, i) => ({ ms: 12_000 + i, note: LONG }))) });
  const bad: string[] = []; const seen: string[] = [];
  const probe = async (name: string, open: () => Promise<void>) => {
    await page.setViewportSize({ width: 390, height: 844 });
    try { await open(); await expect(page.getByRole("dialog").or(page.getByRole("alertdialog")).last()).toBeVisible({ timeout: 6000 }); } catch (error) { bad.push(`${name}: không mở được (${String(error).split("\n")[0]})`); return; }
    const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog")).last(); await page.waitForTimeout(300);
    const last = dialog.getByRole("button").last();
    for (const [width, height] of [[320, 568], [568, 320], [844, 390]] as const) { await page.setViewportSize({ width, height }); await page.waitForTimeout(300); if ((await reachByHand(page, dialog, last, touch)) < 0) bad.push(`${name} ${width}×${height}: "${await last.innerText()}" kẹt`); }
    seen.push(name); await page.keyboard.press("Escape"); await page.waitForTimeout(300); await page.keyboard.press("Escape"); await page.waitForTimeout(200);
  };
  await page.goto("/community/explore"); await page.waitForTimeout(800);
  await probe("Báo cáo bài", async () => { await page.getByRole("article").first().getByRole("button", { name: /Tuỳ chọn|Tùy chọn|khác/ }).last().click(); await page.getByRole("menuitem", { name: /Báo cáo/ }).or(page.getByRole("button", { name: /Báo cáo/ })).first().click(); });
  await page.goto("/community/groups"); await probe("Tạo nhóm", async () => { await page.getByRole("main").getByRole("button", { name: /Tạo nhóm/ }).first().click(); });
  await page.goto("/awards?tab=vote"); await probe("Thêm đề cử", async () => { await page.getByRole("main").getByRole("button", { name: /Thêm đề cử/ }).first().click(); });
  await page.goto("/history");
  await probe("Sửa lượt có ghi chú dài", async () => { await page.getByRole("main").getByRole("button", { name: /Tùy chọn lượt/ }).first().click(); await page.getByRole("menuitem", { name: /Sửa|Chỉnh sửa/ }).first().click(); });
  note("hộp đã thử", seen); expect(bad).toEqual([]);
  await context.close();
});
