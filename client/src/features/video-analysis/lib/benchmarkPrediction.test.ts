import { describe, expect, it } from "vitest";
import { benchmarkTimelineValid, enginePrediction, knownBenchmarkMetadataValid, scoreBlindPrediction, unavailablePrediction } from "./benchmarkPrediction";
import type { ReconstructedMove, VideoLabel } from "./reconstruction";
import { invertAlgorithm } from "@/lib/fastCube";

const timed = (moves: string[]): ReconstructedMove[] => moves.map((move, i) => ({ move, startMs: i * 300 + 100, endMs: i * 300 + 250, confidence: 0.9 }));

const label: VideoLabel = {
  version: 1, id: "rotated", source: "synthetic",
  scramble: "R U", inspection: "z2",
  moves: timed(["D'", "L'", "x"]), phases: [],
};

describe("blind benchmark", () => {
  it("serializes engine data, including relative frame and predicted rather than labelled timing", () => {
    const moves = timed(["D'", "L'", "x"]);
    const result = enginePrediction("blind", { moves, scramble: invertAlgorithm(moves.map(item => item.move).join(" ")), lostFrames: 2 });
    expect(result.scramble).toBe("x' L D");
    expect(result.scramble).not.toBe(label.scramble);
    expect(result.inspection).toBe("");
    expect(result.benchmark).toMatchObject({ status: "complete", mode: "blind", frame: "solved-end-relative", startMs: 100, endMs: 850, lostFrames: 2 });
    const scored = scoreBlindPrediction(result, label, 0.6);
    expect(scored.score).toMatchObject({ accuracy: 1, exact: true, inspectionCorrect: true, solves: true });
    expect(scored.diagnostics).toEqual({ startStateCorrect: true, startOrientationCorrect: true, solvesFromTruth: true, startErrorMs: 0, endErrorMs: 0, confidentMoveRate: 1, phases: [] });
  });

  it("reports phase-local match coverage and boundary error only for aligned moves", () => {
    const moves = timed(["D'", "L'", "x"]);
    moves[1].confidence = 0.3;
    moves[1].endMs += 20;
    const result = enginePrediction("blind", { moves, scramble: "x' L D", lostFrames: 0 });
    const scored = scoreBlindPrediction(result, { ...label, phases: [{ name: "a", from: 0, to: 2 }, { name: "b", from: 2, to: 3 }] }, 0.6);
    expect(scored.diagnostics.phases).toEqual([
      { name: "a", truthMoves: 2, matchedTruthMoves: 2, confidentMoveRate: 0.5, endErrorMs: 20 },
      { name: "b", truthMoves: 1, matchedTruthMoves: 1, confidentMoveRate: 1, endErrorMs: 0 },
    ]);
  });

  it("rejects a wrong predicted starting state even if the moves exactly match", () => {
    const result = enginePrediction("blind", { moves: timed(["D'", "L'", "x"]), scramble: "F U", lostFrames: 0 });
    const scored = scoreBlindPrediction(result, label, 0.6);
    expect(scored.score.accuracy).toBe(1);
    expect(scored.diagnostics).toMatchObject({ startStateCorrect: false, solvesFromTruth: true });
  });

  it("does not count the tautological inverse of incorrect moves as a valid reconstruction", () => {
    const moves = timed(["U'", "F'"]);
    const result = enginePrediction("blind", { moves, scramble: invertAlgorithm(moves.map(move => move.move).join(" ")), lostFrames: 0 });
    const scored = scoreBlindPrediction(result, label, 0.6);
    expect(scored.score.solves).toBe(false);
    expect(scored.diagnostics).toMatchObject({ startStateCorrect: false, solvesFromTruth: false });
  });

  it("does not award cancelled/failed runs credit for equivalent empty moves", () => {
    const cancelled = unavailablePrediction("blind", "cancelled", "interrupted");
    const failed = enginePrediction("blind", { moves: [], scramble: "", failure: "no-solved-end", lostFrames: 4 });
    const cancelling = { ...label, scramble: "", inspection: "", moves: timed(["R", "R'"]) };
    for (const prediction of [cancelled, failed]) {
      const scored = scoreBlindPrediction(prediction, cancelling, 0.6);
      expect(scored.score).toMatchObject({ accuracy: 0, exact: false, solves: false });
      expect(scored.diagnostics.startStateCorrect).toBe(false);
    }
  });

  it("retains known scramble input in known mode, clearly labelled as supplied", () => {
    const result = enginePrediction("known", { moves: timed(["D'", "L'", "x"]), lostFrames: 0 }, { scramble: label.scramble, inspection: label.inspection });
    expect(result).toMatchObject({ scramble: "R U", inspection: "z2", benchmark: { mode: "known", frame: "wca", status: "complete" } });
  });
});

it("rejects impossible benchmark chronology without inventing timing tolerance", () => {
  const clip = { file: "synthetic.webm", width: 320, height: 180, fps: 30, durationMs: 1000 };
  const moves = timed(["D'", "L'", "x"]);
  expect(benchmarkTimelineValid(moves, clip)).toBe(true);
  const overlapping = moves.map((m, i) => i === 1 ? { ...m, startMs: 200 } : m);
  expect(benchmarkTimelineValid(overlapping, clip)).toBe(false);
  const reversed = [{ ...moves[0], startMs: 700, endMs: 800 }, moves[1], moves[2]];
  expect(benchmarkTimelineValid(reversed, clip)).toBe(false);
  const result = enginePrediction("blind", { moves: overlapping, scramble: "x' L D", lostFrames: 0 });
  expect(scoreBlindPrediction(result, { ...label, video: clip }, 0.6).score).toMatchObject({ accuracy: 0, exact: false, solves: false, timingErrorsMs: [] });
  expect(benchmarkTimelineValid([{ ...moves[0], startMs: 0, endMs: 0 }, { ...moves[1], startMs: 0, endMs: 0 }], clip)).toBe(true);
  expect(benchmarkTimelineValid([{ ...moves[0], startMs: 2000, endMs: 2033 }], { ...clip, durationMs: 2017 })).toBe(true);
  expect(benchmarkTimelineValid([{ ...moves[0], startMs: 2000, endMs: 2035 }], { ...clip, durationMs: 2017 })).toBe(false);
  expect(benchmarkTimelineValid([{ ...moves[0], startMs: 2000, endMs: 2035 }])).toBe(true);
});

it("requires exact supplied input and consistent complete metadata in known mode", () => {
  const moves = timed(["D'", "L'", "x"]);
  const good = enginePrediction("known", { moves, lostFrames: 0 }, { scramble: label.scramble, inspection: label.inspection });
  expect(knownBenchmarkMetadataValid(good, label)).toBe(true);
  expect(knownBenchmarkMetadataValid({ ...good, scramble: "F" }, label)).toBe(false);
  expect(knownBenchmarkMetadataValid({ ...good, inspection: "" }, label)).toBe(false);
  expect(knownBenchmarkMetadataValid({ ...good, moves: [] }, label)).toBe(false);
  expect(knownBenchmarkMetadataValid({ ...good, benchmark: { ...good.benchmark!, frame: "solved-end-relative" } }, label)).toBe(false);
  expect(knownBenchmarkMetadataValid({ ...good, benchmark: { ...good.benchmark!, startMs: 0 } }, label)).toBe(false);
});
