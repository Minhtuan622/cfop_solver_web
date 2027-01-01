import { afterEach, describe, expect, it, vi } from "vitest";
import { installLargeText } from "./largeText";

const large = () => document.documentElement.hasAttribute("data-large-text");

afterEach(() => vi.unstubAllGlobals());

describe("installLargeText", () => {
  it("bật khi 1rem từ 24px, tắt khi về cỡ thường, gỡ thì dọn sạch", () => {
    let report: (width: number) => void = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: (entries: { contentRect: { width: number } }[]) => void) { report = width => callback([{ contentRect: { width } }]); }
      observe() {}
      disconnect = disconnect;
    });
    const nodes = document.body.childElementCount;
    const stop = installLargeText();
    report(16);
    expect(large()).toBe(false);
    report(32);
    expect(large()).toBe(true);
    report(20);
    expect(large()).toBe(false);
    report(32);
    stop();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(large()).toBe(false);
    expect(document.body.childElementCount).toBe(nodes);
  });
});
