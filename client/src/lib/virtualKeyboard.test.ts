// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { installVirtualKeyboard, isTextEntry, keyboardInset } from "./virtualKeyboard";

function fakeWindow(vv: { height: number; offsetTop: number }, innerHeight = 800) {
  const listeners = new Map<string, () => void>();
  const visualViewport = Object.assign(vv, {
    addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
  });
  const win = Object.create(window) as Window;
  Object.defineProperty(win, "visualViewport", { value: visualViewport });
  Object.defineProperty(win, "innerHeight", { value: innerHeight, configurable: true });
  Object.defineProperty(win, "matchMedia", { value: () => ({ matches: true }) });
  return { win, vv: visualViewport, fire: (type: string) => listeners.get(type)?.() };
}

afterEach(() => {
  document.body.innerHTML = "";
  delete document.documentElement.dataset.kb;
  document.documentElement.style.removeProperty("--kb-inset");
});

describe("virtualKeyboard", () => {
  it("computes the covered height", () => {
    expect(keyboardInset({ height: 500, offsetTop: 0 }, 800)).toBe(300);
    expect(keyboardInset({ height: 500, offsetTop: 40 }, 800)).toBe(260);
    expect(keyboardInset({ height: 900, offsetTop: 0 }, 800)).toBe(0);
  });

  it("recognises text-entry elements only", () => {
    const text = document.createElement("input");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    const area = document.createElement("textarea");
    expect(isTextEntry(text)).toBe(true);
    expect(isTextEntry(area)).toBe(true);
    expect(isTextEntry(checkbox)).toBe(false);
    expect(isTextEntry(document.createElement("button"))).toBe(false);
  });

  it("publishes --kb-inset and data-kb when the viewport shrinks", () => {
    const { win, vv, fire } = fakeWindow({ height: 800, offsetTop: 0 });
    const dispose = installVirtualKeyboard(win);
    expect(document.documentElement.dataset.kb).toBeUndefined();
    vv.height = 480;
    fire("resize");
    expect(document.documentElement.style.getPropertyValue("--kb-inset")).toBe("320px");
    expect(document.documentElement.dataset.kb).toBe("open");
    dispose();
    expect(document.documentElement.dataset.kb).toBeUndefined();
  });

  it("Chrome Android co cả trang: vẫn biết bàn phím đang mở, đóng thì trả lại", () => {
    const { win, vv, fire } = fakeWindow({ height: 783, offsetTop: 0 }, 783);
    const resize = (height: number) => {
      Object.defineProperty(win, "innerHeight", { value: height, configurable: true });
      vv.height = height;
      fire("resize");
    };
    const input = document.createElement("input");
    input.scrollIntoView = vi.fn();
    document.body.append(input);
    const dispose = installVirtualKeyboard(win);
    resize(471);
    expect(document.documentElement.dataset.kb).toBeUndefined();
    input.focus();
    expect(document.documentElement.dataset.kb).toBe("open");
    resize(783);
    expect(document.documentElement.dataset.kb).toBeUndefined();
    dispose();
  });

  it("scrolls a focused input into view", () => {
    vi.useFakeTimers();
    const { win } = fakeWindow({ height: 480, offsetTop: 0 });
    const input = document.createElement("input");
    document.body.append(input);
    input.scrollIntoView = vi.fn();
    const dispose = installVirtualKeyboard(win);
    input.focus();
    vi.advanceTimersByTime(400);
    expect(input.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "center" }));
    dispose();
    vi.useRealTimers();
  });
});
