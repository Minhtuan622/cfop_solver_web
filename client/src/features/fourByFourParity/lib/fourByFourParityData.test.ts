import { describe, expect, it } from "vitest";
import { applyNxnMoves, nxnSolvedState } from "@/lib/nxnCube";
import { reduceToThreeByThree, threeByThreeParity } from "@/features/beginner/lib/fourByFourReduction";
import { OLL_PARITY_CASES_SOURCE } from "./fourByFourParityData";

describe("OLL parity catalog", () => {
  it.each(OLL_PARITY_CASES_SOURCE.map(item => [item.id, item.algorithm] as const))(
    "%s chỉ lật đúng một cạnh, giữ tâm và cạnh đã ghép",
    (_id, algorithm) => {
      const state = applyNxnMoves(4, nxnSolvedState(4), algorithm);
      for (let face = 0; face < 6; face += 1) {
        const centers = [5, 6, 9, 10].map(cell => state[face * 16 + cell]);
        expect(new Set(centers).size).toBe(1);
      }
      const parity = threeByThreeParity(reduceToThreeByThree(Uint8Array.from(state, letter => "URFDLB".indexOf(letter))));
      expect(parity).toEqual({ oll: true, pll: false });
    }
  );
});
