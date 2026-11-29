import { describe, expect, it, vi } from "vitest";
import { haptic, swipeAction } from "./touchFeedback";

describe("phản hồi cảm ứng", () => {
  it("vuốt ngang đủ xa mới gắn phạt, vuốt dọc hoặc ngắn thì bỏ qua", () => {
    expect(swipeAction(90, 10)).toBe("plusTwo");
    expect(swipeAction(-90, -20)).toBe("dnf");
    expect(swipeAction(40, 0)).toBeNull();
    expect(swipeAction(80, 60)).toBeNull();
    expect(swipeAction(0, 120)).toBeNull();
  });

  it("rung theo mẫu khi bật, im lặng khi tắt hoặc không hỗ trợ", () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    haptic("start");
    expect(vibrate).toHaveBeenCalledWith(12);
    haptic("stop", false);
    expect(vibrate).toHaveBeenCalledTimes(1);
    Object.defineProperty(navigator, "vibrate", { value: undefined, configurable: true });
    expect(() => haptic("stop")).not.toThrow();
  });
});
