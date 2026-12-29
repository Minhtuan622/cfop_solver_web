import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

// Camera giả của Chromium để test quay video; vô hại với các test còn lại.
test.use({
  permissions: ["camera"],
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
});

const fixtureDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis");
const importSession = (page: Page, session: object) =>
  page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "s.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schema: "cfop-video-session", version: 1, session })),
  });

const solvedSession = {
  scramble: "R U",
  inspection: "",
  startMs: 0,
  endMs: 900,
  moves: [
    { move: "U'", startMs: 100, endMs: 200, confidence: 1 },
    { move: "R'", startMs: 400, endMs: 500, confidence: 1 },
  ],
};

test("kết quả hiện thời gian, số nước, rồi lưu vào lịch sử và mở phân tích", async ({ page }) => {
  await page.goto("/video");
  await expect(page.getByTestId("video-drop")).toBeVisible();
  await importSession(page, solvedSession);
  await expect(page.getByTestId("video-result")).toContainText("0.90");
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(2);
  await page.getByRole("button", { name: "Lưu vào lịch sử" }).click();
  await expect(page.getByText("Đã lưu vào lịch sử.")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("mốc cuối nước video được lưu chính xác nhưng không diễn giải thành nhịp xoay", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/video");
  await importSession(page, { ...solvedSession, endMs: 1000, moves: [
    { move: "U'", startMs: 100, endMs: 100, confidence: 0.8 },
    { move: "R'", startMs: 600, endMs: 900, confidence: 0.9 },
  ] });
  await page.getByTestId("video-metrics").getByRole("button", { name: "Tôi đã đối chiếu các nước và mốc với video gốc" }).click();
  await expect(page.getByText(/Mốc thời điểm đơn lẻ không đo được thời lượng nước/)).toBeVisible();
  await page.getByRole("button", { name: "Lưu vào lịch sử" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByTestId("analysis-video-endpoints")).toBeVisible();
  await expect(dialog.getByTestId("analysis-pauses")).toHaveCount(0);
  await expect(dialog.getByText(/chỉ lưu mốc cuối nước/)).toBeVisible();
  await expect(dialog.getByText("1.00s")).toBeVisible();
  const record = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]")[0]);
  expect(record).toMatchObject({ source: "video", elapsedMs: 1000, solution: "U' R'", moveTimes: [100, 900] });
});

test("gắn và gỡ video tham chiếu cục bộ cho bản nháp đã nhập", async ({ page }) => {
  await page.goto("/video");
  await importSession(page, solvedSession);
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"))).not.toBeNull();
  const draftBefore = await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"));
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: /Gắn video tham chiếu để soát/ }).click(),
  ]);
  await chooser.setFiles(path.join(fixtureDir, "tiny-solve.webm"));
  await expect(page.getByText(/Trang không thể xác minh đây là video gốc/)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("video")).toBeVisible();
  await expect(page.getByTestId("video-reading")).toHaveCount(0);
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"))).toBe(draftBefore);
  const metrics = page.getByTestId("video-metrics");
  const rate = page.getByTestId("video-metrics-rate");
  await metrics.getByRole("button", { name: "Tôi đã đối chiếu các nước và mốc với video gốc" }).click();
  await expect(rate).not.toContainText("—");
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByRole("button", { name: "Sửa từng nước" }).click();
  // Use the real attached local media clock, not a mocked time or the recognizer.
  const video = page.locator("video");
  await video.evaluate((el: HTMLVideoElement) => {
    el.pause();
    el.currentTime = 0.25;
  });
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => !el.seeking && Math.round(el.currentTime * 1000))).toBe(250);
  await page.getByTestId("video-editor").getByRole("button", { name: "Đặt mốc nước 1 theo khung hình hiện tại" }).click();
  const correctedSession = { ...solvedSession, moves: [{ ...solvedSession.moves[0], startMs: 250, endMs: 250 }, solvedSession.moves[1]] };
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-video-draft-v1") ?? "{}").session)).toEqual(correctedSession);
  await expect(rate).toContainText("—");
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(2);
  const correctedDraft = await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"));
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByRole("button", { name: "Gỡ video tham chiếu" }).click();
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"))).toBe(correctedDraft);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]"))).toEqual([]);
});

test("chỉ số ETM/STM theo ký hiệu, TPS và khoảng trống cần xác nhận lại sau khi sửa", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/video");
  await importSession(page, {
    ...solvedSession,
    endMs: 2000,
    moves: [
      { move: "U'", startMs: 100, endMs: 200, confidence: 0.3 },
      { move: "R'", startMs: 700, endMs: 800, confidence: 1 },
      { move: "x", startMs: 900, endMs: 1000, confidence: 1 },
      { move: "y2", startMs: 1400, endMs: 1500, confidence: 1 },
    ],
  });
  const metrics = page.getByTestId("video-metrics");
  const rate = page.getByTestId("video-metrics-rate");
  await expect(metrics.getByText("ETM (gồm xoay khối)").locator("..")).toContainText("4");
  await expect(metrics.getByText("STM (xoay lớp)").locator("..")).toContainText("2");
  await expect(rate).toContainText("—");
  await expect(page.getByTestId("video-metrics-gaps")).toHaveCount(0);
  await metrics.getByRole("button", { name: "Tôi đã đối chiếu các nước và mốc với video gốc" }).click();
  await expect(rate).toContainText("1,00");
  await expect(page.getByTestId("video-metrics-gaps")).toContainText("2 khoảng trống theo mốc");
  await page.getByTestId("video-metrics-gaps").getByRole("button", { name: /Sau nước 1/ }).click();
  await expect(page.getByTestId("video-move-list").getByRole("button").first()).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByRole("button", { name: "Sửa từng nước" }).click();
  await page.getByTestId("video-editor").getByRole("button", { name: /Xóa nước 4/ }).click();
  await expect(rate).toContainText("—");
  await expect(page.getByTestId("video-metrics-gaps")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
});

test("không cho lưu khi lời giải chưa ra khối đã giải", async ({ page }) => {
  await page.goto("/video");
  await importSession(page, { ...solvedSession, moves: [solvedSession.moves[0]] });
  await expect(page.getByRole("button", { name: "Lưu vào lịch sử" })).toBeDisabled();
  await expect(page.getByText(/Chưa lưu được/)).toBeVisible();
});

test.describe("quay bằng camera", () => {
  test("quay trực tiếp rồi chuyển sang đọc video vừa quay", async ({ page }) => {
    await page.goto("/video");
    await page.getByRole("button", { name: "Quay trực tiếp" }).click();
    await expect(page.getByTestId("recorder")).toBeVisible();
    const start = page.getByRole("button", { name: "Bắt đầu quay" });
    await expect(start).toBeEnabled({ timeout: 10_000 });
    await start.click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "Dừng quay" }).click();
    // Camera giả không có khối Rubik nên đọc sẽ báo lỗi; điều cần kiểm là luồng đã chuyển sang đọc.
    await expect(page.getByTestId("video-reading").or(page.getByRole("alert"))).toBeVisible({ timeout: 15_000 });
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
  await page.getByRole("button", { name: "Dán link YouTube" }).click();
  await page.getByLabel("Dán link YouTube").fill("https://example.com/x");
  await page.getByRole("button", { name: "Mở", exact: true }).click();
  await expect(page.getByText("Không đọc được link YouTube này.")).toBeVisible();

  await page.getByLabel("Dán link YouTube").fill("https://youtu.be/dQw4w9WgXcQ");
  await page.getByRole("button", { name: "Mở", exact: true }).click();
  await expect(page.getByTestId("youtube-frame")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ytVideoId?: string }).__ytVideoId)).toBe("dQw4w9WgXcQ");
  expect(await page.evaluate(() => (window as unknown as { __ytHost?: string }).__ytHost)).toBe("https://www.youtube-nocookie.com");
});

test("chọn file video là đọc ngay, có tiến độ và cho phép hủy", async ({ page }) => {
  await page.goto("/video");
  await page.getByTestId("video-file").setInputFiles(path.join(fixtureDir, "tiny-solve.webm"));
  await expect(page.getByTestId("video-reading")).toBeVisible();
  await page.getByRole("button", { name: "Hủy" }).click();
  await expect(page.getByTestId("video-drop")).toBeVisible();
});

test("nút nước nghi ngờ nhảy tới nước đọc chưa chắc", async ({ page }) => {
  await page.goto("/video");
  await importSession(page, {
    ...solvedSession,
    moves: [
      { move: "U'", startMs: 100, endMs: 200, confidence: 1 },
      { move: "R'", startMs: 400, endMs: 500, confidence: 0.3 },
    ],
  });
  const next = page.getByTestId("video-next-flagged");
  await expect(next).toBeVisible();
  await next.click();
  await expect(page.getByTestId("video-move-list").locator("button").nth(1)).toHaveAttribute("data-flagged", "true");
});

test("link chia sẻ mở lại đúng danh sách nước", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/video");
  await importSession(page, solvedSession);
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByTestId("video-share").click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("#s=");
  await page.evaluate(() => localStorage.clear());
  await page.goto(link);
  await page.reload();
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(2);
});

test("sửa từng nước nằm trong nút Tùy chọn", async ({ page }) => {
  await page.goto("/video");
  await importSession(page, solvedSession);
  await expect(page.getByTestId("video-editor")).toHaveCount(0);
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByRole("button", { name: "Sửa từng nước" }).click();
  await expect(page.getByTestId("video-editor")).toBeVisible();
});

test("bỏ qua đọc tự động để nhập tay ngay trên video", async ({ page }) => {
  await page.goto("/video");
  await page.getByTestId("video-file").setInputFiles(path.join(fixtureDir, "tiny-solve.webm"));
  await page.getByRole("button", { name: "Nhập tay thay vì chờ" }).click();
  await expect(page.getByTestId("video-editor")).toBeVisible();
  await expect(page.locator("video")).toBeVisible();
  await page.getByLabel(/Nhập nước xoay/).fill("R");
  await page.getByLabel(/Nhập nước xoay/).press("Enter");
  const video = page.locator("video");
  await video.evaluate((el: HTMLVideoElement) => {
    el.currentTime = 1;
  });
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0.9);
  await page.getByLabel(/Nhập nước xoay/).fill("U R'");
  await page.getByLabel(/Nhập nước xoay/).press("Enter");
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Lưu vào lịch sử" })).toBeEnabled();
});

test("file video hỏng báo cách thử lại và trở về chọn video", async ({ page }) => {
  await page.goto("/video");
  await page.getByTestId("video-file").setInputFiles({
    name: "corrupt.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("not a media container"),
  });
  await expect(page.getByTestId("video-drop")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("alert")).toContainText(/codec|không tải hoặc tua/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length)).toBe(0);
  await expect(page.getByTestId("video-editor")).toHaveCount(0);
});
