import { describe, expect, it } from "vitest";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { CROSS_TO_D_ROTATION } from "@/lib/scrambleOrientation";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import { verifiedF2lTurnMeasures, isVerifiedOpeningCandidate, comparisonMeasures, comparisonDelta } from "./solutionComparison";

const sune = "R U R' U R U2 R'";
const fr = "R U R'";
const fl = "L' U' L";

function fixture(color: CrossColor, extended: boolean, alreadyF2l = false): SolverResult {
  const grip = CROSS_TO_D_ROTATION[color];
  const inStudio = (alg: string) => [grip, alg, invertAlgorithm(grip)].filter(Boolean).join(" ");
  const initial_state = applyFastMoves(SOLVED_FAST_STATE, inStudio(alreadyF2l ? sune : [sune, fr, fl].join(" ")));
  let state = initial_state;
  const trace: SolverResult["trace"] = [];
  const opening = extended ? "xcross" : "cross";
  const first = inStudio(extended ? invertAlgorithm(fl) : "");
  const stages = [[extended ? "xcross_FL" : "cross", alreadyF2l ? "" : first],
    ...(!extended && !alreadyF2l ? [["f2l_FL", inStudio(invertAlgorithm(fl))]] : []),
    ...(!alreadyF2l ? [["f2l_FR", inStudio(invertAlgorithm(fr))]] : []),
    ["oll", inStudio(invertAlgorithm(sune))], ["pll", ""]] as const;
  const phases = stages.map(([name, text]) => {
    const moves = text!.split(/\s+/).filter(Boolean);
    const start = trace.length;
    for (const move of moves) trace.push({ phase: name!, move, index: trace.length + 1, state: state = applyFastMoves(state, move) });
    return { name: name!, moves, algorithm: moves.join(" "), start, end: trace.length, state_after: state, predicate_after: true, valid_after: true, case_id: null };
  });
  return {
    initial_state, final_state: state, phases, trace, algorithm: trace.map(x => x.move).join(" "),
    opening: { requested: opening, target: opening, achieved: opening, attempts: [opening], fallback_count: 0, did_fallback: false },
    last_layer: { requested: "oll_pll", achieved: "oll_pll", attempts: ["oll_pll"], fallback_count: 0, did_fallback: false },
  };
}

describe("physical common F2L milestone measures", () => {
  it.each(["U", "R", "F", "D", "L", "B"] as const)("compares through F2L across opening tiers in the %s Cross hold", color => {
    for (const extended of [false, true]) {
      const result = fixture(color, extended);
      expect(isVerifiedOpeningCandidate(result, result.initial_state, color, extended ? "xcross" : "cross")).toBe(true);
      expect(verifiedF2lTurnMeasures(result, result.initial_state, color)).toEqual({ throughF2l: 6, afterF2l: 7 });
    }
    const original = fixture(color, false), alternative = fixture(color, true);
    expect(comparisonDelta(comparisonMeasures(original, original.initial_state, color), comparisonMeasures(alternative, original.initial_state, color))).toEqual({ turns: 0, rotations: color === "D" ? 0 : -2, f2l: { throughF2l: 0, afterF2l: 0 } });
  });
  it("keeps a real zero when the opening ends with F2L already solved", () => {
    const result = fixture("D", false, true);
    expect(verifiedF2lTurnMeasures(result, result.initial_state, "D")).toEqual({ throughF2l: 0, afterF2l: 7 });
  });
  it("does not infer a milestone from a corrupted replay, wrong initial state or missing named F2L evidence", () => {
    const result = fixture("D", false);
    expect(verifiedF2lTurnMeasures(result, SOLVED_FAST_STATE, "D")).toBeNull();
    const corrupted = structuredClone(result); corrupted.trace[0]!.state = SOLVED_FAST_STATE;
    expect(verifiedF2lTurnMeasures(corrupted, result.initial_state, "D")).toBeNull();
    const missing = structuredClone(result);
    for (const phase of missing.phases) if (phase.name.startsWith("f2l_")) phase.name = "unknown";
    for (const step of missing.trace) if (step.phase.startsWith("f2l_")) step.phase = "unknown";
    expect(verifiedF2lTurnMeasures(missing, result.initial_state, "D")).toBeNull();
    const known = comparisonMeasures(result, result.initial_state, "D"), unknown = comparisonMeasures(missing, result.initial_state, "D");
    for (const [original, alternative] of [[known, unknown], [unknown, known], [unknown, unknown]] as const) {
      expect(comparisonDelta(original, alternative)).toEqual({ turns: 0, rotations: 0, f2l: null });
    }
  });
});
