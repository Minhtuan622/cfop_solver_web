import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { CROSS_TO_D_ROTATION } from "@/lib/scrambleOrientation";
import { PSEUDO_SETUP } from "@/features/learn/lib/keyholeExercise";
import { isVerifiedOpeningCandidate, verifiedMultiSlotOutcomes, verifiedF2lPhaseOrder } from "./solutionComparison";

beforeAll(() => {
  wasm.initSync({ module: readFileSync(path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
});
describe("naturally generated WASM multi-slot phase", () => {
  it.each(["U", "R", "F", "D", "L", "B"] as const)("detects a real two-pair phase and ordinary control (%s)", color => {
    const grip = CROSS_TO_D_ROTATION[color];
    const state = (setup: string) => applyFastMoves(SOLVED_FAST_STATE, `${grip} ${setup} ${invertAlgorithm(grip)}`);
    const options = { crossColor: color, opening: "cross", lastLayer: "oll_pll" };
    // Existing verified Pseudo setup: rear pairs solved and both front pairs
    // incomplete. The shortest single-target goal path also completes both.
    // The solver itself must emit the named multi-slot boundary, not a merged fixture.
    const initial = state(PSEUDO_SETUP);
    const result = wasm.solve(initial, options);
    expect(isVerifiedOpeningCandidate(result, initial, color, "cross", { lastLayer: "oll_pll" })).toBe(true);
    expect(verifiedMultiSlotOutcomes(result, initial, color)).toEqual([{ phase: "f2l_FR", gained: ["FR", "FL"] }]);
    expect(verifiedF2lPhaseOrder(result, initial, color)?.phases).toEqual([
      { target: "FR", gained: ["FR", "FL"], turns: result.phases[1]!.moves.filter(move => !/^[xyz]/.test(move)).length },
    ]);
    const ordinary = state("R U R'");
    const ordinaryResult = wasm.solve(ordinary, options);
    expect(isVerifiedOpeningCandidate(ordinaryResult, ordinary, color, "cross", { lastLayer: "oll_pll" })).toBe(true);
    expect(verifiedMultiSlotOutcomes(ordinaryResult, ordinary, color)).toEqual([]);
  });
});
