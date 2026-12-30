import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { CROSS_TO_D_ROTATION } from "@/lib/scrambleOrientation";
import { isVerifiedSameOpeningCandidate, sameOpeningSlotOrder, sameOpeningSlotOrders, isVerifiedSameOpeningOrderCandidate, verifiedF2lPhaseOrder } from "./solutionComparison";

beforeAll(() => {
  wasm.initSync({ module: readFileSync(path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
});
describe("actual WASM fixed-order comparison", () => {
  it.each(["U", "R", "F", "D", "L", "B"] as const)("preserves exact opening and verified phase evidence (%s)", color => {
    const grip = CROSS_TO_D_ROTATION[color];
    const state = applyFastMoves(SOLVED_FAST_STATE, `${grip} R U R' L' U' L ${invertAlgorithm(grip)}`);
    const options = { crossColor: color, opening: "cross", lastLayer: "oll_pll" };
    const original = wasm.solve(state, options);
    const order = sameOpeningSlotOrder(original, color)!;
    expect(order).not.toBeNull();
    const alternate = wasm.solve(state, { ...options, f2lSlotOrder: order });
    expect(isVerifiedSameOpeningCandidate(original, alternate, state, color, "cross", { lastLayer: "oll_pll" }, order)).toBe(true);
    const before = verifiedF2lPhaseOrder(original, state, color);
    const after = verifiedF2lPhaseOrder(alternate, state, color);
    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    expect(before!.openingSlots).toEqual(after!.openingSlots);
    expect(before!.phases[0]!.target).not.toBe(after!.phases[0]!.target);
    expect(after!.phases[0]!.target).toBe(order[0]);
    expect(wasm.solve(state, options)).toEqual(original);
  });
  it.each(["U", "R", "F", "D", "L", "B"] as const)("validates each available first-slot order without relaxing the original deterministic verifier (%s)", color => {
    const state = wasm.scrambleToStickers("U' R B2 U2 L F2 R' D2 L B R' F' L U' L D' B' R' U R2 F' U' F' U2 F2");
    const options = { crossColor: color, opening: "cross", lastLayer: "auto", openingDepth: 8, openingFindResult: false, directNodeBudget: 5000, excludedSlots: [], timeBudgetSec: 40, nodeBudget: 400_000 };
    const original = wasm.solve(state, options);
    const originalDetails = verifiedF2lPhaseOrder(original, state, color)!;
    const orders = sameOpeningSlotOrders(original, color);
    expect(orders).toHaveLength(3 - originalDetails.openingSlots.length);
    expect(orders[0]).toEqual(sameOpeningSlotOrder(original, color));
    const seenFirst = new Set<string>();
    for (const [index, order] of orders.entries()) {
      expect(seenFirst.has(order[0]!)).toBe(false);
      seenFirst.add(order[0]!);
      const alternate = wasm.solve(state, { ...options, f2lSlotOrder: order });
      const verify = (candidate: typeof alternate, candidateOrder = order) =>
        isVerifiedSameOpeningOrderCandidate(original, candidate, state, color, "cross", { lastLayer: "auto" }, candidateOrder);
      expect(verify(alternate)).toBe(true);
      expect(isVerifiedSameOpeningCandidate(original, alternate, state, color, "cross", { lastLayer: "auto" }, order)).toBe(index === 0);
      expect(verify(alternate, [...order].reverse())).toBe(false);
      expect(verify(alternate, [order[0]!, order[0]!, order[2]!, order[3]!])).toBe(false);
      expect(verify(original)).toBe(false);
      expect(verify({ ...alternate, initial_state: SOLVED_FAST_STATE })).toBe(false);
      expect(verify({ ...alternate, trace: alternate.trace.map((step, stepIndex) => stepIndex === 0 ? { ...step, state: SOLVED_FAST_STATE } : step) })).toBe(false);
      expect(verify({ ...alternate, last_layer: { ...alternate.last_layer, requested: "oll_pll" } })).toBe(false);
    }
  });

  it("rejects invalid permutations and supports cancellation without a retry", () => {
    const state = wasm.scrambleToStickers("D2 F2 U' B2 R2 B2 R2 L B' D' F D2 F B2 U' R' L F2 U2");
    expect(() => wasm.solve(state, { f2lSlotOrder: ["FR", "FR", "FL", "BL"] })).toThrow();
    expect(() => wasm.solve(state, { f2lSlotOrder: ["FR", "FL", "BL"] })).toThrow();
    expect(() => wasm.solve(state, { f2lSlotOrder: ["FR", "FL", "BL", "X"] })).toThrow();
    expect(() => wasm.solve(state, { f2lSlotOrder: ["FL", "FR", "BR", "BL"] }, () => false)).toThrow();
  });
});
