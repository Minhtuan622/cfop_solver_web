import type { Page } from "@playwright/test";

/** Chữ nhìn thấy trong <main> mà bị khung cha cắt ngang hoặc tràn khỏi màn hình (bỏ chữ ẩn cho trình đọc màn hình và chỗ cố ý "…"). */
export const clippedText = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const walker = document.createTreeWalker(document.querySelector("main") ?? document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent!.trim();
      const host = node.parentElement!;
      if (!text || !host.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      // Chữ vẽ trong hình trang trí (biển năm mới…) được phép chạm mép.
      if (host.closest("svg") && host.closest('[aria-hidden="true"]')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (!box.width) continue;
      let left = 0;
      let right = window.innerWidth;
      let skip = false;
      for (let at: Element | null = host; at && at !== document.body; at = at.parentElement) {
        const style = getComputedStyle(at);
        const frame = at.getBoundingClientRect();
        if (frame.width <= 1.5 || style.textOverflow === "ellipsis") { skip = true; break; }
        // Khung cuộn ngang được thì chữ vẫn đọc được bằng cách cuộn.
        if (style.overflowX === "auto" || style.overflowX === "scroll") { skip = true; break; }
        if (style.overflowX !== "visible") { left = Math.max(left, frame.left); right = Math.min(right, frame.right); }
      }
      if (!skip && (box.left < left - 1 || box.right > right + 1)) found.push(`${text.slice(0, 60)} [${Math.round(box.left)}–${Math.round(box.right)}, khung ${Math.round(left)}–${Math.round(right)}]`);
    }
    return found;
  });
