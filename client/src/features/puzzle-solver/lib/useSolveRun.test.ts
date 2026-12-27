// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { useLayoutEffect } from "react";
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

  it("keeps a new run started for the current inputs before an earlier passive effect runs", () => {
    const onStop = vi.fn();
    let newRun: ReturnType<ReturnType<typeof useSolveRun>["begin"]> | undefined;
    const hook = renderHook(({ step, start }) => {
      const controls = useSolveRun([step], onStop);
      useLayoutEffect(() => {
        // Represents selecting Compare on the newly rendered Follow screen
        // before the passive input-change effect has updated its baseline.
        if (start) newRun = controls.begin();
      }, [step, start, controls.begin]);
      return controls;
    }, { initialProps: { step: "input", start: false } });
    hook.rerender({ step: "follow", start: true });
    expect(newRun?.current()).toBe(true);
    expect(hook.result.current.loading).toBe(true);
    expect(onStop).not.toHaveBeenCalled();
    // Genuine navigation after the new run began still cancels that run.
    hook.rerender({ step: "input", start: false });
    expect(newRun?.current()).toBe(false);
    expect(hook.result.current.loading).toBe(false);
    expect(onStop).toHaveBeenCalledOnce();
  });

  it("invalidates an old completion at input commit, before passive cancellation", () => {
    const onStop = vi.fn();
    let oldRun: ReturnType<ReturnType<typeof useSolveRun>["begin"]> | undefined;
    let currentBeforePassive: boolean | undefined;
    const hook = renderHook(({ input }) => {
      const controls = useSolveRun([input], onStop);
      useLayoutEffect(() => {
        if (input === "R U") currentBeforePassive = oldRun?.current();
      }, [input]);
      return controls;
    }, { initialProps: { input: "R" } });
    act(() => { oldRun = hook.result.current.begin(); });
    expect(oldRun?.current()).toBe(true);
    hook.rerender({ input: "R U" });
    // The caller's layout effect occurs before useSolveRun's passive stop.
    // Even now an async completion cannot write a result for old input.
    expect(currentBeforePassive).toBe(false);
    expect(oldRun?.current()).toBe(false);
    expect(onStop).toHaveBeenCalledOnce();
    expect(hook.result.current.loading).toBe(false);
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
