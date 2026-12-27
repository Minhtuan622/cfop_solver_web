import { describe, expect, it } from "vitest";
import { applyFastMoves } from "@/lib/fastCube";
import { heldMove, orientForCross } from "@/lib/scrambleOrientation";
import { profileFixture } from "./moveFamilyProfile.fixture";
import { heldMoveFamilyProfile, moveFamilyProfile } from "./moveFamilyProfile";
import { compareUserSolution } from "./userSolutionComparison";


describe("written move-family profile", () => {
  it("counts aliases and overlapping layer half-turns, not rotation half-turns", () => {
    expect(moveFamilyProfile(["R", "R2′", "L’", "Uw2'", "r", "M2", "S'", "x2", "z"])).toEqual({ faces: { R: 2, L: 1, U: 0, D: 0, F: 0, B: 0 }, wide: 2, slice: 2, halfTurns: 3, rotations: 2 });
    expect(moveFamilyProfile([])).toEqual({ faces: { R: 0, L: 0, U: 0, D: 0, F: 0, B: 0 }, wide: 0, slice: 0, halfTurns: 0, rotations: 0 });
  });
  it.each(["R U", "Q", "R3", "Rww", "2Rw", "R''", "", "(R)"])("rejects unsupported token %s", token => {
    expect(moveFamilyProfile(["R", token])).toBeNull();
  });
  it.each(["U", "R", "F", "D", "L", "B"] as const)("shows both independently solved references in selected hold %s", color => {
    const reference = profileFixture();
    const held = reference.trace.map(step => heldMove(step.move, color));
    const profile = heldMoveFamilyProfile(reference, color)!;
    expect(profile).toEqual(moveFamilyProfile(held));
    expect(Object.values(profile.faces).reduce((a,b) => a+b, 0) + profile.wide + profile.slice + profile.rotations).toBe(reference.trace.length);
    expect(profile.halfTurns).toBe(4);
    expect(profile.rotations).toBe(2);
    expect(applyFastMoves(orientForCross(reference.initial_state, color), held.join(" "))).toBe(orientForCross(reference.final_state, color));
    const compared = compareUserSolution(reference, reference.initial_state, color, held.join(" "));
    expect(compared.ok).toBe(true);
    if (compared.ok) { expect(compared.reference.profile).toEqual(profile); expect(compared.submitted.profile).toEqual(profile); }
    const bad = compareUserSolution(reference, reference.initial_state, color, held.join(" ") + " R");
    expect(bad).toEqual({ ok: false, reason: "unsolved" });
  });
  it("remaps nonuniform studio face counts to selected held notation", () => {
    const trace = profileFixture().trace;
    const standard = heldMoveFamilyProfile({ trace }, "D")!;
    const rotated = heldMoveFamilyProfile({ trace }, "L")!;
    expect(standard.faces.R).toBe(2);
    expect(rotated.faces.R).not.toBe(2);
    expect(heldMoveFamilyProfile({ trace: [{ ...trace[0]!, move: "Q" }] }, "L")).toBeNull();
  });
});
