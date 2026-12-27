import { describe, expect, it } from "vitest";
import { applyFastMoves, stateFromScramble } from "@/lib/fastCube";
import type { SolverResult } from "@/lib/solverRuntime";
import { compareVideoReference, prepareVideoReference } from "./videoReferenceComparison";

const resultFor = (initial_state: string, moves: string[]): SolverResult => ({
  initial_state, final_state: applyFastMoves(initial_state, moves.join(" ")), phases: [{ moves }],
} as SolverResult);

describe("reference comparison on an independently known held state", () => {
  it("keeps the selected physical grip by relabeling colors only, and compares raw notation", () => {
    const input = prepareVideoReference("R U", "z2", ["D'", "L'", "x"]);
    expect(input.initialState).toBe(stateFromScramble("L D"));
    const comparison = compareVideoReference(input, resultFor(input.initialState, ["D'", "L'"]));
    expect(comparison.actual.counts).toEqual({ etm: 3, stm: 2, rotations: 1 });
    expect(comparison.reference.counts).toEqual({ etm: 2, stm: 2, rotations: 0 });
    // Trailing rotation changes written execution count, not fixed-color milestones.
    expect(comparison.actual.milestones).toEqual({ Cross: 2, F2L: 2, OLL: 2, Solved: 2 });
    expect(comparison.reference.milestones).toEqual(comparison.actual.milestones);
  });

  it("counts wide/slice, inverse moves and rotations at original token boundaries", () => {
    const input = prepareVideoReference("R U", "", ["x", "x'", "r", "r'", "M", "M'", "U'", "R'"]);
    expect(input.actual.counts).toEqual({ etm: 8, stm: 6, rotations: 2 });
    expect(input.actual.milestones.Solved).toBe(8);
    const comparison = compareVideoReference(input, resultFor(input.initialState, ["U'", "R'"]));
    expect(comparison.reference.milestones.Solved).toBe(2);
  });

  it("reports the first reached state even when temporarily undone; it is not a phase boundary", () => {
    const input = prepareVideoReference("R", "", ["R'", "R", "R'", "z2"]);
    expect(input.actual.milestones).toEqual({ Cross: 1, F2L: 1, OLL: 1, Solved: 1 });
    expect(input.actual.disrupted).toEqual({ Cross: true, F2L: true, OLL: true, Solved: true });
  });

  it("rejects missing, already solved or unsupported source and wrong orientation", () => {
    expect(() => prepareVideoReference("", "", ["R'"])).toThrow();
    expect(() => prepareVideoReference("R R'", "", ["x"])).toThrow();
    expect(() => prepareVideoReference("R x", "", ["R'"])).toThrow();
    expect(() => prepareVideoReference("R U", "R", ["U'", "R'"])).toThrow();
    expect(() => prepareVideoReference("R U", "z2", ["U'", "R'"])).toThrow();
  });

  it("replays the reference, refusing unrelated initial state, dishonest final state or unsolved tokens", () => {
    const input = prepareVideoReference("R U", "", ["U'", "R'"]);
    expect(() => compareVideoReference(input, resultFor(stateFromScramble("F U"), ["U'", "F'"]))).toThrow(/different state/);
    const partial = resultFor(input.initialState, ["U'"]);
    expect(() => compareVideoReference(input, partial)).toThrow(/does not solve/);
    expect(() => compareVideoReference(input, { ...partial, final_state: resultFor(input.initialState, ["U'", "R'"]).final_state })).toThrow(/disagrees/);
    expect(() => compareVideoReference(input, { ...partial, phases: [{ moves: ["U' R'"] }] } as SolverResult)).toThrow(/invalid token/);
  });
});
