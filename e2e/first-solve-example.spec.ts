import { expect, test } from "@playwright/test";

const sample = "R U R' U' L2 D F2 U R2 B' L F'";
const draft = "UUUUUUFFFUBBRRRRRRRRRFFDFFDDDBDDBDDBFFDLLLLLLLLLUBBUBB";

for (const viewport of [
  { width: 320, height: 640, touch: true, language: "vi" },
  { width: 820, height: 1180, touch: true, language: "en" },
  { width: 1440, height: 900, touch: false, language: "en" },
] as const) {
  test.describe(`guest first solve ${viewport.width}×${viewport.height}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: viewport.touch,
      isMobile: viewport.touch,
    });

    test("one explicit action leads to a real playable solution, without a cube or a login", async ({ page }) => {
      test.setTimeout(180_000);
      await page.addInitScript(({ language, draft }) => {
        localStorage.setItem("cfop-language", language);
        sessionStorage.setItem("cfop-solver-state-draft", draft);
      }, { language: viewport.language, draft });
      await page.route("**/api/trpc/cfopAccount.me**", route =>
        route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) }),
      );
      await page.goto("/");
      const vi = viewport.language === "vi";
      const trySample = page.getByRole("link", { name: vi ? "Thử giải mẫu CFOP" : "Try a sample CFOP solve" });
      await expect(trySample).toBeVisible();
      await expect(trySample).toHaveAccessibleDescription(vi ? /Không cần Rubik thật/ : /No physical cube needed/);
      const box = (await trySample.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

      if (viewport.touch) await trySample.tap();
      else {
        await trySample.focus();
        await page.keyboard.press("Enter");
      }
      await expect(page).toHaveURL(/\/learn\/solve\?k=cfop&s=/);
      expect(new URL(page.url()).searchParams.get("s")).toBe(sample);
      const moves = page.getByTestId("follow-moves");
      await expect(moves).toBeVisible({ timeout: 120_000 });
      // Actual computed moves, not a static screenshot or an already-solved result.
      expect(await moves.getByRole("button").count()).toBeGreaterThan(0);
      const next = page.getByRole("region", { name: vi ? "Làm theo" : "Follow along" }).getByRole("button", { name: vi ? "Tiếp" : "Next", exact: true });
      await next.click();
      await expect(moves.locator('[aria-current="step"]')).toHaveCount(1);
      expect(await page.evaluate(() => sessionStorage.getItem("cfop-solver-state-draft"))).toBe(draft);
      expect(await page.evaluate(() => localStorage.getItem("cfop-experience-v1"))).toBeNull();
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]"))).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

      if (viewport.width === 1440) {
        // Continuing needs no account or new workflow: use the existing wizard step.
        await page.getByRole("navigation", { name: "Solver steps" })
          .getByRole("button", { name: "Enter your cube" }).click();
        const field = page.locator("#home-scramble");
        await expect(field).toHaveValue(sample);
        const ownScramble = "R U R' U'";
        await field.fill(ownScramble);
        await page.getByRole("button", { name: "Solve my cube" }).click();
        await expect(moves).toBeVisible({ timeout: 120_000 });
        const share = page.getByRole("button", { name: "Share link" });
        await expect(share).toHaveAttribute("data-share-url", /s=R\+U\+R%27\+U%27$/);
        expect(await page.evaluate(() => sessionStorage.getItem("cfop-solver-state-draft"))).toBe(draft);

        // The normal landing route still opens the method chooser, not this example.
        await page.goBack();
        await expect(page.getByRole("link", { name: "Try a sample CFOP solve" })).toBeVisible();
        await page.getByRole("navigation", { name: "Explore" }).getByRole("link", { name: /Solver/ }).click();
        await expect(page).toHaveURL(/\/learn\/solve$/);
        await expect(page.getByRole("group", { name: "Solving method" })).toBeVisible();
        await expect(moves).toHaveCount(0);
      }
    });
  });
}
