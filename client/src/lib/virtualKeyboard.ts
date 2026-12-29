/**
 * Bàn phím ảo trên điện thoại/tablet: đo phần viewport bị bàn phím chiếm (`--kb-inset`),
 * đặt `data-kb` trên <html> khi đang gõ, và cuộn ô nhập đang focus vào vùng nhìn thấy.
 * iOS Safari không co layout viewport theo bàn phím nên phần tử `fixed bottom-0` bị che;
 * Chrome Android đã co (interactive-widget=resizes-content) nên inset ≈ 0 ở đó, phải so với chiều cao
 * lớn nhất từng thấy ở cùng bề rộng mới biết bàn phím đang mở.
 */
const TEXT_INPUT_TYPES = new Set(["text", "search", "email", "url", "tel", "password", "number", "date", "time", ""]);

export function isTextEntry(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly;
  if (el instanceof HTMLInputElement) return !el.readOnly && TEXT_INPUT_TYPES.has(el.type);
  return el.isContentEditable === true || el.getAttribute("contenteditable") === "true";
}

export function keyboardInset(vv: Pick<VisualViewport, "height" | "offsetTop">, innerHeight: number): number {
  return Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));
}

export function installVirtualKeyboard(win: Window = window): () => void {
  const root = win.document.documentElement;
  const vv = win.visualViewport;
  const coarse = win.matchMedia?.("(pointer: coarse)").matches ?? false;
  if (!coarse) return () => undefined;

  const tallest = new Map<number, number>();
  const update = () => {
    const inset = vv ? keyboardInset(vv, win.innerHeight) : 0;
    const full = Math.max(tallest.get(win.innerWidth) ?? 0, win.innerHeight);
    tallest.set(win.innerWidth, full);
    const typing = isTextEntry(win.document.activeElement);
    root.style.setProperty("--kb-inset", `${inset}px`);
    // Ngưỡng 120px để thanh địa chỉ co giãn không bị tính là bàn phím.
    const open = inset > 120 || (typing && (inset > 0 || full - win.innerHeight > 120));
    if (open) root.dataset.kb = "open";
    else delete root.dataset.kb;
  };

  const reveal = (target: Element | null) => {
    if (!isTextEntry(target)) return;
    // Chờ bàn phím mở xong rồi mới đo, nếu không scrollIntoView chạy trước khi viewport co.
    for (const delay of [60, 320]) {
      win.setTimeout(() => {
        if (win.document.activeElement === target) {
          (target as HTMLElement).scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
        }
      }, delay);
    }
  };

  const onFocusIn = (event: FocusEvent) => {
    update();
    reveal(event.target as Element | null);
  };
  const onFocusOut = () => win.setTimeout(update, 50);
  const onViewport = () => {
    update();
    reveal(win.document.activeElement);
  };

  win.document.addEventListener("focusin", onFocusIn);
  win.document.addEventListener("focusout", onFocusOut);
  vv?.addEventListener("resize", onViewport);
  vv?.addEventListener("scroll", update);
  update();
  return () => {
    win.document.removeEventListener("focusin", onFocusIn);
    win.document.removeEventListener("focusout", onFocusOut);
    vv?.removeEventListener("resize", onViewport);
    vv?.removeEventListener("scroll", update);
    root.style.removeProperty("--kb-inset");
    delete root.dataset.kb;
  };
}
