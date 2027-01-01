import { expect, test } from "@playwright/test";
import { clippedText } from "./helpers/clippedText";
import { wsaFixture } from "./helpers/wsaFixture";

/** Chữ gốc 200% trên điện thoại 390 px, tên rất dài: những trang từng bị cắt nút, giờ, tên (W, S, A). */
const PAGES = [
  ["/wca", false], ["/wca/competitions/HCM2026", false], ["/wca/persons/2016ABCD01", false], ["/wca/compare?a=2016ABCD01&b=2018EFGH02", false], ["/community/tag/wca_c__hcm2026", false],
  ["/community/explore", true], ["/community/friends", true], ["/community/groups", true], ["/admin", true], ["/community/u/9", true], ["/community/g/5/comps/7?view=results&event=333", true],
  ["/settings?group=appearance", true], ["/settings?group=privacy", false], ["/profile?wca=loginUnverified", false], ["/donate", false], ["/about", false], ["/community/messages", true], ["/community/g/5?tab=members", true], ["/community/g/5?tab=ranking", true], ["/settings?group=account", true], ["/khong-co-trang-nay", false],
] as const;

for (const signedIn of [false, true])
  test(`chữ 200% ở 390 px, ${signedIn ? "đã đăng nhập" : "khách"}: không chữ nào bị cắt, không nút nào ra ngoài màn hình`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 390, height: 844 });
    // Trang trí theo mùa đổi theo ngày, không thuộc phần đang đo.
    await page.addInitScript(() => {
      localStorage.setItem("cfop-season-decor", "off");
      document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; });
    });
    await wsaFixture(page, { signedIn });
    for (const [path, needsAccount] of PAGES) {
      if (needsAccount !== signedIn) continue;
      await page.goto(path);
      await expect(page.locator("main h1, main h2, main article").first()).toBeAttached();
      // Mục đang gập vẫn có thể còn chữ "Đang tải" trong phần ẩn, chỉ tính chữ người dùng thấy.
      await expect.soft(page.getByRole("main").getByText(/^Đang tải/).filter({ visible: true }), path).toHaveCount(0);
      await expect.poll(() => clippedText(page), { message: path }).toEqual([]);
      const outside = await page.getByRole("main").locator("button, a").evaluateAll(nodes => nodes.filter(node => node.checkVisibility() && node.getBoundingClientRect().width > 2 && node.getBoundingClientRect().right > window.innerWidth + 1).map(node => node.getAttribute("aria-label") ?? node.textContent));
      expect(outside, path).toEqual([]);
    }
  });
