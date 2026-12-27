import { describe, expect, it } from "vitest";
import type { ReconstructedMove, VideoLabel, VideoReconstruction } from "./reconstruction";
import { RECOGNITION_GATE, scoreMissingPrediction, scoreReconstruction, summarizeScores } from "./reconstructionMetrics";

const LABEL: VideoLabel = {
  version: 1,
  id: "synthetic-0001",
  source: "synthetic",
  scramble: "R U F",
  inspection: "",
  moves: [
    { move: "F'", startMs: 0, endMs: 100 },
    { move: "U'", startMs: 200, endMs: 300 },
    { move: "R'", startMs: 400, endMs: 500 },
  ],
  phases: [],
};

function prediction(moves: Array<[string, number?, number?]>, inspection = ""): VideoReconstruction {
  return {
    version: 1,
    scramble: LABEL.scramble,
    inspection,
    producer: "engine",
    moves: moves.map(([move, confidence = 0.95, startMs = 0]): ReconstructedMove => ({
      move,
      startMs,
      endMs: startMs + 100,
      confidence,
    })),
  };
}

describe("scoreReconstruction", () => {
  it("scores a perfect result", () => {
    const score = scoreReconstruction(prediction([["F'", 0.9, 0], ["U'", 0.9, 230], ["R'", 0.9, 380]]), LABEL);
    expect(score).toMatchObject({ accuracy: 1, exact: true, editDistance: 0, solves: true, inspectionCorrect: true });
    expect(score.timingErrorsMs).toEqual([0, 30, 20]);
    expect(score.flagRecall).toBeNull();
  });

  it("counts a flagged substitution as a caught error", () => {
    const score = scoreReconstruction(prediction([["F'"], ["U", 0.3], ["R'"]]), LABEL);
    expect(score).toMatchObject({ editDistance: 1, exact: false, solves: false, flagRecall: 1, flagPrecision: 1 });
    expect(score.accuracy).toBeCloseTo(2 / 3);
  });

  it("treats a missed move as caught when a neighbouring move is flagged", () => {
    expect(scoreReconstruction(prediction([["F'", 0.4], ["R'"]]), LABEL)).toMatchObject({ editDistance: 1, flagRecall: 1 });
    expect(scoreReconstruction(prediction([["F'"], ["R'"]]), LABEL)).toMatchObject({ editDistance: 1, flagRecall: 0 });
  });

  it("does not count an unflagged extra move as caught, nor a flagged correct move as useful", () => {
    const score = scoreReconstruction(prediction([["F'", 0.2], ["U'"], ["D"], ["R'"]]), LABEL);
    expect(score).toMatchObject({ editDistance: 1, flaggedMoves: 1, flaggedErrors: 0, flagRecall: 0, flagPrecision: 0 });
  });

  it("compares notation-equivalent results as equal", () => {
    const label: VideoLabel = { ...LABEL, scramble: "r U", moves: [{ move: "U'" }, { move: "r'" }] };
    const result = { ...prediction([["U'"], ["M"], ["R'"]]), scramble: "r U" };
    expect(scoreReconstruction(result, label)).toMatchObject({ exact: true, solves: true });
  });

  it("scores unsupported cancelling predictions as extras even when the final cube is solved", () => {
    const label: VideoLabel = { ...LABEL, scramble: "R'", moves: [{ move: "R" }] };
    for (const moves of [[["R"], ["R"], ["R'"]], [["L"], ["R"], ["L'"]]] as Array<Array<[string]>>) {
      const result = { ...prediction(moves), scramble: label.scramble };
      const score = scoreReconstruction(result, label);
      expect(score).toMatchObject({ accuracy: 0, editDistance: 2, exact: false, solves: true, flagRecall: 0 });
      expect(summarizeScores([score]).gate.passed).toBe(false);
    }
    const trueCancellation: VideoLabel = { ...label, moves: [{ move: "R" }, { move: "L" }, { move: "L'" }] };
    expect(scoreReconstruction({ ...prediction([["L"], ["R"], ["L'"]]), scramble: label.scramble }, trueCancellation))
      .toMatchObject({ accuracy: 1, editDistance: 0, exact: true, solves: true });
  });

  it("checks the inspection rotation by orientation, not spelling", () => {
    const label: VideoLabel = { ...LABEL, inspection: "z2", moves: [{ move: "F'" }, { move: "D'" }, { move: "L'" }] };
    const result = prediction([["F'"], ["D'"], ["L'"]], "x2 y2");
    expect(scoreReconstruction(result, label)).toMatchObject({ inspectionCorrect: true, exact: true, solves: true });
    expect(scoreReconstruction(prediction([["F'"], ["D'"], ["L'"]], "x2"), label).inspectionCorrect).toBe(false);
  });
});

describe("summarizeScores", () => {
  it("pools moves across solves and applies the recognition gate", () => {
    const perfect = scoreReconstruction(prediction([["F'"], ["U'"], ["R'"]]), LABEL);
    const oneFlaggedError = scoreReconstruction(prediction([["F'"], ["U", 0.1], ["R'"]]), LABEL);
    const summary = summarizeScores([perfect, perfect, perfect, perfect, oneFlaggedError]);
    expect(summary).toMatchObject({ count: 5, truthMoves: 15, editDistance: 1, exactRate: 0.8, solveRate: 0.8, flagRecall: 1 });
    expect(summary.accuracy).toBeCloseTo(14 / 15);
    expect(summary.medianEditsPerSolve).toBe(0);
    expect(summary.gate).toEqual({ accuracy: true, flagRecall: true, passed: true });

    const unflagged = scoreReconstruction(prediction([["F'"], ["U"], ["R"]]), LABEL);
    expect(summarizeScores([unflagged]).gate).toEqual({ accuracy: false, flagRecall: false, passed: false });
    expect(summarizeScores([]).gate.passed).toBe(false);
    expect(RECOGNITION_GATE).toEqual({ accuracy: 0.9, flagRecall: 0.8 });
  });
});


describe("scoreMissingPrediction", () => {
  it("does not give credit for an absent result, even when truth moves cancel", () => {
    const label = { ...LABEL, scramble: "", moves: [{ move: "R" }, { move: "R'" }] };
    // An intentionally supplied empty result can be equivalent; an absent file cannot.
    expect(scoreReconstruction(prediction([]), label).accuracy).toBe(1);
    const missing = scoreMissingPrediction(label);
    expect(missing).toMatchObject({ accuracy: 0, editDistance: 2, exact: false, solves: false, inspectionCorrect: false, flagRecall: 0 });
    expect(summarizeScores([missing])).toMatchObject({ accuracy: 0, solveRate: 0, exactRate: 0, gate: { passed: false } });
  });

  it("gives no credit to a missing result even for an empty label", () => {
    const missing = scoreMissingPrediction({ ...LABEL, scramble: "", moves: [] });
    expect(missing.accuracy).toBe(0);
    expect(summarizeScores([missing])).toMatchObject({ accuracy: 0, exactRate: 0, solveRate: 0, gate: { passed: false } });
  });
});
