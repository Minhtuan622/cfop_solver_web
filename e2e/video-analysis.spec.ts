import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

// Camera giả của Chromium để test quay video; vô hại với các test còn lại.
test.use({
  permissions: ["camera"],
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
});

const fixtureDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis");
const label = JSON.parse(readFileSync(path.join(fixtureDir, "tiny-solve.json"), "utf8")) as {
  scramble: string;
  moves: string[];
};

test("dựng lượt giải từ video, lưu vào lịch sử và mở phân tích", async ({ page }) => {
  await page.goto("/video");
  await page.getByTestId("video-file").setInputFiles(path.join(fixtureDir, "tiny-solve.webm"));
  const video = page.locator("video");
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.readyState)).toBeGreaterThanOrEqual(1);

  await page.getByLabel(/^Scramble/).fill(label.scramble);
  await page.getByRole("button", { name: "Đánh dấu bắt đầu" }).click();
  await page.getByLabel(/Nhập nước xoay/).fill(label.moves.join(" "));
  await page.getByLabel(/Nhập nước xoay/).press("Enter");
  await expect(page.getByTestId("video-move-list").locator("li")).toHaveCount(label.moves.length);
  await expect(page.getByText("Khối đã giải xong")).toBeVisible();

  await video.evaluate((el: HTMLVideoElement) => {
    el.currentTime = 2;
  });
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(1.9);
  await page.getByRole("button", { name: "Đánh dấu kết thúc" }).click();
  await expect(page.getByTestId("video-result")).toContainText(`${label.moves.length}`);

  await page.getByRole("button", { name: /Lưu vào lịch sử/ }).click();
  await expect(page.getByText("Đã lưu vào lịch sử.")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("trang video không cho lưu khi khối chưa giải", async ({ page }) => {
  await page.goto("/video");
  await page.getByLabel(/^Scramble/).fill("R U R' U'");
  await expect(page.getByRole("button", { name: /Lưu vào lịch sử/ })).toBeDisabled();
});

test.describe("quay bằng camera", () => {
  test("kiểm khung hình rồi quay và phát lại ngay trong trang", async ({ page }) => {
    await page.goto("/video");
    await page.getByRole("button", { name: "Quay bằng camera" }).click();
    await expect(page.getByTestId("recorder")).toBeVisible();
    const start = page.getByRole("button", { name: "Bắt đầu quay" });
    await expect(start).toBeDisabled();
    await page.getByRole("checkbox").check();
    await expect(start).toBeEnabled({ timeout: 10_000 });
    await start.click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "Dừng quay" }).click();
    await expect(page.locator('video[aria-label="Video lượt giải"]')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
});

test("link YouTube mở trình phát nhúng và link sai bị từ chối", async ({ page }) => {
  await page.route("https://www.youtube.com/iframe_api", route =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.YT = { Player: function (el, o) { window.__ytVideoId = o.videoId; window.__ytHost = o.host; setTimeout(o.events.onReady, 0);
        this.getCurrentTime = () => 12.5; this.seekTo = () => {}; this.playVideo = () => {}; this.pauseVideo = () => {};
        this.getPlayerState = () => 2; this.setPlaybackRate = () => {}; this.getDuration = () => 30; this.destroy = () => {}; } };
        setTimeout(() => window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady(), 0);`,
    })
  );
  await page.goto("/video");
  await page.getByLabel("Hoặc dán link YouTube").fill("https://example.com/x");
  await page.getByRole("button", { name: "Mở", exact: true }).click();
  await expect(page.getByText("Không đọc được link YouTube này.")).toBeVisible();

  await page.getByLabel("Hoặc dán link YouTube").fill("https://youtu.be/dQw4w9WgXcQ");
  await page.getByRole("button", { name: "Mở", exact: true }).click();
  await expect(page.getByTestId("youtube-frame")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ytVideoId?: string }).__ytVideoId)).toBe("dQw4w9WgXcQ");
  expect(await page.evaluate(() => (window as unknown as { __ytHost?: string }).__ytHost)).toBe("https://www.youtube-nocookie.com");
  await page.getByRole("button", { name: "Đánh dấu bắt đầu" }).click();
  await expect(page.getByText(/Bắt đầu: 00:12/)).toBeVisible();
});

test("tự động đọc chạy trong Worker và cho phép huỷ", async ({ page }) => {
  await page.goto("/video");
  await page.getByTestId("video-file").setInputFiles(path.join(fixtureDir, "tiny-solve.webm"));
  await expect.poll(() => page.locator("video").evaluate((el: HTMLVideoElement) => el.readyState)).toBeGreaterThanOrEqual(1);
  await page.getByLabel(/^Scramble/).fill(label.scramble);

  const button = page.getByTestId("video-auto-read");
  await button.click();
  await expect(page.getByRole("button", { name: "Huỷ" })).toBeVisible();
  await page.getByRole("button", { name: "Huỷ" }).click();
  await expect(button).toHaveText("Tự động đọc lời giải");
});

test("nút nước nghi ngờ nhảy tới nước đọc chưa chắc", async ({ page }) => {
  await page.goto("/video");
  const session = {
    schema: "cfop-video-session",
    version: 1,
    session: {
      scramble: "R U",
      inspection: "",
      startMs: 0,
      endMs: 900,
      moves: [
        { move: "U'", startMs: 100, endMs: 200, confidence: 1 },
        { move: "R'", startMs: 400, endMs: 500, confidence: 0.3 },
        { move: "R", startMs: 700, endMs: 800, confidence: 1 },
      ],
    },
  };
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({ name: "s.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(session)) });
  const next = page.getByTestId("video-next-flagged");
  await expect(next).toBeVisible();
  await next.click();
  await expect(page.getByTestId("video-move-list").locator("li").nth(1)).toHaveAttribute("data-flagged", "true");
  await expect(page.getByText(/Nước 2|nước 2/).first()).toBeVisible();
});

test("link chia sẻ mở lại đúng danh sách nước", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/video");
  await page.getByLabel(/^Scramble/).fill("R U");
  await page.getByLabel(/Nhập nước xoay/).fill("U' R'");
  await page.getByLabel(/Nhập nước xoay/).press("Enter");
  await page.getByTestId("video-share").click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("#s=");
  await page.evaluate(() => localStorage.clear());
  await page.goto(link);
  await page.reload();
  await expect(page.getByTestId("video-move-list").locator("li")).toHaveCount(2);
});
