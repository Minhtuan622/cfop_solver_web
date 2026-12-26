import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * Force the browser's :active pseudo-state in its real stylesheet on a coarse
 * pointer context. Unlike an instant tap this holds the pressed style long
 * enough to measure even a transitioning transform. Actual taps below verify
 * navigation independently; forcing the CSS state never dispatches a click.
 */
async function expectStablePressedTarget(page: Page, control: Locator, minHeight: number) {
  await expect(control).toBeVisible();
  await control.scrollIntoViewIfNeeded();
  const before = (await control.boundingBox())!;
  expect(before.height).toBeGreaterThanOrEqual(minHeight);
  expect(before.width).toBeGreaterThanOrEqual(44);
  const highlight = await control.evaluate(node => getComputedStyle(node).getPropertyValue("-webkit-tap-highlight-color"));
  expect(highlight).not.toMatch(/^(transparent|rgba\(0,\s*0,\s*0,\s*0\))$/);
  expect(highlight).not.toBe("");

  const session = await page.context().newCDPSession(page);
  await control.evaluate(node => node.setAttribute("data-touch-feedback-probe", ""));
  try {
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const { root } = await session.send("DOM.getDocument");
    const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector: "[data-touch-feedback-probe]" });
    expect(nodeId).toBeGreaterThan(0);
    try {
      await session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
      // Existing controls may transition over 150ms. Measure after the state settles.
      await page.waitForTimeout(250);
      const pressed = (await control.boundingBox())!;
      expect(Math.abs(pressed.width - before.width)).toBeLessThan(0.5);
      expect(Math.abs(pressed.height - before.height)).toBeLessThan(0.5);
      expect(pressed.width).toBeGreaterThanOrEqual(44);
      expect(pressed.height).toBeGreaterThanOrEqual(minHeight);
    } finally {
      await session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
    }
  } finally {
    await control.evaluate(node => node.removeAttribute("data-touch-feedback-probe"));
    await session.detach();
  }
}

test.describe("phone portrait touch targets", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("larger settings rows and bottom tabs retain 56px targets, including while pressed", async ({ page }) => {
    await page.goto("/settings");
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    const appearance = page.getByRole("button", { name: "Giao diện", exact: true });
    // Both have min-h-14 (56px): a global 44px floor must not override this.
    await expectStablePressedTarget(page, appearance, 56);
    const more = page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Thêm", exact: true });
    await expectStablePressedTarget(page, more, 56);
    await more.tap();
    await expect(page.getByRole("dialog", { name: "Các mục khác" })).toBeVisible();
  });
});

test.describe("phone landscape touch targets", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  test("compact tab stays at least 44px, Feature Finder needs three navigation actions", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("cfop-theme", "dark"));
    await page.goto("/history");
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const more = page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Thêm", exact: true });
    await expectStablePressedTarget(page, more, 44);
    await more.tap();
    const dialog = page.getByRole("dialog", { name: "Các mục khác" });
    const finder = dialog.locator("[data-feature-finder]");
    await finder.getByRole("searchbox").fill("cai dat timer");
    await finder.locator('a[href="/settings?group=timer"]').tap();
    await expect(page).toHaveURL(/\/settings\?group=timer$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  });
});

test.describe("tablet touch targets", () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
  test("44px icon on left navigation does not shrink on press; Feature Finder remains reachable", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("cfop-tablet-nav-position", "left");
      localStorage.setItem("cfop-ui-style", JSON.stringify({ style: "brutal", updatedAt: Date.now() }));
    });
    await page.goto("/settings");
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await expect(page.locator("html")).toHaveAttribute("data-style", "brutal");
    const left = page.locator('[data-app-nav="left"]');
    const opener = left.getByRole("button", { name: "Tìm tính năng", exact: true });
    await expectStablePressedTarget(page, opener, 44);
    await opener.tap();
    const dialog = page.getByRole("dialog", { name: "Tìm tính năng" });
    const finder = dialog.locator("[data-feature-finder]");
    await finder.getByRole("searchbox").fill("rubik coach");
    await finder.getByRole("link", { name: "Rubik Coach", exact: true }).tap();
    await expect(page).toHaveURL(/\/coach$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  });
});
