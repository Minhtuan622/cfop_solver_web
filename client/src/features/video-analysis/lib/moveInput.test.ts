import { describe, expect, it } from "vitest";
import { estimateFps, normalizeMoveInput, parseMoveInput } from "./moveInput";

describe("normalizeMoveInput", () => {
  it.each([
    ["R", "R"],
    ["U'", "U'"],
    ["u2", "u2"],
    ["Rw", "r"],
    ["Rw'", "r'"],
    ["R3", "R'"],
    ["R3'", "R"],
    ["R2'", "R2"],
    ["R’", "R'"],
    ["  M2 ", "M2"],
    ["y", "y"],
    ["x'", "x'"],
  ])("reads %s as %s", (input, expected) => expect(normalizeMoveInput(input)).toBe(expected));

  it.each(["", "Q", "R4", "R0", "Rww", "rw", "Mw", "R''", "2R", "RU"])("rejects %s", input =>
    expect(normalizeMoveInput(input)).toBeNull()
  );
});

describe("parseMoveInput", () => {
  it("splits pasted text into moves and reports pieces it cannot read", () => {
    expect(parseMoveInput("R U R' (U' F2) Q Rw")).toEqual({ moves: ["R", "U", "R'", "U'", "F2", "r"], invalid: ["Q"] });
    expect(parseMoveInput("   ")).toEqual({ moves: [], invalid: [] });
  });
});

describe("estimateFps", () => {
  it("takes the median frame gap so a dropped frame does not skew it", () => {
    const times = [0, 1 / 30, 2 / 30, 4 / 30, 5 / 30, 6 / 30, 7 / 30];
    expect(estimateFps(times)).toBeCloseTo(30, 0);
  });

  it("returns null without enough frames or for implausible rates", () => {
    expect(estimateFps([0, 0.033])).toBeNull();
    expect(estimateFps([0, 1, 2, 3, 4])).toBeNull();
  });
});
