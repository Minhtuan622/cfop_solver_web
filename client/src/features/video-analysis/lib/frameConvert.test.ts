import { describe, expect, it } from "vitest";
import { applyFastMoves, FAST_MOVE_NAMES, stateFromScramble } from "@/lib/fastCube";
import { toCenterFixedMoves } from "./frameConvert";
import { createRandom } from "./syntheticPlan";

/** Hai chuỗi cho cùng một khối đến một phép xoay cả khối: so bằng cách giữ khối đầu bằng tâm. */
function stateOf(scramble: string, inspection: string, moves: string) {
  return applyFastMoves(applyFastMoves(stateFromScramble(scramble), inspection), moves);
}

function centerFixedState(scramble: string, inspection: string, moves: readonly string[]) {
  const converted = toCenterFixedMoves(inspection, moves)!;
  return applyFastMoves(stateFromScramble(scramble), converted.map(item => item.move).join(" "));
}

/** Đưa khối về cùng hướng bằng cách xoay để tâm U, F về đúng chỗ. */
function reorient(state: string): string {
  for (const first of ["", "x", "x'", "x2", "z", "z'"])
    for (const second of ["", "y", "y'", "y2"]) {
      const candidate = applyFastMoves(state, `${first} ${second}`);
      if (candidate[4] === "U" && candidate[22] === "F") return candidate;
    }
  throw new Error("no orientation");
}

describe("toCenterFixedMoves", () => {
  it("swaps U with D and R with L under the z2 hold and keeps F and B", () => {
    expect(toCenterFixedMoves("z2", ["D2", "R", "D'", "R'", "B2", "F'"])!.map(item => item.move)).toEqual(["U2", "L", "U'", "L'", "B2", "F'"]);
    expect(toCenterFixedMoves("", ["R", "U'"])!.map(item => item.move)).toEqual(["R", "U'"]);
  });

  it("reports which source move each turn came from", () => {
    expect(toCenterFixedMoves("", ["R", "y", "R", "M"])).toEqual([
      { move: "R", source: 0 },
      { move: "B", source: 2 },
      { move: "B", source: 3 },
      { move: "F'", source: 3 },
    ]);
  });

  it("follows whole-cube rotations made during the solve", () => {
    expect(toCenterFixedMoves("", ["y", "R"])!.map(item => item.move)).toEqual(["B"]);
    expect(toCenterFixedMoves("", ["x", "U"])!.map(item => item.move)).toEqual(["F"]);
    expect(toCenterFixedMoves("", ["z", "U"])!.map(item => item.move)).toEqual(["L"]);
    expect(toCenterFixedMoves("", ["y", "y'", "R"])!.map(item => item.move)).toEqual(["R"]);
  });

  it("rejects moves it cannot read", () => {
    expect(toCenterFixedMoves("", ["R", "Q"])).toBeNull();
  });

  it("gives the same cube as the original moves, up to orientation, for every supported move", () => {
    const scramble = "R U2 F' L D B2 R' U";
    for (const move of FAST_MOVE_NAMES) {
      const direct = reorient(stateOf(scramble, "z2", move));
      expect(reorient(centerFixedState(scramble, "z2", [move])), move).toBe(direct);
    }
  });

  it("keeps centres fixed and agrees on random sequences with rotations, slices and wide moves", () => {
    const random = createRandom(7);
    for (let round = 0; round < 100; round += 1) {
      const moves = Array.from({ length: 25 }, () => FAST_MOVE_NAMES[Math.floor(random() * FAST_MOVE_NAMES.length)]);
      const inspection = ["", "z2", "x", "y'"][round % 4];
      const converted = toCenterFixedMoves(inspection, moves)!;
      expect(converted.every(item => /^[URFDLB][2']?$/.test(item.move))).toBe(true);
      const fixed = centerFixedState("R U F", inspection, moves);
      expect(fixed.slice(4, 5) + fixed[13] + fixed[22] + fixed[31] + fixed[40] + fixed[49]).toBe("URFDLB");
      expect(reorient(fixed)).toBe(reorient(stateOf("R U F", inspection, moves.join(" "))));
    }
  });
});
