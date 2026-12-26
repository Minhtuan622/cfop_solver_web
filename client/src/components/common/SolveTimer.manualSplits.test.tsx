// @vitest-environment jsdom
import { act, cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { SolveTimer, type TimerCompletion } from "./SolveTimer";
import { addSolveHistory, readSolveHistory } from "@/lib/solveHistory";
import { buildCoachAnalysis } from "@/features/coach/lib/coachAnalysis";

const press = (code: string, options: KeyboardEventInit = {}) =>
  fireEvent.keyDown(window, { code, key: code === "KeyS" ? "s" : code === "Space" ? " " : code, ...options });
const release = (code: string) => fireEvent.keyUp(window, { code });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const start = () => { press("Space"); release("Space"); };

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
});
afterEach(() => {
  cleanup();
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
});

function mount(options: Partial<React.ComponentProps<typeof SolveTimer>> = {}) {
  const onComplete = vi.fn<(completion: TimerCompletion) => void>();
  const onModeChange = vi.fn();
  const view = render(
    <LanguageProvider>
      <SolveTimer inspectionEnabled={false} fillOnPhone capturePhaseSplits onComplete={onComplete} onModeChange={onModeChange} {...options} />
    </LanguageProvider>
  );
  return { onComplete, onModeChange, ...view };
}

function markThree() {
  wait(1200); press("KeyS");
  wait(4800); press("KeyS");
  wait(1600); press("KeyS");
}

describe("SolveTimer manual phase timing", () => {
  it("marks Cross, F2L, OLL via S, stops normally for PLL and saves exactly once", () => {
    const { onComplete, onModeChange } = mount();
    start();
    wait(1200);
    press("KeyS");
    expect(screen.queryByRole("button", { name: "Mark F2L" })).not.toBeNull();
    // Repeated S cannot advance a phase or stop the timer.
    press("KeyS", { repeat: true });
    expect(screen.queryByRole("button", { name: "Mark F2L" })).not.toBeNull();
    wait(4800);
    press("KeyS");
    wait(1600);
    press("KeyS");
    expect(screen.queryByRole("button", { name: /Mark / })).toBeNull();
    wait(100);
    press("KeyS"); // no fourth explicit mark, and not an accidental stop
    expect(onModeChange).toHaveBeenLastCalledWith("running");
    wait(2300);
    press("Space");
    // Stop while the afterPaint save is pending; another Space must not start.
    press("Space"); release("Space");
    expect(onModeChange).toHaveBeenLastCalledWith("completed");
    wait(100);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({
      elapsedMs: 10000,
      inspectionMs: 0,
      automaticPenalty: "none",
      phaseSplits: [
        { phase: "Cross", markedAtMs: 1200, elapsedMs: 1200 },
        { phase: "F2L", markedAtMs: 6000, elapsedMs: 4800 },
        { phase: "OLL", markedAtMs: 7600, elapsedMs: 1600 },
        { phase: "PLL", markedAtMs: 10000, elapsedMs: 2400 },
      ],
    });
    // Next solve starts clean; previous marks cannot leak to it.
    start();
    wait(5000);
    press("Space");
    wait(100);
    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(onComplete.mock.calls[1][0].phaseSplits).toEqual([]);
  });

  it("accepts explicit button activation without stopping the solve", () => {
    const { onComplete, onModeChange } = mount();
    start();
    for (const [name, ms] of [["Mark Cross", 1000], ["Mark F2L", 5000], ["Mark OLL", 2000]] as const) {
      wait(ms);
      const button = screen.getByRole("button", { name });
      fireEvent.pointerDown(button, { pointerType: "touch" });
      fireEvent.pointerUp(button, { pointerType: "touch" });
      fireEvent.click(button, { detail: 1 });
      expect(onModeChange).toHaveBeenLastCalledWith("running");
    }
    wait(2000);
    press("Space");
    wait(100);
    expect(onComplete.mock.calls[0][0].phaseSplits.map(split => split.elapsedMs)).toEqual([1000, 5000, 2000, 2000]);
  });

  it("allows keyboard-focused control activation without interpreting Space as a stop", () => {
    const { onComplete, onModeChange } = mount();
    start(); wait(1000);
    const button = screen.getByRole("button", { name: "Mark Cross" });
    fireEvent.keyDown(window, { code: "Tab", key: "Tab" });
    button.focus();
    fireEvent.keyDown(button, { code: "Space", key: " " });
    fireEvent.keyUp(button, { code: "Space", key: " " });
    // jsdom does not implement native Space-to-click button activation.
    fireEvent.click(button, { detail: 0 });
    expect(onModeChange).toHaveBeenLastCalledWith("running");
    expect(screen.queryByRole("button", { name: "Mark F2L" })).not.toBeNull();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("discarding marks keeps the timer running and never guesses missing splits", () => {
    const { onComplete, onModeChange } = mount();
    start(); wait(1200); press("KeyS");
    fireEvent.click(screen.getByRole("button", { name: "Discard marks" }));
    expect(screen.getByText(/Marks discarded/)).not.toBeNull();
    wait(500); press("KeyS");
    expect(onModeChange).toHaveBeenLastCalledWith("running");
    wait(8300); press("Space"); wait(100);
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ elapsedMs: 10000, phaseSplits: [] }));
  });

  it("does not mark during inspection, and rejects split evidence after inspection penalties", () => {
    const { onComplete, onModeChange } = mount({ inspectionEnabled: true });
    start();
    wait(16_000);
    press("KeyS");
    expect(onModeChange).toHaveBeenLastCalledWith("inspection");
    start();
    markThree();
    wait(2400); press("Space"); wait(100);
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ automaticPenalty: "+2", elapsedMs: 10_000, inspectionMs: 16_000, phaseSplits: [] }));
  });

  it("Escape remains DNF and default-off mode still stops with S", () => {
    const active = mount();
    start();
    markThree();
    wait(2400); press("Escape"); wait(100);
    expect(active.onComplete).toHaveBeenCalledWith(expect.objectContaining({ automaticPenalty: "DNF", phaseSplits: [] }));
    active.unmount();
    const normal = mount({ capturePhaseSplits: false });
    start(); wait(4000); press("KeyS"); wait(100);
    expect(normal.onComplete).toHaveBeenCalledWith(expect.objectContaining({ elapsedMs: 4000, phaseSplits: [] }));
    expect(screen.queryByRole("button", { name: "Mark Cross" })).toBeNull();
  });

  it("a correctly measured completion flows through existing history unchanged and is comparable in Coach", () => {
    mount({ onComplete: completion => {
      addSolveHistory({
        elapsedMs: completion.elapsedMs, inspectionMs: completion.inspectionMs,
        penalty: completion.automaticPenalty, phaseSplits: completion.phaseSplits,
        eventId: "333", source: "manual", input: "R U", inputKind: "scramble", moves: 0,
      });
    } });
    start(); markThree(); wait(2400); press("Space"); wait(100);
    const history = readSolveHistory();
    expect(history).toHaveLength(1);
    expect(history[0].elapsedMs).toBe(10_000);
    expect(history[0].phaseSplits).toHaveLength(4);
    expect(buildCoachAnalysis(history, [])).toMatchObject({ validCount: 1, phaseSampleCount: 1, meanMs: 10_000 });
  });
});
