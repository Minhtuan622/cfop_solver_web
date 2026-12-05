import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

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
