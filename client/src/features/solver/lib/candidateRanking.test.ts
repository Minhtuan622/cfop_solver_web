import { describe, expect, it } from "vitest";
import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import type { SolverResult } from "@/lib/solverRuntime";
import { isVerifiedOpeningCandidate, rankDistinctCandidates } from "./solutionComparison";

function fixture(moves: string[], initialState = applyFastMoves(SOLVED_FAST_STATE, "R2")): SolverResult {
  let state = initialState;
  const trace = moves.map((move, index) => ({ move, index: index + 1, phase: "cross", state: state = applyFastMoves(state, move) }));
  return {
    initial_state: initialState, final_state: state, algorithm: moves.join(" "), trace,
    phases: [{ name: "cross", algorithm: moves.join(" "), moves, state_after: state, valid_after: true, predicate_after: true,
      case_id: null, start: 0, end: moves.length }],
    opening: { requested: "cross", target: "cross", achieved: "cross", attempts: ["cross"], fallback_count: 0, did_fallback: false },
    last_layer: { requested: "auto", achieved: "oll_pll", attempts: ["oll_pll"], fallback_count: 0, did_fallback: false },
  };
}

const rank = (original: SolverResult, candidates: (SolverResult | null)[]) => rankDistinctCandidates(original, candidates);

describe("ranking distinct replay-verified comparison candidates", () => {
  it("counts written 180-degree turns once, prioritises turns then rotations, and ignores input ordering", () => {
    const original = fixture(["R", "R"]);
    const fewerTurns = fixture(["R2", "x2"]);
    const fewerRotations = fixture(["R2"]);
    for (const result of [original, fewerTurns, fewerRotations]) {
      expect(isVerifiedOpeningCandidate(result, original.initial_state, "D", "cross")).toBe(true);
    }
    const expected = [
      { result: fewerRotations, rank: 1 },
      { result: fewerTurns, rank: 2 },
      { result: original, rank: 3 },
    ];
    expect(rank(original, [fewerTurns, fewerRotations])).toEqual(expected);
    expect(rank(original, [fewerRotations, fewerTurns])).toEqual(expected);
  });

  it("gives physically distinct tied sequences the same rank; does not count duplicate telemetry as another candidate", () => {
    const original = fixture(["R2", "U2", "U2"]);
    const another = fixture(["D2", "D2", "R2"]);
    const slower = fixture(["R2", "U2", "U2", "D2", "D2"]);
    const duplicate = structuredClone(original);
    duplicate.opening = { ...duplicate.opening, requested: "xcross", target: "xcross", did_fallback: true, fallback_count: 1 };
    expect(rank(original, [duplicate, another, slower])).toEqual([
      { result: original, rank: 1 }, { result: another, rank: 1 }, { result: slower, rank: 3 },
    ]);
    expect(rank(original, [duplicate])).toEqual([{ result: original, rank: 1 }]);
  });

  it("normalizes equivalent wide-turn notation without inventing equivalent but distinct executions", () => {
    const initial = applyFastMoves(SOLVED_FAST_STATE, "r2");
    const original = fixture(["r2"], initial);
    const alias = fixture(["Rw2"], initial);
    const split = fixture(["r", "r"], initial);
    expect(rank(original, [alias, split, null])).toEqual([
      { result: original, rank: 1 }, { result: split, rank: 2 },
    ]);
  });

  it("does not rank another initial state, corrupted trace, or an unfinished replay", () => {
    const original = fixture(["R2"]);
    const corrupt = fixture(["R", "R"]); corrupt.trace[0]!.state = SOLVED_FAST_STATE;
    const anotherState = fixture(["U2"], applyFastMoves(SOLVED_FAST_STATE, "U2"));
    const unfinished = fixture(["R"]);
    expect(rank(original, [corrupt, anotherState, unfinished])).toEqual([{ result: original, rank: 1 }]);
    expect(rank(corrupt, [original])).toEqual([]);
  });
});
