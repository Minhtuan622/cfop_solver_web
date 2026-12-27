import { expect, test, type Page } from "@playwright/test";
import { pickView } from "./helpers/pickView";

test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

/**
 * Read all related rectangles together in the browser. Follow scrolls itself
 * into view on a phone and the app uses smooth scrolling; separate boundingBox
 * awaits can otherwise compare coordinates from different scroll positions.
 * Two consecutive frames also cover the responsive relayout after rotation.
 */
async function expectFollowLayout(page: Page, layout: "stacked" | "landscape" | "tablet") {
  await expect(async () => {
    const { first, second } = await page.locator("[data-follow]").evaluate(async root => {
      const rect = (selector: string) => {
        const element = root.querySelector(selector);
        if (!element) throw new Error(`Missing follow geometry: ${selector}`);
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      const read = () => ({
        stage: rect("[data-follow-stage]"),
        guide: rect("[data-follow-guide]"),
        preview: rect("[data-solution-stage]"),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      });
      const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      await frame();
      const first = read();
      await frame();
      return { first, second: read() };
    });
    // Require an actual, stable layout rather than betting on a moment during
    // the scroll or a transient state while the viewport is being resized.
    for (const name of ["stage", "guide", "preview"] as const) {
      expect(second[name].width, `${name} width`).toBeGreaterThan(0);
      expect(second[name].height, `${name} height`).toBeGreaterThan(0);
      for (const axis of ["x", "y", "width", "height"] as const) {
        expect(Math.abs(first[name][axis] - second[name][axis]), `${name}.${axis} settled`).toBeLessThanOrEqual(1);
      }
    }
    const { stage: a, guide: b, preview, overflow } = second;
    expect(overflow).toBeLessThanOrEqual(2);
    if (layout === "landscape") {
      expect(a.x + a.width).toBeLessThanOrEqual(b.x + 2);
      expect(b.width).toBeGreaterThan(a.width);
      expect(preview.height).toBeLessThan(200);
    } else {
      expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(2);
      expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 2);
      if (layout === "tablet") expect(preview.height).toBeGreaterThan(300);
    }
  }).toPass({ timeout: 10_000 });
}

// A deterministic geometry regression: scrolling between two independent
// bounding boxes reproduces the false overlap even with a real 24px grid gap.
// The shared-frame check must still confirm the strictly stacked layout.
test("stacked geometry is measured in a common frame, not across scroll positions", async ({ page }) => {
  await page.setContent(`
    <!DOCTYPE html><html><head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>html,body{margin:0} [data-follow]{display:grid; gap:24px; margin:0 8px}</style></head><body>
    <div style="height:100px"></div>
    <main data-follow>
      <section data-follow-stage style="height:320px"><div data-solution-stage style="height:200px"></div></section>
      <section data-follow-guide style="height:300px"></section>
    </main>
    <div style="height:500px"></div></body></html>
  `);
  const earlierStage = (await page.locator("[data-follow-stage]").boundingBox())!;
  await page.evaluate(() => window.scrollTo(0, 75));
  expect(await page.evaluate(() => window.scrollY)).toBe(75);
  const laterGuide = (await page.locator("[data-follow-guide]").boundingBox())!;
  expect(laterGuide.y).toBeLessThan(earlierStage.y + earlierStage.height - 2);
  await expectFollowLayout(page, "stacked");
});

test("Follow keeps the cube beside the wider guide in short landscape and offers direct phase selection", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({
      crossColor: "D", opening: "cross", lastLayer: "oll_pll",
    }));
  });
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /^CFOP/ }).click();
  await pickView(page, "Ký hiệu scramble");
  await page.locator("#home-scramble").fill("R U R' U' L2 D F2 U R2 B' L F'");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 120_000 });
  const guide = page.locator("[data-follow-guide]");
  const preview = page.locator("[data-solution-stage]");
  const picker = page.getByRole("combobox", { name: "Chọn bước lời giải" });
  await expectFollowLayout(page, "stacked");
  await picker.tap();
  const options = page.getByRole("option");
  await expect(options).toHaveCount(7);
  for (const phase of ["Cross", "F2L 1", "F2L 2", "F2L 3", "F2L 4", "OLL", "PLL"]) {
    await expect(page.getByRole("option", { name: phase, exact: true })).toHaveCount(1);
  }
  await page.getByRole("option", { name: "PLL", exact: true }).tap();
  await expect(picker).toHaveText("PLL");

  await page.setViewportSize({ width: 844, height: 390 });
  await expectFollowLayout(page, "landscape");
  const next = guide.getByRole("button", { name: "Tiếp", exact: true });
  await next.scrollIntoViewIfNeeded();
  const cube = (await preview.boundingBox())!;
  expect(cube.y).toBeLessThan(390);
  expect(cube.y + cube.height).toBeGreaterThan(0);
  expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const moves = page.getByTestId("follow-moves");
  await expect(moves.locator("li").nth(0).getByRole("button")).toHaveAttribute("aria-current", "step");
  await next.tap();
  await expect(moves.locator("li").nth(1).getByRole("button")).toHaveAttribute("aria-current", "step");

  await page.setViewportSize({ width: 820, height: 1180 });
  await expectFollowLayout(page, "tablet");
  await expect(picker).toHaveText("PLL");
  await page.getByText("Xem cả lời giải", { exact: true }).tap();
  await expect(guide.getByRole("button", { name: /^7 PLL$/ })).toBeVisible();
});

// A mouse-driven narrow desktop has a real 5:7 Follow layout. The summary
// must use the available normal-flow row instead of reserving space for the
// absent view picker or overlaying the cube when it wraps.
test.describe("desktop Follow summary", () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: false, isMobile: false });
  test("uses the full stage row without covering the cube", async ({ page }) => {
    test.setTimeout(180_000);
    await page.addInitScript(() => {
      localStorage.setItem("cfop-language", "vi");
      localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor: "D", opening: "cross" }));
    });
    await page.goto("/learn/solve?k=cfop&s=R");
    await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 120_000 });
    const stage = page.locator("[data-follow-stage]");
    const summary = stage.locator("[data-solver-stage-summary]");
    await expect(summary).toBeVisible();
    await expect(summary).toHaveCSS("position", "static");
    for (const viewport of [{ width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport);
      await expect(async () => {
        const rects = await page.locator("[data-follow]").evaluate(root => {
          const get = (sel: string) => {
            const { x, y, width, height } = root.querySelector(sel)!.getBoundingClientRect();
            return { x, y, width, height };
          };
          return {
            stage: get("[data-follow-stage]"), guide: get("[data-follow-guide]"),
            summary: get("[data-solver-stage-summary]"), cube: get("[data-solution-stage]"),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        expect(rects.overflow).toBeLessThanOrEqual(2);
        expect(rects.guide.width).toBeGreaterThan(rects.stage.width);
        expect(rects.stage.x + rects.stage.width).toBeLessThanOrEqual(rects.guide.x + 2);
        expect(rects.summary.width).toBeGreaterThan(rects.stage.width * 0.65);
        expect(rects.summary.y + rects.summary.height).toBeLessThanOrEqual(rects.cube.y + 1);
      }).toPass({ timeout: 10_000 });
    }
  });
});
