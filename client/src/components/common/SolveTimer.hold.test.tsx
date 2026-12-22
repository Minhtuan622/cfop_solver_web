// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { fireEvent } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { SolveTimer } from "./SolveTimer";

const onModeChange = vi.fn();
const onComplete = vi.fn();
const mount = (holdMs: number) =>
  render(
    <LanguageProvider>
      <SolveTimer inspectionEnabled={false} holdMs={holdMs} onModeChange={onModeChange} onComplete={onComplete} />
    </LanguageProvider>
  );
const press = (code: string) => fireEvent.keyDown(window, { code });
const release = (code: string) => fireEvent.keyUp(window, { code });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("SolveTimer hold to start and stop with any key", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
    onModeChange.mockClear();
    onComplete.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("does not start when the key is released too early", () => {
    mount(300);
    press("Space");
    wait(100);
    release("Space");
    expect(onModeChange).not.toHaveBeenCalledWith("running");
  });

  it("starts after holding long enough and stops on any key", () => {
    mount(300);
    press("Space");
    wait(320);
    release("Space");
    expect(onModeChange).toHaveBeenLastCalledWith("running");
    wait(5_000);
    press("KeyJ");
    expect(onModeChange).toHaveBeenLastCalledWith("completed");
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0].elapsedMs).toBeGreaterThanOrEqual(5_000);
  });
});
