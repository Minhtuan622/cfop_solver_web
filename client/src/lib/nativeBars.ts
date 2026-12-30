import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { isNativeApp } from "./nativeApp";

type WindowColorPlugin = { set(options: { color: string }): Promise<void> };
const WindowColor = registerPlugin<WindowColorPlugin>("WindowColor");

/** Màu nền trang dạng #rrggbb (màu tính ra có thể là oklch hay color-mix nên đọc qua canvas). */
function pageColor(): string | null {
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pen) return null;
  pen.fillStyle = getComputedStyle(document.body).backgroundColor;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
  return a === 255 ? `#${[r, g, b].map(part => part!.toString(16).padStart(2, "0")).join("")}` : null;
}

/**
 * Đổi màu chữ/biểu tượng thanh hệ thống theo giao diện sáng/tối của app (chỉ trong app native).
 * Android: WebView cũ (trước 140) không vẽ được dưới thanh hệ thống, chỗ đó lộ nền cửa sổ theo màu của máy.
 * App tối trên máy sáng thì chữ trắng nằm trên nền trắng, nên nền cửa sổ cũng phải theo màu trang.
 */
export async function syncNativeStatusBar(): Promise<void> {
  if (!isNativeApp()) return;
  const android = Capacitor.getPlatform() === "android";
  const { StatusBar, Style } = await import("@capacitor/status-bar");
  let shown = "";
  const apply = async () => {
    const dark = document.documentElement.dataset.theme === "dark";
    const color = android ? pageColor() : null;
    if (shown === `${dark}${color}`) return;
    shown = `${dark}${color}`;
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
    if (!android) return;
    // Lệnh này trả nền cửa sổ về màu của máy, nên đặt màu sau cùng.
    await SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
    if (color) await WindowColor.set({ color }).catch(() => undefined);
  };
  await apply();
  new MutationObserver(() => void apply()).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-style", "data-season", "style"],
  });
}
