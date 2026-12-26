// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afterPaint } from "./afterPaint";

describe("afterPaint", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("chạy đúng một lần, và huỷ mọi callback khi trang sắp đóng", () => {
    const task = vi.fn();
    const cancelFrame = vi.spyOn(window, "cancelAnimationFrame");
    afterPaint(task);
    expect(task).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("pagehide"));
    expect(task).toHaveBeenCalledTimes(1);
    expect(cancelFrame).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(150);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("chạy sau khung hình và huỷ hẹn giờ dự phòng", () => {
    const task = vi.fn();
    afterPaint(task);
    vi.advanceTimersByTime(1);
    expect(task).not.toHaveBeenCalled();
    vi.advanceTimersByTime(50);
    expect(task).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(100);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("vẫn chạy đúng một lần khi tab không vẽ khung hình", () => {
    const task = vi.fn();
    vi.spyOn(window, "requestAnimationFrame").mockReturnValue(123);
    const cancelFrame = vi.spyOn(window, "cancelAnimationFrame");
    afterPaint(task);
    vi.advanceTimersByTime(99);
    expect(task).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(task).toHaveBeenCalledTimes(1);
    expect(cancelFrame).toHaveBeenCalledWith(123);
    window.dispatchEvent(new Event("pagehide"));
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("không tạo timeout mới nếu callback khung hình đã tới sau khi tab ẩn", () => {
    const task = vi.fn();
    let queuedFrame: FrameRequestCallback | undefined;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => {
      queuedFrame = callback;
      return 123;
    });
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    afterPaint(task);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(task).toHaveBeenCalledTimes(1);
    queuedFrame!(0);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(150);
    expect(task).toHaveBeenCalledTimes(1);
  });
});
