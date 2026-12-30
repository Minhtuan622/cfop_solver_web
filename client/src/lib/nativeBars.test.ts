// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => [] as string[]);
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => "android" },
  SystemBarsStyle: { Dark: "DARK", Light: "LIGHT" },
  SystemBars: { setStyle: async ({ style }: { style: string }) => void calls.push(`bars ${style}`) },
  registerPlugin: () => ({ set: async ({ color }: { color: string }) => void calls.push(`window ${color}`) }),
}));
vi.mock("@capacitor/status-bar", () => ({
  Style: { Dark: "DARK", Light: "LIGHT" },
  StatusBar: { setStyle: async ({ style }: { style: string }) => void calls.push(`status ${style}`) },
}));

import { syncNativeStatusBar } from "./nativeBars";

describe("thanh hệ thống trong app Android", () => {
  it("nền cửa sổ và màu chữ cùng theo giao diện của app, nền đặt sau cùng", async () => {
    let pixel = [244, 239, 229, 255];
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ fillRect: () => undefined, getImageData: () => ({ data: pixel }) } as never);
    document.documentElement.dataset.theme = "light";
    await syncNativeStatusBar();
    expect(calls).toEqual(["status LIGHT", "bars LIGHT", "window #f4efe5"]);

    calls.length = 0;
    pixel = [10, 20, 12, 255];
    document.documentElement.dataset.theme = "dark";
    await vi.waitFor(() => expect(calls).toEqual(["status DARK", "bars DARK", "window #0a140c"]));

    // Biến kiểu khác đổi (bàn phím mở) mà màu vẫn vậy thì không gọi lại.
    calls.length = 0;
    document.documentElement.style.setProperty("--kb-inset", "300px");
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(calls).toEqual([]);
  });
});
