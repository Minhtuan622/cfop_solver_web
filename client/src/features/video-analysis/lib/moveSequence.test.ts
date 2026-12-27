import { describe, expect, it } from "vitest";
import { FAST_MOVE_NAMES } from "@/lib/fastCube";
import { alignMoveSequences, countAlignmentErrors } from "./moveSequence";
import { createRandom } from "./syntheticPlan";

const split = (text: string) => text.split(" ").filter(Boolean);
const errorsBetween = (predicted: string, truth: string) => countAlignmentErrors(alignMoveSequences(split(predicted), split(truth)));

function levenshtein(left: readonly string[], right: readonly string[]): number {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1)
      current[j] = Math.min(previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1), previous[j] + 1, current[j - 1] + 1);
    previous = current;
  }
  return previous[right.length];
}

describe("alignMoveSequences", () => {
  it("returns only matches for equal sequences", () => {
    expect(alignMoveSequences(["R", "U"], ["R", "U"]).map(op => op.kind)).toEqual(["match", "match"]);
  });

  it("finds substitutions, insertions and deletions", () => {
    expect(alignMoveSequences(["R", "U'", "F"], ["R", "U", "F"])).toContainEqual({ kind: "substitute", predicted: 1, truth: 1 });
    expect(alignMoveSequences(["R", "D", "U"], ["R", "U"])).toContainEqual({ kind: "insert", predicted: 1 });
    expect(alignMoveSequences(["R", "U"], ["R", "F", "U"])).toContainEqual({ kind: "delete", truth: 1 });
    expect(alignMoveSequences([], ["R", "U"]).map(op => op.kind)).toEqual(["delete", "delete"]);
    expect(alignMoveSequences(["R"], []).map(op => op.kind)).toEqual(["insert"]);
  });

  it.each([
    ["R2", "R R"],
    ["r", "R M'"],
    ["x", "r L'"],
    ["R L'", "x M"],
    ["L R", "R L"],
    ["U D'", "y E"],
    ["", "U U'"],
    ["F B' S", "z"],
  ])("treats %s and %s as the same turn", (predicted, truth) => {
    const ops = alignMoveSequences(split(predicted), split(truth));
    expect(countAlignmentErrors(ops)).toBe(0);
    expect(ops.every(op => op.kind === "match" || op.kind === "equivalent")).toBe(true);
  });

  it("counts one missing move as one error even when its neighbours would merge", () => {
    expect(errorsBetween("U U'", "U R U'")).toBe(1);
    expect(errorsBetween("U U", "U R U")).toBe(1);
    expect(errorsBetween("R U R' U2", "R U R' U' U'")).toBe(0);
  });

  it("charges predicted moves that cancel each other, but not cancelling moves in the answer", () => {
    expect(errorsBetween("R U U' F", "R F")).toBe(2);
    expect(errorsBetween("R U2 U2 F", "R F")).toBe(2);
    expect(errorsBetween("R F", "R B' B F")).toBe(0);
  });

  it("does not hide unsupported cancelling turns inside a nonzero equivalent block", () => {
    for (const predicted of ["R R R'", "L R L'", "R2 R2 R"])
      expect(errorsBetween(predicted, "R")).toBe(2);
    expect(errorsBetween("L R L'", "R L L'")).toBe(0);
    expect(errorsBetween("R R'", "R R'")).toBe(0);
    expect(errorsBetween("R R", "R2")).toBe(0);
    expect(errorsBetween("R M'", "r")).toBe(0);
    expect(errorsBetween("R L", "L R")).toBe(0);
  });

  it("never scores worse than plain move-by-move edit distance", () => {
    const random = createRandom(20261205);
    const draw = () => FAST_MOVE_NAMES[Math.floor(random() * FAST_MOVE_NAMES.length)];
    for (let round = 0; round < 200; round += 1) {
      const truth = Array.from({ length: 12 }, draw);
      const predicted = truth.flatMap(move => (random() < 0.15 ? [] : random() < 0.15 ? [draw()] : random() < 0.1 ? [move, draw()] : [move]));
      const errors = countAlignmentErrors(alignMoveSequences(predicted, truth));
      expect(errors).toBeLessThanOrEqual(levenshtein(predicted, truth));
      expect(countAlignmentErrors(alignMoveSequences(truth, truth))).toBe(0);
    }
  });
});
