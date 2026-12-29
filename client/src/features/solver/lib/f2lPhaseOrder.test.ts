import { describe, expect, it } from "vitest";
import { SOLVED_FAST_STATE } from "@/lib/fastCube";
import type { SolverResult } from "@/lib/solverRuntime";
import { isReplayableSolution, verifiedF2lPhaseOrder } from "./solutionComparison";
import { sameOpeningFixture } from "./sameOpeningCandidate.fixture";
import { multiSlotOutcomeFixture } from "./multiSlotOutcome.fixture";

const colors = ["U","R","F","D","L","B"] as const;
function rename(result: SolverResult, index: number, name: string): SolverResult {
  const renamed=structuredClone(result);
  const phase=renamed.phases[index]!;
  for (const step of renamed.trace.slice(phase.start,phase.end)) step.phase=name;
  phase.name=name;
  return renamed;
}

describe("verified F2L phase order", () => {
  it.each(colors)("reports actual targets, pair boundaries and written counts in hold %s", color => {
    const original=sameOpeningFixture(color), alternative=sameOpeningFixture(color,true);
    expect(verifiedF2lPhaseOrder(original,original.initial_state,color)).toEqual({
      openingSlots:["BR","BL"],
      phases:[{target:"FR",gained:["FR"],turns:9},{target:"FL",gained:["FL"],turns:3}],
    });
    expect(verifiedF2lPhaseOrder(alternative,alternative.initial_state,color)).toEqual({
      openingSlots:["BR","BL"],
      phases:[{target:"FL",gained:["FL"],turns:3},{target:"FR",gained:["FR"],turns:3}],
    });
    const single=sameOpeningFixture(color,false,true);
    expect(verifiedF2lPhaseOrder(single,single.initial_state,color)).toEqual({
      openingSlots:["FL","BR","BL"],phases:[{target:"FR",gained:["FR"],turns:3}],
    });
    const multi=multiSlotOutcomeFixture(color,true);
    expect(verifiedF2lPhaseOrder(multi,multi.initial_state,color)).toEqual({
      openingSlots:["BR","BL"],phases:[{target:"FL",gained:["FR","FL"],turns:6}],
    });
  });
  it.each(colors)("withholds evidence from unverifiable or noncontiguous named boundaries (%s)", color => {
    const result=sameOpeningFixture(color);
    for (const malformed of [
      rename(result,0,"xcross_FR"), // Opening claims a pair that is not solved.
      rename(result,1,"f2l_BR"),    // Already solved target.
      rename(result,1,"f2l"),       // No named phase before F2L completion.
      rename(result,2,"finish"),    // F2L completed but through an unnamed step.
      multiSlotOutcomeFixture(color,false,"cross"),
      multiSlotOutcomeFixture(color,false,"pair"),
    ]) {
      expect(isReplayableSolution(malformed,result.initial_state)).toBe(true);
      expect(verifiedF2lPhaseOrder(malformed,result.initial_state,color)).toBeNull();
    }
    const reversed=structuredClone(result);
    [reversed.phases[1],reversed.phases[2]]=[reversed.phases[2]!,reversed.phases[1]!];
    expect(verifiedF2lPhaseOrder(reversed,result.initial_state,color)).toBeNull();
    const corrupt=structuredClone(result);
    corrupt.trace.at(-1)!.state="invalid";
    expect(verifiedF2lPhaseOrder(corrupt,result.initial_state,color)).toBeNull();
    const invalidOffset=structuredClone(result);
    invalidOffset.phases[1]!.start+=1;
    expect(verifiedF2lPhaseOrder(invalidOffset,result.initial_state,color)).toBeNull();
    expect(verifiedF2lPhaseOrder(result,SOLVED_FAST_STATE,color)).toBeNull();
  });
});
