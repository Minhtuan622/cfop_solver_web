import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMediaQuery, widthsInRem } from "./useMediaQuery";

function fakeMatchMedia(initial: boolean) {
  const listeners = new Set<() => void>();
  const state = { matches: initial };
  const addEventListener = vi.fn((_type: string, listener: () => void) => listeners.add(listener));
  const removeEventListener = vi.fn((_type: string, listener: () => void) => listeners.delete(listener));
  const matchMedia = vi.fn(() => ({
    get matches() {
      return state.matches;
    },
    addEventListener,
    removeEventListener,
  }));
  return {
    matchMedia,
    addEventListener,
    set(next: boolean) {
      state.matches = next;
      listeners.forEach(listener => listener());
    },
  };
}

describe("widthsInRem", () => {
  it("đổi mốc bề ngang sang rem, giữ nguyên chiều cao, con trỏ và mốc đã là rem", () => {
    expect(widthsInRem("(max-width: 767px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)"))
      .toBe("(max-width: 47.9375rem), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
    expect(widthsInRem("(min-width: 1024px)")).toBe("(min-width: 64rem)");
    expect(widthsInRem("(min-width: 64rem) and (pointer: fine)")).toBe("(min-width: 64rem) and (pointer: fine)");
  });
});

describe("useMediaQuery", () => {
  const original = window.matchMedia;
  afterEach(() => {
    window.matchMedia = original;
  });

  it("returns the fallback when matchMedia is missing", () => {
    // @ts-expect-error simulate a browser without matchMedia
    window.matchMedia = undefined;
    expect(renderHook(() => useMediaQuery("(min-width: 1px)")).result.current).toBe(false);
    expect(renderHook(() => useMediaQuery("(min-width: 1px)", true)).result.current).toBe(true);
  });

  it("follows change events", () => {
    const media = fakeMatchMedia(false);
    window.matchMedia = media.matchMedia as unknown as typeof window.matchMedia;
    const { result } = renderHook(() => useMediaQuery("(max-width: 600px)"));
    expect(result.current).toBe(false);
    act(() => media.set(true));
    expect(result.current).toBe(true);
  });

  it("subscribes once across re-renders of the same query", () => {
    const media = fakeMatchMedia(true);
    window.matchMedia = media.matchMedia as unknown as typeof window.matchMedia;
    const { rerender } = renderHook(() => useMediaQuery("(max-width: 600px)"));
    rerender();
    rerender();
    expect(media.addEventListener).toHaveBeenCalledTimes(1);
  });
});
