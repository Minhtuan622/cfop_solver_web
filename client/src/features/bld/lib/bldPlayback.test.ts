import { describe, expect, it } from "vitest";
import { applyFastMoves, isSolvedAnyOrientation, stateFromScramble } from "@/lib/fastCube";
import type { BldRuntimeCatalogs } from "./bldExecution";
import { cyclePermutation, findCycleAlgorithm } from "./bldCycleSearch";
import { planBldPlayback, playableBldMoves } from "./bldPlayback";

const emptyCatalogs = { edge: {}, corner: {}, parity: {}, flip: {}, twist: {} } as unknown as BldRuntimeCatalogs;

describe("planBldPlayback", () => {
  it("solves a 3-cycle scramble with generated commutators only", () => {
    const scramble = "R U R' U' R' F R2 U' R' U' R U R' F'";
    const plan = planBldPlayback({ scramble, catalogs: emptyCatalogs, profile: { preferredAlgorithms: {} } });
    expect(plan.solved).toBe(true);
    expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(scramble), plan.moves.join(" ")))).toBe(true);
  }, 30_000);

  it("solves scrambles that end in wide moves or cube rotations", () => {
    for (const tail of ["Rw Uw", "y", "Fw'", "x2 z"]) {
      const scramble = `R U R' U' R' F R2 U' R' U' R U R' F' ${tail}`;
      const plan = planBldPlayback({ scramble, catalogs: emptyCatalogs, profile: { preferredAlgorithms: {} } });
      expect(plan.solved).toBe(true);
      expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(scramble), plan.moves.join(" ")))).toBe(true);
    }
  }, 60_000);

  it("fixes parity cases", () => {
    const scramble = "R U R' F' R U R' U' R' F R2 U' R' U'";
    const plan = planBldPlayback({ scramble, catalogs: emptyCatalogs, profile: { preferredAlgorithms: {} } });
    expect(plan.solved).toBe(true);
  }, 30_000);
});

describe("cycle search", () => {
  it("finds an algorithm whose effect is exactly the requested corner 3-cycle", () => {
    const perm = cyclePermutation("corner", ["A", "M", "N"]);
    const algorithm = findCycleAlgorithm("corner", perm);
    expect(algorithm).not.toBeNull();
    const labels = Array.from({ length: 54 }, (_, index) => String.fromCharCode(0x4e00 + index)).join("");
    const after = applyFastMoves(labels, (algorithm as string[]).join(" "));
    perm.forEach((target, source) => expect(after[target]).toBe(labels[source]));
  }, 30_000);
});

describe("playableBldMoves", () => {
  it("chỉ trả về nước đi khi chuỗi giải xong khối", () => {
    expect(playableBldMoves({ moves: ["R", "U"], solved: true })).toEqual(["R", "U"]);
    expect(playableBldMoves({ moves: ["R", "U"], solved: false })).toEqual([]);
    expect(playableBldMoves(null)).toEqual([]);
  });

  it("trả về cùng một mảng rỗng để không làm hoạt cảnh tính lại", () => {
    expect(playableBldMoves(null)).toBe(playableBldMoves({ moves: ["R"], solved: false }));
  });
});
