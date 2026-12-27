import { describe, expect, it } from "vitest";
import { replayCursor, replayTimingValid } from "./replayCursor";

const mark = (startMs: number, endMs: number) => ({ move: "R", startMs, endMs, confidence: 1 });
describe("video replay marks", () => {
  it("shows the previous state during a positive interval, advances only when it ends, and supports backward seeking", () => {
    const moves = [mark(100, 200), mark(300, 500)];
    expect(replayTimingValid(moves)).toBe(true);
    expect(replayCursor(moves, 100)).toEqual({ step: 0, inMove: true });
    expect(replayCursor(moves, 200)).toEqual({ step: 1, inMove: false });
    expect(replayCursor(moves, 499)).toEqual({ step: 1, inMove: true });
    expect(replayCursor(moves, 500)).toEqual({ step: 2, inMove: false });
    expect(replayCursor(moves, 50)).toEqual({ step: 0, inMove: false });
  });
  it("does not infer an order for tied ends or overlap, while distinct point marks support cursor review only", () => {
    expect(replayTimingValid([mark(100, 100), mark(100, 100)])).toBe(false);
    expect(replayTimingValid([mark(100, 200), mark(150, 300)])).toBe(false);
    expect(replayTimingValid([mark(200, 200), mark(100, 100)])).toBe(false);
    expect(replayTimingValid([mark(0, 0), mark(100, 100)])).toBe(true);
    expect(replayTimingValid([mark(100, Number.NaN)])).toBe(false);
    expect(replayTimingValid([mark(-100, 1)])).toBe(false);
    expect(replayCursor([mark(0, 0), mark(100, 100)], 50)).toEqual({ step: 1, inMove: false });
  });
});
