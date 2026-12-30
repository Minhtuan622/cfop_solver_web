import { expect, test } from "@playwright/test";
import { clippedText } from "./helpers/clippedText";
import { WSA_ROUTES, wsaFixture } from "./helpers/wsaFixture";

/** Quét mọi trang W/S/A: chữ gốc 200% ở 320, 390, 568×320, 1280; thêm 280 px và tiếng Anh. */
test.describe.configure({ mode: "parallel" });
const RUNS = [
  { size: { width: 320, height: 568 }, font: "200%", language: "vi" },
  { size: { width: 390, height: 844 }, font: "200%", language: "en" },
  { size: { width: 568, height: 320 }, font: "200%", language: "vi" },
  { size: { width: 1280, height: 720 }, font: "200%", language: "vi" },
  { size: { width: 390, height: 844 }, font: "100%", language: "vi" },
  { size: { width: 1440, height: 900 }, font: "100%", language: "vi" },
  { size: { width: 280, height: 653 }, font: "100%", language: "vi" },
] as const;
for (const { size, font, language } of RUNS)
  for (const { path, signedIn } of WSA_ROUTES)
    test(`${size.width}×${size.height} ${font} ${language} ${signedIn ? "tài khoản" : "khách"} ${path}`, async ({ browser }) => {
      const touch = size.width < 1000;
      const context = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, locale: "vi-VN", baseURL: "http://127.0.0.1:3000", reducedMotion: "reduce" });
      await wsaFixture(context, { signedIn, language });
      await context.addInitScript(value => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = value; }), font);
      const page = await context.newPage();
      const crash: string[] = [];
      page.on("pageerror", error => crash.push(error.message));
      await page.goto(path);
      await expect(page.locator("main h1, main h2, main h3, main form, main article").first()).toBeAttached({ timeout: 30_000 });
      await page.waitForTimeout(1200);
      const problems = {
        crash,
        wide: await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth > 1),
        clipped: await clippedText(page),
        buttons: await page.evaluate(() => {
          const out: string[] = [];
          for (const node of document.querySelectorAll<HTMLElement>("main button, main a, main input:not([type=file]), main select, main textarea")) {
            if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            const box = node.getBoundingClientRect();
            if (box.width < 2 || box.height < 2) continue;
            let scroll = false;
            for (let at = node.parentElement; at && at !== document.body; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowX) && at.scrollWidth > at.clientWidth) scroll = true;
            if (!scroll && (box.left < -1 || box.right > window.innerWidth + 1)) out.push(`${node.getAttribute("aria-label") ?? node.textContent!.trim().slice(0, 40)} ${Math.round(box.left)}–${Math.round(box.right)}`);
          }
          return out;
        }),
        narrow: await page.evaluate(() => {
          // Đoạn chữ dài mà mỗi dòng chỉ còn chừng một từ.
          const out: string[] = [];
          for (const node of document.querySelectorAll<HTMLElement>("main p, main dd, main li")) {
            if (node.children.length || !node.getClientRects().length) continue;
            const words = node.textContent!.trim().split(/\s+/).length;
            if (words < 8) continue;
            const range = document.createRange(); range.selectNodeContents(node);
            const lines = new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
            if (words / lines < 1.6) out.push(`${node.textContent!.trim().slice(0, 50)} ${words}/${lines}`);
          }
          return out;
        }),
        empty: await page.evaluate(() => /Đã xảy ra lỗi|unexpected error|Chưa tải được trang này/.test(document.querySelector("main")?.textContent ?? "")),
      };
      if (process.env.QA_SHOTS) await page.screenshot({ path: `qa-out/shots/${size.width}-${parseInt(font)}-${signedIn ? "a" : "g"}-${path.replace(/[^a-z0-9]+/gi, "_").slice(0, 40)}.jpg`, type: "jpeg", quality: 45 });
      await context.close();
      expect(problems).toEqual({ crash: [], wide: false, clipped: [], buttons: [], narrow: [], empty: false });
    });
