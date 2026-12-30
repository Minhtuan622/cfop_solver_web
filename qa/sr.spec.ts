import { appendFileSync, mkdirSync } from "node:fs";
import { nvdaTest, voiceOverTest } from "@guidepup/playwright";
import { expect, type Page } from "@playwright/test";

const mac = process.platform === "darwin";
const base = (mac ? voiceOverTest : nvdaTest) as any;
mac ? base.use({ voiceOverStartOptions: { capture: true } }) : base.use({ nvdaStartOptions: { capture: true } });
const OUT = `qa/out/${process.env.QA_NAME ?? (mac ? "voiceover" : "nvda")}.md`;
mkdirSync("qa/out", { recursive: true });
const LS = { "cfop-language": "vi", "cfop-theme": "light" };
const OFF = { ...LS, "cfop-timer-inspection": "off" };

type SR = { press: (k: string) => Promise<void>; next: () => Promise<void>; nextHeading: () => Promise<void>; nextLink: () => Promise<void>; capture: (a: () => Promise<unknown>, o: object) => Promise<{ spokenPhrase: string }>; spokenPhraseLog: () => Promise<string[]>; clearSpokenPhraseLog: () => Promise<void>; act: () => Promise<void>; navigateToWebContent: () => Promise<void> };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function test(title: string, run: (page: Page, sr: SR, say: (label: string, act: () => Promise<unknown>, wait?: number) => Promise<string[]>) => Promise<void>) {
  const body = async (page: Page, sr: SR) => {
    appendFileSync(OUT, `\n## ${title}\n`);
    const say = async (label: string, act: () => Promise<unknown>, wait = 2500) => {
      await sr.clearSpokenPhraseLog();
      let failure = "";
      // capture gom mọi lời đọc trong lúc thao tác, kể cả lời đọc do trang phát ra chứ không phải do lệnh của trình đọc.
      const got = await sr.capture(async () => { try { await act(); } catch (error) { failure = String(error).split("\n")[0]; } await sleep(wait); }, { capture: true, timeout: 60_000 }).catch((e: unknown) => { failure = String(e).split("\n")[0]; return { spokenPhrase: "" }; });
      const spoken = got.spokenPhrase.split(". ").filter(Boolean);
      const text = `- ${label}${failure ? ` [LỖI THAO TÁC: ${failure}]` : ""}\n${spoken.map((s: string) => `    - "${s.replace(/\s+/g, " ")}"`).join("\n") || "    - (im lặng)"}\n`;
      appendFileSync(OUT, text); console.log(text);
      return spoken;
    };
    try { await run(page, sr, say); } finally { await page.screenshot({ path: `qa/out/${title.replace(/[^\w]+/g, "-")}.png` }).catch(() => undefined); }
  };
  if (mac) base(title, async ({ page, voiceOver }: any) => body(page, voiceOver));
  else base(title, async ({ page, nvda }: any) => body(page, nvda));
}
async function open(page: Page, sr: SR, to: string, { ls = LS as object, user = false, size }: { ls?: object; user?: boolean; size?: { width: number; height: number } } = {}) {
  await page.request.get(`/api/__qa/set?user=${user ? 1 : 0}&mine=null&competition=ok`);
  if (size) await page.setViewportSize(size);
  await page.goto(`/api/__qa/boot?to=${encodeURIComponent(to)}&ls=${encodeURIComponent(JSON.stringify(ls))}`);
  await page.locator("#main-content h1, main h1").first().waitFor({ state: "attached", timeout: 45_000 }).catch(() => undefined);
  await sleep(1500);
  await sr.navigateToWebContent();
  await sleep(1000);
}
/** Đi từng mục bằng lệnh của trình đọc màn hình, ghi lại lời đọc; dừng khi gặp chữ cần tìm. */
async function walk(sr: SR, times: number, until?: RegExp) {
  await sr.clearSpokenPhraseLog();
  for (let i = 0; i < times; i++) { await sr.next(); if (until?.test((await sr.spokenPhraseLog()).at(-1) ?? "")) break; }
  const text = "- đi từng mục\n" + (await sr.spokenPhraseLog()).map(l => `    - "${l}"`).join("\n") + "\n"; appendFileSync(OUT, text); console.log(text);
}
const state = async (page: Page, label: string) => { const text = `- ${label}: ${JSON.stringify(await page.evaluate(() => ({ dangChay: document.body.dataset.timerFocus ?? "", luot: JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length, focus: (document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || document.activeElement?.tagName || "").trim().slice(0, 40), duong: location.pathname + location.search })))}\n`; appendFileSync(OUT, text); console.log(text); };
const hold = async (page: Page) => { await page.keyboard.down("Space"); await sleep(800); await page.keyboard.up("Space"); };

test("T02 dong ho, tat quan sat", async (page, sr, say) => {
  await open(page, sr, "/timer", { ls: OFF });
  await say("đưa tiêu điểm khỏi mọi nút", () => page.evaluate(() => (document.activeElement as HTMLElement)?.blur()));
  await say("giữ và thả Space để chạy (phím gửi vào trang)", () => hold(page), 800);
  const running = await say("đang chạy 7 giây", () => sleep(7000), 0);
  const stopped = await say("nhấn Space để dừng", () => page.keyboard.press("Space"), 4000);
  await say("4 giây sau khi dừng", () => sleep(4000), 0);
  const solves = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length);
  
  expect(solves).toBe(1);
  expect((running.join(". ").match(/\d+[.,]\d/g) ?? []).length, "đang chạy không đọc số").toBeLessThanOrEqual(1);
  expect(stopped.filter(line => /^(Đã dừng|Stopped)/.test(line)).length, "kết quả đọc một lần").toBe(1);
});
test("T02 dong ho, co quan sat", async (page, sr, say) => {
  await open(page, sr, "/timer", { ls: { ...LS, "cfop-inspection-sound": "off", "cfop-inspection-voice": "off" } });
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  await say("Space để quan sát", () => hold(page), 1500);
  await say("quan sát tới giây 13", () => sleep(11500), 0);
  await say("giữ và thả để chạy", () => hold(page), 1500);
  await say("chạy 3 giây", () => sleep(3000), 0);
  await say("dừng", () => page.keyboard.press("Space"), 4000);
});
test("T02 duyet trang bang phim trinh doc", async (page, sr, say) => {
  await open(page, sr, "/timer", { ls: OFF });
  await walk(sr, 34);
  await state(page, "duyệt xong");
  const running = await page.evaluate(() => document.body.dataset.timerFocus ?? "");
  const solves = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length);
  appendFileSync(OUT, `- duyệt xong: timerFocus="${running}", lượt=${solves}\n`);
  expect(running).toBe(""); expect(solves).toBe(0);
});
test("T02 nut cho trinh doc, phim he dieu hanh", async (page, sr) => {
  await open(page, sr, "/timer", { ls: OFF });
  await walk(sr, 45, /Bắt đầu giải/);
  await sr.clearSpokenPhraseLog(); await sr.act(); await sleep(3000);
  await state(page, "sau khi kích hoạt nút Bắt đầu giải");
  // Lần hai bấm Enter thật từ hệ điều hành như người dùng NVDA; VoiceOver dùng lệnh kích hoạt.
  if (mac) await sr.act(); else await sr.press("Enter");
  await sleep(3000);
  const text = `- lời đọc khi bật rồi dừng\n${(await sr.spokenPhraseLog()).map(l => `    - "${l}"`).join("\n")}\n`; appendFileSync(OUT, text); console.log(text);
  await state(page, "sau khi kích hoạt lần hai");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length)).toBe(1);
});
test("F04 tim tinh nang roi mo trang", async (page, sr, say) => {
  await open(page, sr, "/", { size: { width: 1440, height: 900 } });
  const opener = page.getByRole("button", { name: "Tìm tính năng", exact: true });
  await say("focus nút mở", () => opener.focus());
  await say("Enter mở bảng", () => page.keyboard.press("Enter"));
  await say("Esc đóng, focus về nút", () => page.keyboard.press("Escape"));
  await say("mở lại", () => page.keyboard.press("Enter"));
  await say("gõ sao luu cstimer", () => page.getByRole("dialog").getByRole("searchbox").fill("sao luu cstimer"));
  await say("Tab tới kết quả", () => page.getByRole("dialog").getByRole("link").first().focus());
  const heard = await say("Enter mở Sao lưu", () => page.keyboard.press("Enter"), 5000);
  await state(page, "tới trang đích");
  await say("Tab tiếp theo", () => page.keyboard.press("Tab"));
  expect(heard.filter(s => /heading|tiêu đề|cấp|level/i.test(s)).length).toBeGreaterThan(0);
});
test("F03 cai dat 390px", async (page, sr, say) => {
  await open(page, sr, "/settings", { size: { width: 500, height: 844 } });
  const button = page.getByRole("button", { name: "Bấm giờ", exact: true });
  await say("focus nhóm Bấm giờ", () => button.focus());
  await say("Enter mở", () => page.keyboard.press("Enter"));
  await say("Tab vào trong", () => page.keyboard.press("Tab"));
  await say("Shift+Tab về", () => page.keyboard.press("Shift+Tab"));
  await say("Space đóng", () => page.keyboard.press("Space"));
});
test("F02 cai dat desktop", async (page, sr, say) => {
  await open(page, sr, "/settings?group=privacy", { size: { width: 1440, height: 900 } });
  await say("focus tab đang chọn", () => page.getByRole("tab", { selected: true }).focus());
  await say("mũi tên xuống", () => page.keyboard.press("ArrowDown"));
  await say("Tab vào nội dung", () => page.keyboard.press("Tab"));
});
test("F06 cong dong, ten lien ket va nut", async (page, sr, say) => {
  await open(page, sr, "/community", { user: true });
  const items = page.locator("article").first().locator("a, button");
  const n = await items.count();
  for (let i = 0; i < n; i++) await say(`phần tử ${i + 1}/${n} trong bài đầu`, () => items.nth(i).focus(), 1200);
});
test("F06 S03 khung chat", async (page, sr, say) => {
  await open(page, sr, "/community/chat/10", { user: true });
  const chat = page.locator("#main-content").locator("a, button, textarea, input:not([type=file])");
  const c = Math.min(await chat.count(), 14);
  for (let i = 0; i < c; i++) await say(`chat ${i + 1}/${c}`, () => chat.nth(i).focus(), 1200);
});
test("S06 binh chon", async (page, sr, say) => {
  await open(page, sr, "/awards?tab=vote", { user: true });
  const first = page.getByRole("button", { name: /^Bầu / }).first();
  await say("focus nút bầu đầu tiên", () => first.focus());
  await say("Enter bầu", () => page.keyboard.press("Enter"), 4000);
  await say("Tab tới nút sau", () => page.keyboard.press("Tab"));
});
test("W02 W03 WCA Live", async (page, sr, say) => {
  await open(page, sr, "/wca/live/HCM2026", { size: { width: 500, height: 844 } });
  const row = page.getByRole("button", { name: /Xem lượt của Người thi số 2,/ });
  await say("focus hàng 2", () => row.focus());
  await say("Enter mở lượt", () => page.keyboard.press("Enter"));
  await say("Esc về hàng", () => page.keyboard.press("Escape"));
});
test("W02 W03 WCA Live may tinh", async (page, sr, say) => {
  await open(page, sr, "/wca/live/HCM2026", { size: { width: 1280, height: 800 } });
  await walk(sr, 45);
  await say("mở trình chiếu", async () => { const b = page.getByRole("button", { name: /Trình chiếu|toàn màn hình/i }).first(); await b.focus(); await page.keyboard.press("Enter"); }, 4000);
  await say("để yên 10 giây trong trình chiếu", () => sleep(10_000), 0);
  await say("Esc thoát", () => page.keyboard.press("Escape"));
});
test("F09 hop thoai tuy chon", async (page, sr, say) => {
  await open(page, sr, "/timer", { ls: OFF });
  const opener = page.getByRole("button", { name: /Tùy chọn/ }).first();
  await say("focus Tùy chọn", async () => { await opener.focus(); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab"); });
  await say("Enter mở", () => page.keyboard.press("Enter"));
  await say("Tab trong hộp", () => page.keyboard.press("Tab"));
  await say("Esc đóng", () => page.keyboard.press("Escape"));
});
test("A07 A01 loi bieu mau", async (page, sr, say) => {
  await open(page, sr, "/report-bug");
  await say("focus nút gửi", () => page.locator("#main-content").getByRole("button", { name: /^Gửi/ }).first().focus());
  await say("Enter khi còn trống", () => page.keyboard.press("Enter"), 3500);
});
test("A01 loi dang nhap", async (page, sr, say) => {
  await open(page, sr, "/profile");
  await say("mở hộp đăng nhập", () => page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true }).first().click(), 3500);
  const main = page.getByRole("dialog");
  await say("ô email", () => main.locator("input[type=email]").first().focus());
  await say("ô mật khẩu", () => main.locator("input[type=password]").first().focus());
  await say("Enter khi trống", () => page.keyboard.press("Enter"), 3500);
  await main.locator("input[type=email]").first().fill("sai@example.test");
  await main.locator("input[type=password]").first().fill("khong-dung-1");
  await say("gửi, máy chủ báo sai", () => page.keyboard.press("Enter"), 4000);
});
test("L03 luoi mau", async (page, sr, say) => {
  await open(page, sr, "/learn/solve");
  await say("chọn CFOP", async () => { await page.getByRole("button", { name: /^CFOP/ }).click(); await page.getByRole("group", { name: "Bảng màu" }).waitFor({ timeout: 60_000 }); });
  await say("chọn cọ thứ hai", () => page.getByRole("group", { name: "Bảng màu" }).getByRole("button").nth(1).focus());
  await say("vào lưới", () => page.getByRole("group", { name: "Lưới sticker của khối" }).locator('button[tabindex="0"]').first().focus());
  for (const key of ["ArrowRight", "ArrowDown", "Enter"]) await say(key, () => page.keyboard.press(key), 1500);
});
