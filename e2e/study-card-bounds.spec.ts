import { expect, test } from "@playwright/test";

async function cardsBeyondFooter(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main) return [];
    // Trên máy tính trang cuộn bên trong main (hoặc trong cột con), nên so đáy card với đáy nội dung của khung
    // đang cuộn gần nhất; nếu không có khung cuộn nào thì so với đáy main trên trang như trước.
    const scroller = (element: Element) => {
      for (let node = element.parentElement; node && main.contains(node); node = node.parentElement) {
        const overflow = getComputedStyle(node).overflowY;
        if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight) return node;
        if (node === main) break;
      }
      return null;
    };
    const found: { cls: string; bottom: number; limit: number; text: string }[] = [];
    for (const element of document.querySelectorAll("main .bg-surface")) {
      const box = scroller(element);
      const rect = element.getBoundingClientRect();
      const bottom = box ? rect.bottom - box.getBoundingClientRect().top + box.scrollTop : rect.bottom + scrollY;
      const limit = box ? box.scrollHeight + 2 : main.getBoundingClientRect().bottom + scrollY + 2;
      if (bottom > limit) {
        found.push({
          cls: element.className.toString().slice(0, 60),
          bottom: Math.round(bottom),
          limit: Math.round(limit),
          text: (element.textContent ?? "").trim().slice(0, 30),
        });
      }
    }
    return found;
  });
}

test("/learn/review?lane=bld không có card tràn qua footer", async ({ page }) => {
  await page.goto("/learn/review?lane=bld");
  await page.waitForTimeout(2500);

  const beyond = await cardsBeyondFooter(page);
  expect(
    beyond,
    beyond
      .map(item => `bottom ${item.bottom} > ${item.limit} [${item.cls}] "${item.text}"`)
      .join("\n"),
  ).toEqual([]);
});

test("/learn/review card Lịch ôn ôm nội dung, không bị kéo giãn đáy trống", async ({ page }) => {
  await page.goto("/learn/review?tab=library");
  await page.locator("main aside.rounded-card").first().waitFor();

  const slack = await page.evaluate(() => {
    const aside = document.querySelector<HTMLElement>("main aside.rounded-card");
    if (!aside) return null;
    const inner = aside.firstElementChild as HTMLElement | null;
    if (!inner) return null;
    return Math.round(aside.clientHeight - inner.clientHeight);
  });
  expect(slack).not.toBeNull();
  expect(slack).toBeLessThanOrEqual(8);
});
