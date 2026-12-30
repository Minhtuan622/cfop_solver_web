import { expect, test, type Page } from "@playwright/test";

const movesText = (page: Page) => page.getByRole("main").getByText(/^\d+ nước/).first();

for (const puzzle of ["2×2", "3×3", "4×4"]) {
  test(`Rubik ảo ${puzzle}: hoàn tác bằng nút và Ctrl+Z trả khối về như trước`, async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await page.goto("/play");
    await expect(page.locator(".interactive-cube-stage canvas").first()).toBeVisible({ timeout: 90_000 });
    if (puzzle !== "3×3") {
      await page.getByRole("main").getByRole("button", { name: "Tùy chọn" }).click();
      await page.getByRole("dialog").getByRole("radio", { name: new RegExp(`^${puzzle}`) }).click();
    }
    const undo = page.getByRole("button", { name: "Hoàn tác nước vừa xoay" });
    const pad = page.getByRole("group", { name: "Bàn nút xoay" });
    await expect(undo).toBeDisabled();
    await pad.getByRole("button", { name: "Xoay R", exact: true }).click();
    await pad.getByRole("button", { name: "Xoay U'", exact: true }).click();
    await expect(movesText(page)).toContainText("2 nước");
    await undo.click();
    await expect(movesText(page)).toContainText("1 nước");
    await page.keyboard.press("Control+z");
    await expect(movesText(page)).toContainText("0 nước");
    await expect(undo).toBeDisabled();
  });
}

test("Rubik ảo ở cửa sổ máy tính thấp: cả khối nằm trong màn hình", async ({ page }) => {
  for (const size of [{ width: 1024, height: 540 }, { width: 800, height: 541 }, { width: 1366, height: 650 }]) {
    await page.setViewportSize(size);
    await page.goto("/play");
    const canvas = page.locator(".interactive-cube-stage canvas").first();
    await expect(canvas).toBeVisible({ timeout: 90_000 });
    await expect(async () => {
      const box = (await canvas.boundingBox())!;
      expect(box.y + box.height, `${size.width}×${size.height}`).toBeLessThanOrEqual(size.height);
      expect(box.height).toBeGreaterThan(180);
    }).toPass({ timeout: 10_000 });
  }
});

test("Thư viện: tìm, mở luyện rồi Quay lại thấy đúng case ở đúng chỗ, còn từ khoá và bộ lọc", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn/catalog?set=cfop");
  const search = page.getByRole("searchbox", { name: "Tìm trường hợp" });
  await search.fill("perm");
  await page.getByRole("button", { name: "Bộ lọc" }).click();
  await page.getByRole("button", { name: "Tất cả trường hợp" }).click();
  await expect(page.getByRole("button", { name: "Chỉ chưa thuộc" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  const practice = page.getByRole("button", { name: "Luyện", exact: true }).nth(12);
  await practice.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  const before = (await practice.boundingBox())!.y;
  await practice.click();
  await expect(page.getByRole("region", { name: "Trường hợp đang học" })).toBeVisible({ timeout: 60_000 });
  await page.goBack();
  await expect(search).toHaveValue("perm");
  await expect(async () => expect(Math.abs((await practice.boundingBox())!.y - before)).toBeLessThan(40)).toPass({ timeout: 10_000 });
  await page.getByRole("button", { name: /Bộ lọc/ }).click();
  await expect(page.getByRole("button", { name: "Chỉ chưa thuộc" })).toHaveAttribute("aria-pressed", "true");
});

test("Lộ trình: từ bài có khối 3D sang bộ giải rồi Quay lại vẫn đúng dòng đang đọc", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/learn");
  await page.evaluate(() => {
    localStorage.setItem("cfop-learn-track-v1", "444");
    sessionStorage.setItem("cfop-learn-open", "p4-centers");
  });
  await page.goto("/learn");
  const link = page.locator("#lesson-p4-centers a[href]").last();
  await expect(link).toBeVisible();
  await expect(page.locator("#lesson-p4-centers canvas").first()).toBeVisible({ timeout: 60_000 });
  await link.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const before = (await link.boundingBox())!.y;
  await link.click();
  await page.waitForURL(/\/learn\/solve/);
  await page.waitForTimeout(1000);
  await page.goBack();
  await expect(async () => expect(Math.abs((await link.boundingBox())!.y - before)).toBeLessThan(40)).toPass({ timeout: 15_000 });
});

const videoSession = {
  scramble: "R U",
  inspection: "",
  startMs: 0,
  endMs: 900,
  moves: [
    { move: "U'", startMs: 100, endMs: 200, confidence: 1 },
    { move: "R'", startMs: 400, endMs: 500, confidence: 1 },
  ],
};
const importVideo = (page: Page, session: object) =>
  page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "s.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schema: "cfop-video-session", version: 1, session })),
  });
const savedSolves = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length as number);

test("Video: bấm Lưu liền hai cái chỉ ghi một lượt", async ({ page }) => {
  await page.goto("/video");
  await importVideo(page, videoSession);
  await page.getByRole("button", { name: "Lưu vào lịch sử" }).evaluate(button => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  await expect(page.getByText("Đã lưu vào lịch sử.")).toBeVisible();
  expect(await savedSolves(page)).toBe(1);
});

test("Video: mở link của người khác không ghi đè bản nháp đang có", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/video");
  await importVideo(page, videoSession);
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByTestId("video-share").click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.keyboard.press("Escape");
  await importVideo(page, { ...videoSession, scramble: "F", moves: [{ move: "F'", startMs: 100, endMs: 200, confidence: 1 }] });
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(1);
  const draft = () => page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"));
  const mine = await draft();
  await page.goto("/about");
  await page.goto(link);
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(2);
  await expect(page.getByText("Bản từ link không ghi đè bản nháp")).toBeVisible();
  expect(await draft()).toBe(mine);
  await page.getByRole("button", { name: "Mở bản nháp của mình" }).click();
  await expect(page.getByTestId("video-move-list").locator("button")).toHaveCount(1);
  expect(await savedSolves(page)).toBe(0);
});

test("Video: camera bị từ chối vẫn có đường quay về chọn tệp", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
  });
  await page.goto("/video");
  await page.getByRole("button", { name: "Quay trực tiếp" }).click();
  await expect(page.getByRole("button", { name: "Thử lại camera" })).toBeVisible();
  await page.getByRole("button", { name: "Chọn tệp video" }).click();
  await expect(page.getByTestId("video-drop")).toBeVisible();
});

test("Sổ khối: xoá khối xong focus về nút Thêm khối, lượt cũ còn nguyên", async ({ page }) => {
  await page.goto("/cubes");
  for (const name of ["Khối một", "Khối hai"]) {
    await page.getByRole("button", { name: "Thêm khối" }).click();
    await page.getByLabel("Tên khối").fill(name);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
  await page.getByRole("article").nth(1).getByRole("button", { name: "Sửa khối" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xoá khối" }).click();
  await page.getByRole("button", { name: "Xoá khối", exact: true }).last().click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Thêm khối" })).toBeFocused();
});

test("Xem lại: chữ 200% trên màn hẹp, thời gian, số nước và TPS vẫn nằm trọn trong thẻ", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/replay?event=222&scramble=R%20U%20F%27&solution=F%20U%27%20R%27&ms=6012340");
  const stats = page.locator("main dl").first();
  await expect(stats).toContainText("100:12.34", { timeout: 40_000 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await page.waitForTimeout(300);
  const outside = await stats.locator("dd").evaluateAll(values => values.filter(value => {
    const card = value.parentElement!.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(value);
    const text = range.getBoundingClientRect();
    return text.left < card.left - 0.5 || text.right > card.right + 0.5;
  }).map(value => value.textContent));
  expect(outside).toEqual([]);
});
