import { expect, test } from "@playwright/test";

test("thanh điều hướng phẳng và dính trên cùng khi cuộn", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  // Trang Học thêm (Thư viện) đủ dài để cuộn ở khung 1080px; trang Giải giờ ngắn hơn.
  await page.goto("/learn/review?lane=cfop");

  const bar = page.locator("header").first();
  await expect(bar).toBeVisible();

  const before = await bar.boundingBox();
  expect(before).not.toBeNull();

  // Trên máy tính trang cuộn bên trong main (data-page-scroll) hoặc trong cột con của nó; ở màn khác thì cửa sổ cuộn.
  // Cuộn cái đang thật sự cuộn được, rồi kiểm tra thanh điều hướng vẫn đứng yên.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          if (document.documentElement.scrollHeight > window.innerHeight + 1) return true;
          const main = document.querySelector<HTMLElement>("[data-page-scroll]");
          if (!main) return false;
          return [main, ...main.querySelectorAll<HTMLElement>("*")].some(element => {
            const overflow = getComputedStyle(element).overflowY;
            return (overflow === "auto" || overflow === "scroll") && element.scrollHeight > element.clientHeight + 1;
          });
        }),
      { timeout: 15_000 }
    )
    .toBe(true);

  const scrolled = () =>
    page.evaluate(() => {
      window.scrollBy(0, 600);
      const main = document.querySelector<HTMLElement>("[data-page-scroll]");
      const boxes = main ? [main, ...main.querySelectorAll<HTMLElement>("*")] : [];
      let total = window.scrollY;
      for (const element of boxes) {
        const overflow = getComputedStyle(element).overflowY;
        if ((overflow === "auto" || overflow === "scroll") && element.scrollHeight > element.clientHeight + 1) {
          element.scrollTop += 600;
          total += element.scrollTop;
        }
      }
      return total;
    });
  await expect.poll(scrolled).toBeGreaterThan(0);

  const styles = await bar.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      backdropFilter: style.backdropFilter,
      boxShadow: style.boxShadow,
      backgroundColor: style.backgroundColor,
    };
  });

  expect(styles.backdropFilter).toBe("none");
  expect(styles.boxShadow).toBe("none");
  const alpha = Number(
    styles.backgroundColor.match(/\/\s*([\d.]+)\s*\)/)?.[1] ??
      styles.backgroundColor.match(/rgba\([^)]*,\s*([\d.]+)\s*\)/)?.[1] ??
      1
  );
  expect(alpha).toBe(1);

  const after = await bar.boundingBox();
  expect(after).not.toBeNull();
  expect(after!.y).toBeCloseTo(before!.y, 0);
});
