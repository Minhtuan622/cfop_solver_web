import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

/** Kiểm tra chéo giữa các trang: vùng chạm (F08) và độ tương phản (F10). */

const INTERACTIVE =
  "a[href],button,[role=button],[role=tab],[role=switch],input:not([type=hidden]),select,textarea,summary,[role=menuitem]";

/** Điều khiển đứng riêng nhỏ hơn 44px. Liên kết nằm trong dòng chữ là ngoại lệ nên bỏ qua. */
async function undersizedTargets(page: Page) {
  return page.evaluate(selector => {
    const found: string[] = [];
    for (const element of document.querySelectorAll(selector)) {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (rect.width === 0 || rect.height === 0 || style.visibility === "hidden" || style.display === "none") continue;
      if (element.closest(".sr-only, [data-sonner-toaster]")) continue;
      if (element.matches("a.sr-only") || (rect.width <= 2 && rect.height <= 2)) continue;
      if (element.matches("a") && style.display === "inline") continue;
      // Liên kết phủ cả thẻ bằng ::after: vùng chạm là cả thẻ, không phải dòng chữ.
      const stretched = getComputedStyle(element, "::after");
      if (stretched.content !== "none" && stretched.position === "absolute" && stretched.top === "0px" && stretched.bottom === "0px") continue;
      if (rect.height < 43.5 || rect.width < 43.5) {
        const label = (element.getAttribute("aria-label") || element.textContent || "").trim().slice(0, 24);
        found.push(`${element.tagName.toLowerCase()}:${label} ${Math.round(rect.width)}x${Math.round(rect.height)}`);
      }
    }
    return found;
  }, INTERACTIVE);
}

/** Cuộn dọc đưa điều khiển vào giữa rồi lấy mẫu từng 1px trên đường ngang qua tâm. */
async function hitRatio(target: Locator) {
  await target.evaluate(element => element.scrollIntoView({ block: "center", inline: "nearest" }));
  return target.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    let hit = 0;
    let total = 0;
    for (let x = Math.ceil(rect.left) + 1; x < Math.floor(rect.right) - 1; x += 1) {
      total += 1;
      const at = document.elementFromPoint(x, y);
      if (at && element.contains(at)) hit += 1;
    }
    return total ? hit / total : 0;
  });
}

async function seedSolves(page: Page, count: number) {
  await page.addInitScript(count => {
    const solve = { inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
    localStorage.setItem(
      "cfop-solve-history-v1",
      JSON.stringify(
        Array.from({ length: count }, (_, index) => ({ ...solve, id: `s${index}`, createdAt: Date.now() - index * 1000, elapsedMs: 9_000 + index * 137, input: "R U R' U'" })),
      ),
    );
  }, count);
}

test.describe("vùng chạm trên máy tính bảng cảm ứng", () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true });

  test("logo về trang chủ đủ 44×44", async ({ page }) => {
    await page.goto("/learn/solve");
    const logo = page.locator("header[data-app-nav] a").first();
    const box = (await logo.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(43.5);
    expect(box.height).toBeGreaterThanOrEqual(43.5);
  });
});

test.describe("vùng chạm trên điện thoại", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const route of ["/about", "/licenses", "/contact", "/donate", "/wca", "/community/explore"]) {
    test(`điều khiển đứng riêng trên ${route} đủ 44px`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      expect(await undersizedTargets(page)).toEqual([]);
    });
  }
});

test.describe("nút tùy chọn khi chữ gốc 200%", () => {
  test.use({ hasTouch: true, isMobile: true });

  const cases = [
    { route: "/history", name: /^Tùy chọn lượt/ },
    { route: "/play", name: /^Tùy chọn$/ },
    { route: "/daily", name: /^Tùy chọn$/ },
  ];

  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 568, height: 320 }]) {
    for (const { route, name } of cases) {
      test(`${route} ở ${viewport.width}×${viewport.height}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await seedSolves(page, 48);
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
        const button = page.getByRole("button", { name }).first();
        await expect(button).toBeVisible();
        const geometry = await button.evaluate(element => {
          const rect = element.getBoundingClientRect();
          const chain: string[] = [];
          for (let node: Element | null = element.parentElement; node && node !== document.body; node = node.parentElement) {
            const box = node.getBoundingClientRect();
            if (box.width > window.innerWidth + 1) chain.push(`${node.tagName}.${node.className.toString().slice(0, 90)} = ${Math.round(box.width)}`);
          }
          return `nút ${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.width)}×${Math.round(rect.height)}; trang rộng ${document.documentElement.scrollWidth}/${window.innerWidth}; ${chain.slice(-4).join(" | ")}`;
        });
        await expect.poll(() => hitRatio(button), { message: geometry }).toBeGreaterThan(0.9);
      });
    }
  }
});

const SAMPLE = "/learn/solve?k=cfop&s=R+U+R%27+U%27+L2+D+F2+U+R2+B%27+L+F%27";

for (const theme of ["light", "dark"] as const) {
  test.describe(`tương phản — ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(theme => localStorage.setItem("cfop-theme", theme), theme);
    });

    test("thanh giai đoạn lời giải đọc được trước và sau khi đi một nước", async ({ page }) => {
      await page.goto(SAMPLE);
      const bar = page.getByRole("list", { name: "Các giai đoạn của lời giải" });
      await expect(bar).toBeVisible();
      for (const step of [0, 1]) {
        if (step) await page.getByRole("button", { name: /^Tiếp/ }).first().click();
        await page.waitForTimeout(600);
        const { violations } = await new AxeBuilder({ page }).include('ol[aria-label="Các giai đoạn của lời giải"]').withRules(["color-contrast"]).analyze();
        expect(violations.flatMap(violation => violation.nodes.map(node => node.failureSummary))).toEqual([]);
      }
    });

    for (const lane of ["fto", "fto2"]) {
      test(`dòng ghi nguồn hình ở nhánh ${lane} đọc được`, async ({ page }) => {
        await page.goto(`/learn/review?lane=${lane}`);
        await expect(page.getByRole("link", { name: "CubeRoot" }).first()).toBeAttached();
        const { violations } = await new AxeBuilder({ page }).include("#main-content").withRules(["color-contrast"]).analyze();
        const sources = violations.flatMap(violation => violation.nodes).filter(node => node.html.includes("CubeRoot"));
        expect(sources.map(node => node.failureSummary)).toEqual([]);
      });
    }
  });
}

test("tên mục đang xem ở trang WCA nằm trên một dòng khi còn chỗ", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/wca?tab=rankings");
  const picker = page.getByRole("button", { name: /Bảng xếp hạng/ }).first();
  await expect(picker).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect((await picker.boundingBox())!.height).toBeLessThan(50);
});
