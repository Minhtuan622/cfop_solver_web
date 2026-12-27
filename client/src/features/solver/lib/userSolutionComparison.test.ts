import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { scrambledState, heldMove } from "@/lib/scrambleOrientation";
import { SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { compareUserSolution, MAX_USER_SOLUTION_CHARS, MAX_USER_SOLUTION_MOVES, parseUserSolution } from "./userSolutionComparison";

const sample = scrambledState("R U R' U' L2 D F2 U R2 B' L F'");

beforeAll(() => {
  wasm.initSync({ module: readFileSync(path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
});

describe("strict bounded notation", () => {
  it("accepts face, wide, slice and rotation tokens with prime variants and normalizes aliases", () => {
    expect(parseUserSolution(" R U′\n Rw2' r’ M E2 S' x y2 z' ")).toEqual({
      ok: true, moves: ["R", "U'", "r2", "r'", "M", "E2", "S'", "x", "y2", "z'"],
    });
  });
  it.each(["RUR'", "[R,U]", "(R U)", "R // note", "3Rw", "R3", "Q", "rww", "M''", "x2y"])("rejects unsupported or ambiguous notation %s", text => {
    expect(parseUserSolution(text)).toEqual({ ok: false, reason: "notation" });
  });
  it("does not expand unbounded or empty input, with inclusive limits", () => {
    expect(parseUserSolution(" \n")).toEqual({ ok: false, reason: "empty" });
    expect(parseUserSolution("R ".repeat(MAX_USER_SOLUTION_MOVES)).ok).toBe(true);
    expect(parseUserSolution("R ".repeat(MAX_USER_SOLUTION_MOVES + 1))).toEqual({ ok: false, reason: "tooLong" });
    expect(parseUserSolution(" ".repeat(MAX_USER_SOLUTION_CHARS - 1) + "R").ok).toBe(true);
    expect(parseUserSolution(" ".repeat(MAX_USER_SOLUTION_CHARS) + "R")).toEqual({ ok: false, reason: "tooLong" });
  });
});

describe("independent same-state held replay", () => {
  it.each(["U", "R", "F", "D", "L", "B"] as const)("checks actual WASM notation in the shown hold (%s cross)", color => {
    const reference = wasm.solve(sample, { crossColor: color, opening: "cross", lastLayer: "auto" });
    const heldMoves = reference.trace.map(step => heldMove(step.move, color)).join(" ");
    const result = compareUserSolution(reference, sample, color, heldMoves);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.reference).toEqual(result.submitted);
    expect(result.reference.milestones.cross.first).toBeLessThanOrEqual(result.reference.milestones.f2l.first);
    expect(result.reference.milestones.f2l.first).toBeLessThanOrEqual(result.reference.milestones.oll.first);
    expect(result.reference.milestones.oll.first).toBeLessThanOrEqual(result.reference.milestones.solved.first);
    expect(result.reference.milestones.solved.first).toBeLessThanOrEqual(reference.trace.length);
  });

  it("checks explicit wide/slice/rotation variations without merging or rewarding them", () => {
    const color = "U";
    const reference = wasm.solve(sample, { crossColor: color, opening: "xcross" });
    const held = reference.trace.map(step => heldMove(step.move, color)).join(" ");
    const result = compareUserSolution(reference, sample, color, `Rw r' M M′ x x' ${held}`);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.submitted.turns - result.reference.turns).toBe(4);
    expect(result.submitted.rotations - result.reference.rotations).toBe(2);
  });

  it("rejects a different cube, tampered reference, and unfinished user sequence without metrics", () => {
    const reference = wasm.solve(sample, { crossColor: "D", opening: "cross" });
    expect(compareUserSolution(reference, SOLVED_FAST_STATE, "D", "R")).toEqual({ ok: false, reason: "reference" });
    const corrupt = structuredClone(reference);
    corrupt.trace[0]!.state = SOLVED_FAST_STATE;
    expect(compareUserSolution(corrupt, sample, "D", "R")).toEqual({ ok: false, reason: "reference" });
    expect(compareUserSolution(reference, sample, "D", "R")).toEqual({ ok: false, reason: "unsolved" });
    expect(compareUserSolution(reference, sample, "D", "R Q")).toEqual({ ok: false, reason: "notation" });
  });

  it("marks a previously achieved milestone lost again, but never treats rotation alone as loss", () => {
    const start = stateFromScramble("U");
    const reference = wasm.solve(start, { crossColor: "D", opening: "cross" });
    const rotated = compareUserSolution(reference, start, "D", "y y' U' x");
    expect(rotated.ok).toBe(true);
    if (!rotated.ok) return;
    expect(rotated.submitted.milestones.cross).toEqual({ first: 0, laterLost: false });
    expect(rotated.submitted.milestones.f2l).toEqual({ first: 0, laterLost: false });
    expect(rotated.submitted.milestones.oll).toEqual({ first: 0, laterLost: false });
    expect(rotated.submitted.milestones.solved).toEqual({ first: 3, laterLost: false });
    const restored = compareUserSolution(reference, start, "D", "R R' U'");
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.submitted.milestones.cross).toEqual({ first: 0, laterLost: true });
    expect(restored.submitted.milestones.f2l).toEqual({ first: 0, laterLost: true });
    expect(restored.submitted.milestones.oll).toEqual({ first: 0, laterLost: true });
    expect(restored.submitted.milestones.solved).toEqual({ first: 3, laterLost: false });
  });

  it("counts first observation, not final move, if a solved state is reached and later disturbed", () => {
    const start = stateFromScramble("R");
    const reference = wasm.solve(start, { crossColor: "D", opening: "cross" });
    const result = compareUserSolution(reference, start, "D", "R' F F'");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.submitted.milestones.solved).toEqual({ first: 1, laterLost: true });
    expect(result.submitted.turns).toBe(3);
  });
});
