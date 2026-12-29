/**
 * Chọn một trang từ Tìm tính năng hay bảng "Thêm" thì focus đi theo trang đó: chờ nội dung dựng xong rồi đặt vào
 * tiêu đề chính. Trang mở sẵn một hộp thoại (vd. sao lưu khi đã có lượt giải) thì để hộp đó giữ focus.
 */
const SETTLE_MS = 120;
const STEP_MS = 60;
const GIVE_UP_MS = 4000;

// Controls with a negative tabindex can still receive intentional focus
// (for example a roving tab). Passive groups may be auto-focused as the
// destination mounts and must not cancel its primary heading handoff.
const INTERACTIVE_TARGET = [
  "button", 'input:not([type="hidden"])', "select", "textarea", "a[href]", "area[href]", "summary",
  "iframe", "audio[controls]", "video[controls]", '[contenteditable]:not([contenteditable="false"])',
  ...["button", "checkbox", "combobox", "gridcell", "link", "listbox", "menuitem",
    "menuitemcheckbox", "menuitemradio", "option", "radio", "searchbox", "slider",
    "spinbutton", "switch", "tab", "textbox", "treeitem"].map(role => `[role~="${role}"]`),
].join(",");

let cancelCurrent: (() => void) | null = null;

export function destinationFocusPending(): boolean {
  return cancelCurrent !== null;
}

/** Tiêu đề đang hiện của trang (tiêu đề ẩn thị giác vẫn tính, phần `display:none` thì không). */
function pageHeading(): HTMLElement | null {
  const headings = document.querySelectorAll<HTMLElement>("#main-content h1");
  return Array.from(headings).find(heading => !heading.closest("[hidden]") && heading.getClientRects().length > 0) ?? null;
}

function move(target: HTMLElement) {
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

export function focusDestination(): void {
  cancelCurrent?.();
  let timer = 0;
  let seen: HTMLElement | null = null;
  const startedAt = Date.now();
  const initialFocus = typeof document === "undefined" ? null : document.activeElement;
  // Người dùng đã tự thao tác tiếp thì không giật focus đi nơi khác.
  const events = ["keydown", "pointerdown"] as const;
  const stop = () => {
    window.clearTimeout(timer);
    for (const type of events) window.removeEventListener(type, stop, true);
    if (cancelCurrent === stop) cancelCurrent = null;
  };
  const step = () => {
    if (typeof document === "undefined") return;
    if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return stop();
    // The destination may already have received focus before the delayed
    // heading handoff settles. Do not take it away from that control.
    const main = document.getElementById("main-content");
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== initialFocus && main?.contains(active)
      && (active.tabIndex >= 0 || active.matches(INTERACTIVE_TARGET))) return stop();
    const heading = pageHeading();
    // Thấy cùng một tiêu đề hai lượt liền mới đặt, tránh tiêu đề của trang đang rời đi.
    if (heading && heading === seen) {
      move(heading);
      return stop();
    }
    seen = heading;
    if (Date.now() - startedAt >= GIVE_UP_MS) {
      if (main) move(main);
      return stop();
    }
    timer = window.setTimeout(step, STEP_MS);
  };
  cancelCurrent = stop;
  timer = window.setTimeout(() => {
    // Trang đã gỡ (vd. môi trường test đóng) thì không còn gì để đặt focus.
    if (typeof window === "undefined") return;
    for (const type of events) window.addEventListener(type, stop, true);
    step();
  }, SETTLE_MS);
}
