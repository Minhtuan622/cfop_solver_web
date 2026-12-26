// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { SolveTimer } from "./SolveTimer";

describe("SolveTimer keyboard cancellation", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    // Vitest không có afterEach global, nên Testing Library không tự unmount.
    // Các listener keydown của đồng hồ cũ phải biến mất trước khi test khác bấm phím.
    cleanup();
    vi.useRealTimers();
  });

  const flushPaint = () => act(() => void vi.advanceTimersByTime(150));

  it("records a forced DNF when Escape is pressed during a running solve", () => {
    const onComplete = vi.fn();
    render(
      <LanguageProvider>
        <SolveTimer inspectionEnabled={false} onComplete={onComplete} />
      </LanguageProvider>
    );

    fireEvent.keyDown(window, { code: "Space" });
    fireEvent.keyUp(window, { code: "Space" });
    fireEvent.keyDown(window, { code: "Escape" });

    expect(onComplete).not.toHaveBeenCalled();
    flushPaint();
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0].automaticPenalty).toBe("DNF");
  });

  it("cancels inspection with Escape without recording a solve, even after the paint timeout", () => {
    const onComplete = vi.fn();
    render(
      <LanguageProvider>
        <SolveTimer inspectionEnabled onComplete={onComplete} />
      </LanguageProvider>
    );

    fireEvent.keyDown(window, { code: "Space" });
    fireEvent.keyUp(window, { code: "Space" });
    fireEvent.keyDown(window, { code: "Escape" });

    flushPaint();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("preserves a completed solve when the timer is unmounted before the next paint", () => {
    const onComplete = vi.fn();
    const view = render(
      <LanguageProvider>
        <SolveTimer inspectionEnabled={false} onComplete={onComplete} />
      </LanguageProvider>
    );
    fireEvent.keyDown(window, { code: "Space" });
    fireEvent.keyUp(window, { code: "Space" });
    fireEvent.keyDown(window, { code: "Escape" });
    view.unmount();
    expect(onComplete).not.toHaveBeenCalled();
    flushPaint();
    expect(onComplete).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { code: "Space" });
    fireEvent.keyUp(window, { code: "Space" });
    fireEvent.keyDown(window, { code: "Escape" });
    flushPaint();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
