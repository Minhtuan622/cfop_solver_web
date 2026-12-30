import { App } from "@capacitor/app";
import { isNativeApp } from "./nativeApp";

/**
 * Nút Back trong app Android. Capacitor chặn Back trước khi WebView kịp thấy, nên CloseWatcher
 * không chạy: hộp thoại đang mở vẫn mở mà trang bên dưới lại lùi, còn ở màn đầu thì Back không làm gì.
 */
const layers: { close: () => void }[] = [];

/** Đăng ký lớp đang mở; Back đóng lớp mở sau cùng. Trả về hàm gỡ. */
export function addBackLayer(close: () => void) {
  const layer = { close };
  layers.push(layer);
  return () => {
    const at = layers.indexOf(layer);
    if (at >= 0) layers.splice(at, 1);
  };
}

/** Menu và ô chọn không đăng ký lớp riêng: gửi Esc, đúng đường Radix dùng để đóng lớp trên cùng. */
const OPEN_MENU = '[role="menu"][data-state="open"], [role="listbox"][data-state="open"]';

export function handleBack({ canGoBack, minimize }: { canGoBack: boolean; minimize: () => void }) {
  if (document.querySelector(OPEN_MENU)) {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    return;
  }
  const top = layers.at(-1);
  if (top) top.close();
  else if (canGoBack) window.history.back();
  else minimize();
}

export async function listenForNativeBack() {
  if (!isNativeApp()) return;
  await App.addListener("backButton", ({ canGoBack }) => handleBack({ canGoBack, minimize: () => void App.minimizeApp() }));
}
