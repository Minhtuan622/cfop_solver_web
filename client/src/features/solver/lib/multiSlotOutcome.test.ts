import { describe, expect, it } from "vitest";
import { SOLVED_FAST_STATE } from "@/lib/fastCube";
import { isReplayableSolution, verifiedMultiSlotOutcomes } from "./solutionComparison";
import { sameOpeningFixture } from "./sameOpeningCandidate.fixture";
import { multiSlotOutcomeFixture } from "./multiSlotOutcome.fixture";

describe("verified multiple newly completed pairs", () => {
  it.each(["U", "R", "F", "D", "L", "B"] as const)("reports original-hold pair gains for %s with rotation and ordinary controls", color => {
    for (const rotate of [false, true]) {
      const r = multiSlotOutcomeFixture(color, rotate);
      expect(verifiedMultiSlotOutcomes(r, r.initial_state, color)).toEqual([{ phase: "f2l_FL", gained: ["FR", "FL"] }]);
      const wrongName = structuredClone(r);
      wrongName.phases[1]!.name = "f2l_BR";
      for (const step of wrongName.trace) if (step.phase === "f2l_FL") step.phase = "f2l_BR";
      expect(isReplayableSolution(wrongName, r.initial_state)).toBe(true);
      expect(verifiedMultiSlotOutcomes(wrongName, r.initial_state, color)).toEqual([]);
      const generic = structuredClone(r);
      generic.phases[1]!.name = "f2l";
      for (const step of generic.trace) if (step.phase === "f2l_FL") step.phase = "f2l";
      expect(isReplayableSolution(generic, r.initial_state)).toBe(true);
      expect(verifiedMultiSlotOutcomes(generic, r.initial_state, color)).toEqual([]);
      const invalid = structuredClone(r); invalid.trace.at(-1)!.state = "invalid";
      expect(verifiedMultiSlotOutcomes(invalid, r.initial_state, color)).toEqual([]);
      expect(verifiedMultiSlotOutcomes(r, SOLVED_FAST_STATE, color)).toEqual([]);
    }
    for (const loss of ["cross", "pair"] as const) {
      const lost = multiSlotOutcomeFixture(color, false, loss);
      expect(isReplayableSolution(lost, lost.initial_state)).toBe(true);
      expect(verifiedMultiSlotOutcomes(lost, lost.initial_state, color)).toEqual([]);
    }
    const ordinary = sameOpeningFixture(color, true);
    expect(isReplayableSolution(ordinary, ordinary.initial_state)).toBe(true);
    expect(verifiedMultiSlotOutcomes(ordinary, ordinary.initial_state, color)).toEqual([]);
  });
});
