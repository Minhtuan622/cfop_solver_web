import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

test("History links directly to an exact local timed solve on mobile, leaving history and standalone draft unchanged", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (localStorage.getItem("cfop-solve-history-v1")) return;
    const solve = { createdAt: Date.now(), inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
      { ...solve, id: "other", elapsedMs: 20_000, input: "F R" },
      { ...solve, id: "target", elapsedMs: 12_340, input: "R U" },
    ]));
    localStorage.setItem("cfop-video-draft-v1", JSON.stringify({ version: 1, session: { scramble: "F", inspection: "", startMs: null, endMs: null, moves: [] } }));
  });
  await page.goto("/history");
  const historyBefore = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
  const draftBefore = await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"));
  await page.getByRole("region", { name: /Danh sách lượt giải/ }).getByRole("button", { name: /12\.34/ }).click();
  const preview = page.locator('[data-testid="history-video-preview"]:visible');
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute("href", "/video#solve=target");
  await preview.click();
  await expect(page).toHaveURL(/\/video#solve=target$/);
  await expect(page.getByTestId("known-video-preview")).toBeVisible();
  await expect(page.getByTestId("known-video-scramble")).toHaveText("R U");
  await expect(page.getByText("00:12.34", { exact: true })).toBeVisible();
  await expect(page.getByText(/Chỉ là bản xem thử chưa xác minh/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Lưu vào lịch sử" })).toHaveCount(0);
  const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis", "tiny-solve.webm");
  await page.getByTestId("known-video-file").setInputFiles(fixture);
  await expect(page.getByTestId("known-video-read")).toBeDisabled();
  await page.getByRole("button", { name: "Trắng trên, xanh lá trước" }).click();
  await expect(page.getByTestId("known-video-read")).toBeEnabled();
  await expect(page.getByTestId("known-video-cube-net")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.getByRole("link", { name: "Về Kết quả" }).click();
  await expect(page).toHaveURL(/\/history$/);
  expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(historyBefore);
  expect(await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"))).toBe(draftBefore);
});

test("known Timer video reference is opt-in, compares the same grip and never saves a solve", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const solve = { id: "reference", createdAt: Date.now(), input: "R U", elapsedMs: 12_340, inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([solve]));
    localStorage.setItem("cfop-video-draft-v1", JSON.stringify({ version: 1, session: { scramble: "F", inspection: "", startMs: null, endMs: null, moves: [] } }));
  });
  const wasmRequests: string[] = [];
  page.on("request", request => { if (/solver_wasm_bg[^/]*\.wasm/.test(request.url())) wasmRequests.push(request.url()); });
  await page.goto("/video#solve=reference");
  const historyBefore = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
  const draftBefore = await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"));
  // Synthetic video fixture + manually typed known test sequence, not recognition accuracy.
  const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis", "tiny-solve.webm");
  await page.getByTestId("known-video-file").setInputFiles(fixture);
  await page.getByRole("button", { name: "Trắng dưới, xanh lá trước (z2)" }).click();
  await page.getByLabel(/Nhập nước xoay/).fill("D' L' x");
  await page.getByLabel(/Nhập nước xoay/).press("Enter");
  const compare = page.getByTestId("video-reference");
  await expect(compare.getByRole("button", { name: "Tạo lời giải tham khảo" })).toHaveCount(0);
  expect(wasmRequests).toEqual([]);
  await compare.getByRole("button", { name: "Tôi đã soát đúng clip, hướng cầm và từng nước" }).click();
  expect(wasmRequests).toEqual([]);
  await compare.getByRole("button", { name: "Tạo lời giải tham khảo" }).click();
  const result = page.getByTestId("video-reference-result");
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result.getByRole("table", { name: "Số nước của hai chuỗi" }).getByRole("row", { name: /ETM.*3.*2/ })).toBeVisible();
  await expect(result.getByRole("table", { name: /Mốc trạng thái/ }).getByRole("row", { name: /Giải xong.*2.*2/ })).toBeVisible();
  await page.getByTestId("video-editor").getByRole("button", { name: "Xóa nước 3" }).click();
  await expect(result).toHaveCount(0);
  await expect(compare.getByRole("button", { name: "Tôi đã soát đúng clip, hướng cầm và từng nước" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(historyBefore);
  expect(await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"))).toBe(draftBefore);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("local playback and reconstructed token boundaries stay in sync on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{ id: "sync", createdAt: Date.now(), input: "R U", elapsedMs: 12_340, inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" }]));
  });
  await page.goto("/video#solve=sync");
  const before = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
  const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis", "tiny-solve.webm");
  await page.getByTestId("known-video-file").setInputFiles(fixture);
  await page.getByRole("button", { name: "Trắng trên, xanh lá trước" }).click();
  const video = page.locator("video");
  await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);
  const seek = async (seconds: number) => {
    await video.evaluate((element, value) => {
      const media = element as HTMLVideoElement;
      media.pause();
      media.currentTime = value;
    }, seconds);
    await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).seeking)).toBe(false);
  };
  // Synthetic fixture, manually entered timing to test UI; not recognition/pose evidence.
  await seek(1);
  const input = page.getByLabel(/Nhập nước xoay/);
  await input.fill("U'");
  await input.press("Enter");
  await seek(2);
  await input.fill("R'");
  await input.press("Enter");
  const replay = page.getByTestId("video-replay");
  const cursor = page.getByTestId("video-replay-cursor");
  await expect(cursor).toHaveAttribute("data-step", "2");
  await seek(1.5);
  await expect(cursor).toHaveAttribute("data-step", "1");
  await seek(0.5);
  await expect(cursor).toHaveAttribute("data-step", "0");
  const toggle = replay.getByRole("button", { name: "Xem 3D" });
  await expect(toggle).toBeVisible();
  expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await toggle.click();
  await expect(replay.getByRole("button", { name: "Xem sơ đồ" })).toBeVisible();
  await expect(replay.getByLabel("Mô hình Rubik 3D của bạn").or(replay.getByText(/Không tải được mô hình 3D/))).toBeVisible({ timeout: 20_000 });
  await seek(2.5);
  await expect(cursor).toHaveAttribute("data-step", "2");
  await expect(replay.getByRole("button", { name: "Xem sơ đồ" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(before);
});

test.describe("narrow touch video controls", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 } });
  test("review controls and every move key have 44px targets without horizontal overflow", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{ id: "touch", createdAt: Date.now(), input: "R U", elapsedMs: 12_340, inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" }]));
    });
    await page.goto("/video#solve=touch");
    const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis", "tiny-solve.webm");
    await page.getByTestId("known-video-file").setInputFiles(fixture);
    await page.getByRole("button", { name: "Trắng trên, xanh lá trước" }).tap();
    const video = page.getByTestId("known-video-preview").locator("video");
    await expect(video).toHaveCount(1);
    await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const controls = page.getByTestId("video-playback-controls");
    const editor = page.getByTestId("video-editor");
    const pad = editor.getByRole("group", { name: "Bàn phím nước xoay" });
    await expect(controls.getByRole("button")).toHaveCount(7);
    const rate = controls.getByRole("combobox", { name: "Tần số bước (FPS)" });
    await expect(rate).toHaveCount(1);
    await expect(pad.getByRole("button")).toHaveCount(18);
    await expect(pad.getByRole("radio")).toHaveCount(3);
    const input = editor.getByLabel(/Nhập nước xoay/);
    await input.fill("U'");
    await input.press("Enter");
    const remove = editor.getByRole("button", { name: "Xóa nước 1" });
    await expect(remove).toBeVisible();
    for (const button of [...await controls.getByRole("button").all(), rate, ...await pad.getByRole("button").all(), ...await pad.getByRole("radio").all(), remove]) {
      const rect = await button.boundingBox();
      expect(rect?.width).toBeGreaterThanOrEqual(44);
      expect(rect?.height).toBeGreaterThanOrEqual(44);
    }
    const keys = await pad.getByRole("button").evaluateAll(elements => elements.map(element => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    }));
    expect(keys).toHaveLength(18);
    for (const key of keys) {
      expect(key.width).toBeGreaterThanOrEqual(44);
      expect(key.height).toBeGreaterThanOrEqual(44);
    }
    // Atomic snapshot: sequential boundingBox calls can span a viewport/layout shift.
    for (let start = 0; start < keys.length; start += 3) {
      expect(keys[start].y).toBe(keys[start + 1].y);
      expect(keys[start].y).toBe(keys[start + 2].y);
      expect(keys[start].x).toBeLessThan(keys[start + 1].x);
      expect(keys[start + 1].x).toBeLessThan(keys[start + 2].x);
      if (start > 0) expect(keys[start].y).toBeGreaterThan(keys[start - 3].y);
    }
    await pad.getByRole("button", { name: "R", exact: true }).tap();
    await expect(editor.getByRole("button", { name: "Xóa nước 2" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });
});


test("video step rate is selectable, accessible and responsive", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{ id: "rate", createdAt: Date.now(), input: "R U", elapsedMs: 12340, inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" }])));
  await page.goto("/video#solve=rate");
  const before = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
  const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis", "tiny-solve.webm");
  await page.getByTestId("known-video-file").setInputFiles(fixture);
  await page.getByRole("button", { name: "Trắng trên, xanh lá trước" }).click();
  const video = page.getByTestId("known-video-preview").locator("video");
  await expect.poll(() => video.evaluate(e => (e as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const controls = page.getByTestId("video-playback-controls");
  const rate = controls.getByRole("combobox", { name: "Tần số bước (FPS)" });
  const at = async (target: number) => {
    await expect.poll(() => video.evaluate((e, t) => {
      const v = e as HTMLVideoElement;
      return v.seeking ? Infinity : Math.abs(v.currentTime - t);
    }, target)).toBeLessThan(0.005);
  };
  for (const [width, height, fps] of [[320, 640, 24], [844, 390, 25], [820, 1180, 50], [1440, 900, 120]]) {
    await page.setViewportSize({ width, height });
    await expect(controls.getByRole("button")).toHaveCount(7);
    const rect = await rate.boundingBox();
    expect(rect?.width).toBeGreaterThanOrEqual(44);
    expect(rect?.height).toBeGreaterThanOrEqual(44);
    await rate.click();
    await expect(page.getByRole("option")).toHaveCount(6);
    await page.getByRole("option", { name: fps + " fps", exact: true }).click();
    await expect(rate).toContainText(fps + " fps");
    await video.evaluate(e => { const v = e as HTMLVideoElement; v.pause(); v.currentTime = 1; });
    await at(1);
    await controls.getByRole("button", { name: "Tiến bước thời gian (xấp xỉ một khung)" }).click();
    await at(1 + 1 / fps);
    await controls.getByRole("button", { name: "Lùi bước thời gian (xấp xỉ một khung)" }).click();
    await at(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(before);
});
