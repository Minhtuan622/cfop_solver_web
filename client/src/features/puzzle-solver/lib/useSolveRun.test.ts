// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { onStopSolving } from "./stopSolving";
import { useSolveRun } from "./useSolveRun";

describe("useSolveRun", () => {
  it("bỏ lượt cũ và dừng worker khi đổi đầu vào", () => {
    const stopEngine = vi.fn();
    const hook = renderHook(({ input }) => useSolveRun([input]), { initialProps: { input: "R" } });
    let run!: ReturnType<typeof hook.result.current.begin>;
    act(() => void (run = hook.result.current.begin()));
    onStopSolving(stopEngine);
    expect(hook.result.current.loading).toBe(true);
    hook.rerender({ input: "R U" });
    expect(run.current()).toBe(false);
    expect(hook.result.current.loading).toBe(false);
    expect(stopEngine).toHaveBeenCalledOnce();
  });

  it("không dừng gì khi không có lượt đang chạy", () => {
    const onStop = vi.fn();
    const hook = renderHook(() => useSolveRun([], onStop));
    act(() => void hook.result.current.stop());
    expect(onStop).not.toHaveBeenCalled();
  });

  it("dừng lượt đang chạy khi rời trang", async () => {
    const onStop = vi.fn();
    const hook = renderHook(() => useSolveRun([], onStop));
    act(() => void hook.result.current.begin());
    hook.unmount();
    await Promise.resolve();
    expect(onStop).toHaveBeenCalledOnce();
  });
});
