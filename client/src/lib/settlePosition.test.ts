import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { settlePosition } from "./settlePosition";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("settlePosition", () => {
  it("thử lại tới khi chỗ đọc đứng yên rồi mới thôi", () => {
    let ready = 0;
    const done = vi.fn();
    const place = vi.fn(() => ++ready > 5);
    settlePosition(place, { step: 50, hold: 3, onDone: done });
    vi.advanceTimersByTime(300);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(done).toHaveBeenCalledTimes(1);
    expect(place).toHaveBeenCalledTimes(8);
  });

  it("người dùng cuộn hay chạm thì không giành lại trang", () => {
    const place = vi.fn(() => false);
    settlePosition(place);
    window.dispatchEvent(new Event("wheel"));
    vi.advanceTimersByTime(5000);
    expect(place).toHaveBeenCalledTimes(1);
  });
});
