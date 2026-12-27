import { describe, expect, it } from "vitest";
import { SOLVED_FAST_STATE, stateFromScramble, validateRecordedSolution, parseFastMoves, invertAlgorithm } from "./fastCube";

describe("validateRecordedSolution", () => {
  it("accepts a recorded sequence that exactly returns a scramble to solved", () => {
    expect(validateRecordedSolution(stateFromScramble("R U"), "U' R'")).toMatchObject({ valid: true, normalized: "U' R'" });
  });

  it("rejects a sequence that leaves the cube unsolved", () => {
    expect(validateRecordedSolution(stateFromScramble("R U"), "U'")).toMatchObject({ valid: false, error: "unfinished" });
  });

  it("rejects unsupported notation but allows an intentionally empty recording", () => {
    expect(validateRecordedSolution(SOLVED_FAST_STATE, "R Q")).toMatchObject({ valid: false, error: "unsupported" });
    expect(validateRecordedSolution(SOLVED_FAST_STATE, "")).toMatchObject({ valid: true, normalized: "", error: "empty" });
  });

  it("builds a valid visible state for BLD-style wide-turn scrambles", () => {
    const state = stateFromScramble("D' R2 U Dw Rw2 F'");
    expect(state).toHaveLength(54);
    expect(state).not.toBe(SOLVED_FAST_STATE);
  });
});

describe("physical quarter-turn aliases", () => {
  it.each([
    ["R3'", "R"], ["R3", "R'"], ["R2'", "R2"], ["R1", "R"], ["R1'", "R'"],
    ["Rw3′", "r"], ["M2’", "M2"], ["U’", "U'"], ["F′", "F'"], ["x3'", "x"],
  ])("replays %s exactly as %s", (alias, canonical) => {
    expect(parseFastMoves(alias)).toEqual([canonical]);
    expect(stateFromScramble(alias)).toBe(stateFromScramble(canonical));
    expect(invertAlgorithm(alias)).toBe(invertAlgorithm(canonical));
  });

  it("does not falsely accept three reverse turns as the inverse of a forward turn", () => {
    const initial = stateFromScramble("R");
    expect(validateRecordedSolution(initial, "R3'")).toMatchObject({ valid: false, error: "unfinished" });
    expect(validateRecordedSolution(initial, "R3")).toMatchObject({ valid: true, normalized: "R'" });
    expect(validateRecordedSolution(stateFromScramble("R'"), "R3'")).toMatchObject({ valid: true, normalized: "R" });
    for (const token of ["Q3'", "R33'", "R3''", "R4", "3Rw"]) {
      expect(validateRecordedSolution(SOLVED_FAST_STATE, token)).toMatchObject({ valid: false, error: "unsupported" });
    }
  });
});
