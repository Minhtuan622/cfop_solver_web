import { describe, expect, it } from "vitest";
import type { ManualSession } from "./manualSession";
import { isRotationMove, videoMetrics } from "./videoMetrics";

const move = (move: string, startMs: number, endMs = startMs) => ({ move, startMs, endMs, confidence: 0.4 });
const sample = (...moves: ManualSession["moves"]): ManualSession => ({ scramble: "R U", inspection: "z2", startMs: 0, endMs: 4000, moves });

describe("video reconstruction metrics", () => {
  it("counts raw face, slice, wide, half and rotation notation without converting, combining or cancelling", () => {
    const session = sample(...["R", "R'", "U2", "r", "l2", "M", "E'", "S2", "x", "y'", "z2"].map((token, index) => move(token, index * 200, index * 200 + 100)));
    expect(videoMetrics(session)).toMatchObject({ counts: { etm: 11, stm: 8, rotations: 3 }, markedDurationMs: 4000, stmPerSecond: 2, timingValid: true, gaps: [] });
    expect(isRotationMove("x2")).toBe(true);
    expect(isRotationMove("M2")).toBe(false);
    expect(isRotationMove("r")).toBe(false);
  });
  it("counts no rotation from inspection and counts consecutive inverse moves separately", () => {
    expect(videoMetrics(sample(move("R", 10, 110), move("R'", 120, 220))).counts).toEqual({ etm: 2, stm: 2, rotations: 0 });
    expect(videoMetrics(sample(move("x2", 10, 110))).counts).toEqual({ etm: 1, stm: 0, rotations: 1 });
  });
  it("finds only recorded gaps at or above 400ms, including rotations as executions, not pre/post marks", () => {
    const result = videoMetrics(sample(move("U'", 500, 600), move("x", 999, 1200), move("R'", 1600, 1800), move("y2", 2400, 2500)));
    expect(result.gaps).toEqual([
      { afterIndex: 1, startMs: 1200, endMs: 1600, durationMs: 400 },
      { afterIndex: 2, startMs: 1800, endMs: 2400, durationMs: 600 },
    ]);
    expect(result.stmPerSecond).toBe(0.5);
  });
  it("permits a reviewed total rate from point timestamps but never interprets them as measured gaps", () => {
    const result = videoMetrics(sample(move("U'", 100), move("R'", 1500)));
    expect(result).toMatchObject({ timingValid: true, stmPerSecond: 0.5, gaps: null });
    expect(videoMetrics(sample(move("U'", 100, 200), move("R'", 1500))).gaps).toBeNull();
  });
  it.each([
    ["overlap", sample(move("U'", 100, 700), move("R'", 600, 800))],
    ["out of order", sample(move("U'", 1600, 1800), move("R'", 100, 200))],
    ["before mark", { ...sample(move("U'", 100, 200)), startMs: 150 }],
    ["after mark", sample(move("U'", 3900, 4100))],
    ["missing end", { ...sample(move("U'", 100, 200)), endMs: null }],
    ["reversed marks", { ...sample(move("U'", 100, 200)), startMs: 5000 }],
    ["submillisecond range", { ...sample(move("U'", 0)), endMs: 0.001 }],
    ["nonfinite move", sample(move("U'", 100, Infinity))],
    ["invalid notation", sample(move("R2'", 100, 200))],
  ] as const)("does not compute a rate or gaps for %s", (_, session) => {
    expect(videoMetrics(session)).toMatchObject({ timingValid: false, stmPerSecond: null, gaps: null });
  });
});
