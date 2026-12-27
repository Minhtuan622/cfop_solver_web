// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSolverPlayback } from "./useSolverPlayback";

const first = { trace: ["R", "U", "F", "D"] };
const second = { trace: ["L", "B", "R", "U"] };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("shared Solver playback cursor", () => {
  it("steps from zero after the raw reset used by a new solver result", () => {
    const hook = renderHook(({ source }) => useSolverPlayback(source), { initialProps: { source: first } });
    act(() => hook.result.current.selectCursor(1, "step"));
    act(() => hook.result.current.setCursor(0));
    hook.rerender({ source: second });
    expect(hook.result.current.cursor).toBe(0);
    act(() => hook.result.current.selectCursor(1, "step"));
    expect(hook.result.current.cursor).toBe(1);
    expect(hook.result.current.cubeMotion).toMatchObject({ kind: "move", direction: "forward" });
  });

  it("autoplay starts with the first move after switching records", () => {
    vi.useFakeTimers();
    const hook = renderHook(({ source }) => useSolverPlayback(source), { initialProps: { source: first } });
    act(() => hook.result.current.selectCursor(3, "seek"));
    act(() => {
      hook.result.current.setPlaying(false);
      hook.result.current.setCursor(0);
    });
    hook.rerender({ source: second });
    act(() => hook.result.current.setPlaying(true));
    act(() => vi.advanceTimersByTime(700));
    expect(hook.result.current.cursor).toBe(1);
    expect(hook.result.current.cubeMotion).toMatchObject({ kind: "move", direction: "forward" });
    act(() => vi.advanceTimersByTime(700));
    expect(hook.result.current.cursor).toBe(2);
  });

  it("synchronizes batched raw updater calls in StrictMode without triggering a motion", () => {
    const hook = renderHook(() => useSolverPlayback(first), { wrapper: StrictMode });
    const originalMotion = hook.result.current.cubeMotion;
    act(() => {
      hook.result.current.setCursor(cursor => cursor + 1);
      hook.result.current.setCursor(cursor => cursor + 1);
    });
    expect(hook.result.current.cursor).toBe(2);
    expect(hook.result.current.cubeMotion).toBe(originalMotion);
    act(() => hook.result.current.selectCursor(2, "step"));
    expect(hook.result.current.cubeMotion).toBe(originalMotion);
    act(() => hook.result.current.selectCursor(3, "step"));
    expect(hook.result.current.cursor).toBe(3);
    expect(hook.result.current.cubeMotion).toMatchObject({ kind: "move", direction: "forward" });
  });

  it("preserves explicit candidate-switch reset animation and playback", () => {
    const hook = renderHook(({ source }) => useSolverPlayback(source), { initialProps: { source: first } });
    act(() => hook.result.current.selectCursor(2, "seek"));
    const previousId = hook.result.current.cubeMotion.id;
    act(() => {
      hook.result.current.setPlaying(false);
      hook.result.current.resetToStart();
    });
    hook.rerender({ source: second });
    expect(hook.result.current.cursor).toBe(0);
    expect(hook.result.current.cubeMotion).toMatchObject({ kind: "reset", direction: "forward", id: previousId + 1 });
    act(() => hook.result.current.selectCursor(1, "step"));
    expect(hook.result.current.cursor).toBe(1);
    expect(hook.result.current.cubeMotion).toMatchObject({ kind: "move", direction: "forward" });
  });
});
