import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { heldNotationResult, orientForCross, scrambledState } from "@/lib/scrambleOrientation";
import type { SolverResult } from "@/lib/solverRuntime";
import { alternativeOpening, isReplayableSolution, sameSolutionSequence, solutionMeasures } from "./solutionComparison";

const initialState = scrambledState("R U R' U' L2 D F2 U R2 B' L F'");
const colors = ["U", "R", "F", "D", "L", "B"] as const;

beforeAll(() => {
  const file = path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm");
  wasm.initSync({ module: readFileSync(file) });
});

describe("independent CFOP candidate verification", () => {
  it.each(colors)("replays two actual WASM candidates from identical state with cross colour %s", color => {
    const options = { crossColor: color, openingDepth: 8, directNodeBudget: 5000, lastLayer: "auto" } as const;
    const original = wasm.solve(initialState, { ...options, opening: "cross" });
    const alternative = wasm.solve(initialState, { ...options, opening: alternativeOpening(original) });
    expect(isReplayableSolution(original, initialState)).toBe(true);
    expect(isReplayableSolution(alternative, initialState)).toBe(true);
    expect(original.initial_state).toBe(alternative.initial_state);
    expect(original.opening.achieved).toBe("cross");
    expect(alternative.opening.achieved).toBe("xcross");
    expect(sameSolutionSequence(original, alternative)).toBe(false);
    expect(alternativeOpening(alternative)).toBe("cross");
    expect(solutionMeasures(original).turns + solutionMeasures(original).rotations).toBe(original.trace.length);
    // Report copy uses simplified algorithms expressed in the held frame,
    // not the raw trace. Verify this separately for both genuine candidates.
    for (const candidate of [original, alternative]) {
      const held = heldNotationResult(candidate, color);
      let state = orientForCross(initialState, color);
      for (let index = 0; index < candidate.phases.length; index += 1) {
        state = applyFastMoves(state, held.phases[index]!.algorithm);
        expect(state).toBe(orientForCross(candidate.phases[index]!.state_after, color));
      }
      expect(state).toBe(orientForCross(candidate.final_state, color));
      expect(applyFastMoves(orientForCross(initialState, color), held.algorithm)).toBe(state);
    }
  });

  it("refuses a trace from another cube and tampered trace, phase or final states", () => {
    const original = wasm.solve(initialState, { crossColor: "D", opening: "cross" });
    expect(isReplayableSolution(original, SOLVED_FAST_STATE)).toBe(false);
    const changedTrace = structuredClone(original);
    changedTrace.trace[0]!.state = SOLVED_FAST_STATE;
    expect(isReplayableSolution(changedTrace, initialState)).toBe(false);
    const changedPhase = structuredClone(original);
    changedPhase.phases[0]!.moves[0] = "x y";
    expect(isReplayableSolution(changedPhase, initialState)).toBe(false);
    const wrongFinal = { ...original, final_state: initialState };
    expect(isReplayableSolution(wrongFinal, initialState)).toBe(false);
    const incomplete = { ...original, phases: [], trace: [], final_state: initialState };
    expect(isReplayableSolution(incomplete, initialState)).toBe(false);
  });

  it("rejects a correct trace with incorrect report/copy algorithms or tolerated punctuation", () => {
    const original = wasm.solve(initialState, { crossColor: "D", opening: "cross" });
    // These payloads retain the genuine replay trace but have corrupt text
    // used by copy and export; they must not be offered as verified candidates.
    const corruptPhase = structuredClone(original);
    corruptPhase.phases[0]!.algorithm = "x";
    expect(isReplayableSolution(corruptPhase, initialState)).toBe(false);
    expect(isReplayableSolution({ ...original, algorithm: "x" }, initialState)).toBe(false);
    const punctuation = structuredClone(original);
    punctuation.phases[0]!.moves[0] += ",";
    punctuation.trace[0]!.move += ",";
    expect(isReplayableSolution(punctuation, initialState)).toBe(false);
    const corruptCopy = structuredClone(original);
    corruptCopy.phases[0]!.algorithm += ",";
    expect(isReplayableSolution(corruptCopy, initialState)).toBe(false);
  });

  it("counts written rotations separately; half turns count once", () => {
    const moves = ["R2", "U", "x'", "y2", "Rw'", "M"];
    const phase = { moves: moves.slice(0, 3) };
    const result = { trace: moves.map(move => ({ move })), phases: [phase] } as SolverResult;
    expect(solutionMeasures(result)).toEqual({ turns: 4, rotations: 2, openingTurns: 2 });
    const same = { ...result, trace: moves.map(move => ({ move: move === "Rw'" ? "r'" : move })) } as SolverResult;
    expect(sameSolutionSequence(result, same)).toBe(true);
    // A different valid written sequence isn't incorrectly deduplicated by final state.
    const a = ["R", "R"];
    const b = ["R2"];
    expect(applyFastMoves(SOLVED_FAST_STATE, a.join(" "))).toBe(applyFastMoves(SOLVED_FAST_STATE, b.join(" ")));
    expect(sameSolutionSequence(
      { trace: a.map(move => ({ move })) } as SolverResult,
      { trace: b.map(move => ({ move })) } as SolverResult
    )).toBe(false);
  });
});
