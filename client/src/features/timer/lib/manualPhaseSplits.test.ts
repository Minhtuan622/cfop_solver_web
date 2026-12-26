import { describe, expect, it } from "vitest";
import { appendManualPhaseMark, finishManualPhaseSplits } from "./manualPhaseSplits";

describe("manual phase split capture", () => {
  it("records three measured cumulative marks, rounds to ms, and creates PLL only on valid stop", () => {
    const marks = [2000.25, 7300.6, 9500.1].reduce<readonly number[]>((current, time) => appendManualPhaseMark(current, time), []);
    expect(marks).toEqual([2000, 7301, 9500]);
    expect(finishManualPhaseSplits(marks, 12_000.42, "none")).toEqual([
      { phase: "Cross", markedAtMs: 2000, elapsedMs: 2000 },
      { phase: "F2L", markedAtMs: 7301, elapsedMs: 5301 },
      { phase: "OLL", markedAtMs: 9500, elapsedMs: 2199 },
      { phase: "PLL", markedAtMs: 12000, elapsedMs: 2500 },
    ]);
  });

  it("ignores duplicate, reversed, non-positive and non-finite marks rather than creating fake splits", () => {
    expect(appendManualPhaseMark([], 0)).toEqual([]);
    const marks = [1000];
    for (const bad of [NaN, Infinity, -10, 500, 1000, 1000.1]) {
      expect(appendManualPhaseMark(marks, bad)).toBe(marks);
    }
    const complete = [1000, 2000, 3000];
    expect(appendManualPhaseMark(complete, 4000)).toBe(complete);
  });

  it("rejects missing, out-of-order, zero-duration or penalized phase capture", () => {
    for (const bad of [[], [1000], [1000, 2000], [1000, 1000, 2000], [2000, 1000, 3000], [1000, 2000, 4000], [0, 1000, 2000], [1000, Infinity, 2000]]) {
      expect(finishManualPhaseSplits(bad, 4000, "none")).toEqual([]);
    }
    expect(finishManualPhaseSplits([1000, 2000, 3000], NaN, "none")).toEqual([]);
    expect(finishManualPhaseSplits([1000, 2000, 3000], 4000, "+2")).toEqual([]);
    expect(finishManualPhaseSplits([1000, 2000, 3000], 4000, "DNF")).toEqual([]);
  });
});
