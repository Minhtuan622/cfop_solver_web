import { describe, expect, it } from "vitest";
import { SOLVED_FAST_STATE } from "@/lib/fastCube";
import { sameOpeningFixture as fixture } from "./sameOpeningCandidate.fixture";
import type { SolverResult } from "@/lib/solverRuntime";
import { isVerifiedOpeningCandidate, isVerifiedSameOpeningCandidate, sameOpeningSlotOrder } from "./solutionComparison";


describe("verified same opening alternative", () => {
  it.each(["U", "R", "F", "D", "L", "B"] as const)("requires exact opening and different unsolved fixed slot in physical hold %s", color => {
    const original = fixture(color), alternate = fixture(color, true);
    const order = sameOpeningSlotOrder(original, color)!;
    expect(order[0]).toBe("FL");
    const verify = (candidate: SolverResult) => isVerifiedSameOpeningCandidate(original, candidate, original.initial_state, color, "cross", { lastLayer: "oll_pll" }, order);
    expect(verify(alternate)).toBe(true);
    expect(verify(original)).toBe(false);
    const anotherOpening = fixture(color, true, false, "x x'");
    expect(isVerifiedOpeningCandidate(anotherOpening, original.initial_state, color, "cross", { lastLayer: "oll_pll" })).toBe(true);
    expect(verify(anotherOpening)).toBe(false);
    expect(sameOpeningSlotOrder(fixture(color, false, true), color)).toBeNull();
    const metadata = structuredClone(alternate); metadata.opening.achieved = "xcross";
    expect(verify(metadata)).toBe(false);
    const corrupt = structuredClone(alternate); corrupt.trace[0]!.state = SOLVED_FAST_STATE;
    expect(verify(corrupt)).toBe(false);
    expect(isVerifiedSameOpeningCandidate(original, alternate, original.initial_state, color, "cross", { lastLayer: "oll_pll" }, ["FR", "FL", "BR", "BL"])).toBe(false);
  });
});
