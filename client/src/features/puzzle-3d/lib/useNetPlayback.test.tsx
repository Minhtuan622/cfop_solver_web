import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { netFrames, useNetPlayback } from "./useNetPlayback";

afterEach(() => vi.useRealTimers());

describe("sơ đồ 2D khi phát lời giải", () => {
  it("chạy từng nước rồi dừng ở trạng thái đã giải, phát lại thì về đầu", () => {
    vi.useFakeTimers();
    const [start, middle, end] = netFrames("3x3x3", "R U", "U' R'")!;
    const { result, rerender } = renderHook(({ run }) => useNetPlayback(true, "3x3x3", "R U", "U' R'", run, 2), {
      initialProps: { run: 1 },
    });
    expect(result.current).toBe(start);
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe(middle);
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe(end);
    rerender({ run: 2 });
    expect(result.current).toBe(start);
  });

  it("không phải khối N×N hoặc ký hiệu lạ thì để cubing.js vẽ", () => {
    expect(netFrames("pyraminx", "R", "")).toBeNull();
    expect(netFrames("3x3x3", "R", "++")).toBeNull();
  });
});
