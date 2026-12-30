/** Từ 1,5 lần cỡ gốc (24px) trở lên thì coi là chữ lớn. */
const LARGE_FROM = 24;

/**
 * Đặt `data-large-text` lên <html> khi người dùng tăng cỡ chữ gốc, để nút một dòng được phép xuống dòng thay vì tràn khỏi màn.
 * Theo dõi một ô rộng 1rem vì đổi cỡ chữ trong cài đặt trình duyệt không bắn sự kiện nào.
 */
export function installLargeText(doc: Document = document) {
  if (typeof ResizeObserver === "undefined") return () => undefined;
  const probe = doc.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;top:0;left:0;height:0;width:1rem";
  const update = (width: number) => doc.documentElement.toggleAttribute("data-large-text", width >= LARGE_FROM);
  const observer = new ResizeObserver(entries => {
    const width = entries.at(-1)?.contentRect.width;
    if (width) update(width);
  });
  doc.body.append(probe);
  observer.observe(probe);
  return () => {
    observer.disconnect();
    probe.remove();
    doc.documentElement.removeAttribute("data-large-text");
  };
}
