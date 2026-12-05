import { describe, expect, it } from "vitest";
import {
  checkReconstruction,
  findLabelProblems,
  solveStartState,
  videoLabelSchema,
  videoReconstructionSchema,
  type VideoLabel,
} from "./reconstruction";
import { SOLVED_FAST_STATE } from "@/lib/fastCube";

function label(overrides: Partial<VideoLabel> = {}): VideoLabel {
  return {
    version: 1,
    id: "synthetic-0001",
    source: "synthetic",
    scramble: "R U",
    inspection: "",
    moves: [
      { move: "U'", startMs: 1000, endMs: 1200 },
      { move: "R'", startMs: 1300, endMs: 1500 },
    ],
    phases: [{ name: "f2l", from: 0, to: 2 }],
    video: { file: "synthetic-0001.webm", width: 640, height: 360, fps: 30, durationMs: 2500 },
    ...overrides,
  };
}

describe("videoReconstructionSchema", () => {
  const valid = {
    version: 1,
    scramble: "R U",
    inspection: "z2",
    producer: "engine",
    moves: [{ move: "D'", startMs: 0, endMs: 120, confidence: 0.9 }],
  };

  it("accepts a well-formed result", () => {
    expect(videoReconstructionSchema.parse(valid)).toEqual(valid);
  });

  it("rejects wide-move spellings, reversed times, bad confidence and non-rotation inspection", () => {
    const withMove = (move: object) => ({ ...valid, moves: [{ ...valid.moves[0], ...move }] });
    expect(videoReconstructionSchema.safeParse(withMove({ move: "Rw" })).success).toBe(false);
    expect(videoReconstructionSchema.safeParse(withMove({ startMs: 200 })).success).toBe(false);
    expect(videoReconstructionSchema.safeParse(withMove({ confidence: 1.5 })).success).toBe(false);
    expect(videoReconstructionSchema.safeParse({ ...valid, inspection: "R" }).success).toBe(false);
  });
});

describe("checkReconstruction", () => {
  it("accepts moves that solve the cube, in the frame given by inspection", () => {
    expect(checkReconstruction({ scramble: "R U", inspection: "", moves: [{ move: "U'" }, { move: "R'" }] }).valid).toBe(true);
    expect(checkReconstruction({ scramble: "R U", inspection: "z2", moves: [{ move: "D'" }, { move: "L'" }] }).valid).toBe(true);
    expect(solveStartState("", "z2")).not.toBe(SOLVED_FAST_STATE);
  });

  it("reports unfinished and unsupported sequences", () => {
    expect(checkReconstruction({ scramble: "R U", inspection: "", moves: [{ move: "U'" }] })).toMatchObject({
      valid: false,
      error: "unfinished",
    });
    expect(checkReconstruction({ scramble: "R Q", inspection: "", moves: [] })).toEqual({ valid: false, error: "unsupported" });
  });
});

describe("findLabelProblems", () => {
  it("accepts a consistent label", () => {
    expect(videoLabelSchema.parse(label())).toEqual(label());
    expect(findLabelProblems(label())).toEqual([]);
  });

  it("flags unsolved moves, overlapping times, broken phases and moves past the video end", () => {
    expect(findLabelProblems(label({ moves: [{ move: "U'" }] }))).toContainEqual({ kind: "unsolved" });
    expect(
      findLabelProblems(
        label({
          moves: [
            { move: "U'", startMs: 1000, endMs: 1400 },
            { move: "R'", startMs: 1300, endMs: 1500 },
          ],
        })
      )
    ).toEqual([{ kind: "timing", index: 1 }]);
    expect(findLabelProblems(label({ phases: [{ name: "f2l", from: 0, to: 1 }] }))).toEqual([{ kind: "phases" }]);
    expect(findLabelProblems(label({ video: { ...label().video!, durationMs: 1400 } }))).toEqual([{ kind: "duration" }]);
  });
});
