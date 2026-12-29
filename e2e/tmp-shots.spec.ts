import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect, type Page } from "@playwright/test";

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis");
const sizes = { dt: { width: 390, height: 844 }, mt: { width: 1440, height: 900 } } as const;
const shot = (page: Page, name: string, fullPage = false) => page.screenshot({ path: `shots/${name}.png`, fullPage });
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

async function seed(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem("cfop-solve-history-v1")) return;
    const base = { inputKind: "scramble", inspectionMs: 0, solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual", input: "R U F" };
    const now = Date.now();
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(Array.from({ length: 48 }, (_, i) => ({
      ...base, id: `s${i}`, createdAt: now - i * 7_200_000, elapsedMs: 14_000 + ((i * 733) % 6000), penalty: i === 3 ? "+2" : i === 9 ? "DNF" : "none",
    }))));
  });
}

for (const [kind, viewport] of Object.entries(sizes)) {
  test.describe(kind, () => {
    test.use({ viewport });

    test(`trống ${kind}`, async ({ page }) => {
      for (const [name, url] of [["ket-qua-trong", "/history"], ["coach-trong", "/coach"], ["tong-ket-trong", "/recap"], ["so-khoi-trong", "/cubes"]]) {
        await page.goto(url);
        await page.waitForTimeout(1200);
        await shot(page, `${name}-${kind}`);
        console.log(name, kind, "overflow", await overflow(page));
      }
    });

    test(`có dữ liệu ${kind}`, async ({ page }) => {
      await seed(page);
      for (const [name, url] of [["ket-qua", "/history"], ["coach", "/coach"], ["tong-ket", "/recap"]]) {
        await page.goto(url);
        await page.waitForTimeout(2000);
        await shot(page, `${name}-${kind}`);
        console.log(name, kind, "overflow", await overflow(page));
      }
      await page.goto("/cubes");
      await page.getByRole("button", { name: /Thêm khối/ }).first().click();
      await page.getByRole("dialog").locator("input").first().fill("GAN 16 Maglev tên khá dài để thử xuống dòng");
      await page.getByRole("dialog").locator("input").first().press("Enter");
      await page.waitForTimeout(800);
      await shot(page, `so-khoi-${kind}`);
    });

    test(`video nhập tay ${kind}`, async ({ page }) => {
      await page.goto("/video");
      await page.getByTestId("video-file").setInputFiles(path.join(fixtures, "tiny-solve.webm"));
      const skip = page.getByRole("button", { name: "Nhập tay thay vì chờ" });
      await skip.click({ timeout: 8000 }).catch(() => console.log("không thấy nút bỏ qua"));
      await expect(page.getByTestId("video-editor")).toBeVisible({ timeout: 60_000 });
      const video = page.locator("video");
      await video.evaluate((node: HTMLVideoElement) => { node.currentTime = 0.3; (node as HTMLVideoElement & { keep?: number }).keep = 1; });
      await page.waitForTimeout(500);
      await shot(page, `video-nhap-tay-${kind}`);
      await page.locator("#video-moves").fill("R");
      await page.locator("#video-moves").press("Enter");
      await page.waitForTimeout(800);
      console.log("video giữ nguyên sau nước đầu", kind, await video.evaluate((node: HTMLVideoElement & { keep?: number }) => [node.keep === 1, node.currentTime]));
      await shot(page, `video-nuoc-dau-${kind}`, true);
      console.log("video", kind, "overflow", await overflow(page));
    });

    test(`video nước đáng ngờ ${kind}`, async ({ page }) => {
      await page.goto("/video");
      await page.locator('input[type="file"][accept*="json"]').setInputFiles({
        name: "s.json", mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({ schema: "cfop-video-session", version: 1, session: {
          scramble: "R U", inspection: "", startMs: 0, endMs: 900,
          moves: [{ move: "U'", startMs: 100, endMs: 200, confidence: 0.3 }, { move: "R'", startMs: 400, endMs: 500, confidence: 0.4 }],
        } })),
      });
      await expect(page.getByTestId("video-result")).toBeVisible();
      await page.getByTestId("video-next-flagged").click();
      await page.waitForTimeout(800);
      await shot(page, `video-dang-ngo-${kind}`, true);
    });

    test(`ghép tranh ${kind}`, async ({ page }) => {
      await page.goto("/mosaic");
      const data = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 390; canvas.height = 844;
        const c = canvas.getContext("2d")!;
        ["#c8102e", "#ffd500", "#0051ba", "#009e60"].forEach((color, i) => { c.fillStyle = color; c.fillRect(0, i * 211, 390, 211); });
        c.fillStyle = "#fff"; c.beginPath(); c.arc(195, 422, 150, 0, Math.PI * 2); c.fill();
        return canvas.toDataURL("image/png").split(",")[1]!;
      });
      await page.locator('input[type="file"][accept="image/*"]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") });
      await page.getByRole("button", { name: "20", exact: true }).click();
      await page.waitForTimeout(1500);
      await shot(page, `ghep-tranh-${kind}`, true);
      console.log("ghép tranh", kind, "overflow", await overflow(page));
    });
  });
}

test("xem lại: thời gian dài và khung 3D sau khi đổi cỡ", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, locale: "vi-VN" });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3000/replay?event=222&scramble=R%20U%20F%27&solution=F%20U%27%20R%27&ms=334321");
  await page.getByRole("button", { name: "Đặt lại góc nhìn 3D" }).waitFor({ timeout: 60_000 });
  await page.getByText("05:34.32").scrollIntoViewIfNeeded();
  await shot(page, "xem-lai-320");
  console.log("thời gian cắt (dt 320)", await page.getByText("05:34.32").evaluate(node => node.getBoundingClientRect().right - node.parentElement!.getBoundingClientRect().right));
  const route = [[390, 844], [768, 1024], [1024, 768], [1366, 1024], [932, 430], [844, 390], [800, 540], [800, 541], [640, 360], [568, 320], [390, 844]];
  for (const [width, height] of route) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.waitForTimeout(1100);
    const spill = await page.getByRole("button", { name: "Đặt lại góc nhìn 3D" }).evaluate(node => {
      let worst = 0;
      const box = node.getBoundingClientRect();
      for (let up = node.parentElement; up; up = up.parentElement) {
        if (getComputedStyle(up).overflow === "hidden") worst = Math.max(worst, box.bottom - up.getBoundingClientRect().bottom);
      }
      return worst;
    });
    console.log("nút 3D tràn", width, height, spill);
  }
  await shot(page, "xem-lai-dt");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(1100);
  await shot(page, "xem-lai-mt");
  await context.close();
});
