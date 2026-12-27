import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyFastMoves, isSolvedAnyOrientation, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { CROSS_TO_D_ROTATION, heldMove, orientForCross, scrambledState, studioScrambleAlg } from "@/lib/scrambleOrientation";
import { MAX_USER_SOLUTION_MOVES } from "./userSolutionComparison";
import { rewriteRotationTokens, rotationFreeSolution } from "./rotationFreeNotation";

const sample = "R U R' U' L2 D F2 U R2 B' L F'";
const initial = scrambledState(sample);
const colours = ["U", "R", "F", "D", "L", "B"] as const;
const rotation = /^[xyz](?:2|')?$/;
const join = (...parts: string[]) => parts.filter(Boolean).join(" ");

beforeAll(() => {
  wasm.initSync({ module: readFileSync(path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
});

describe("exact rotation factorization", () => {
  it("handles nontrivial wide, slice, face and composed rotation conjugations on arbitrary cubes", () => {
    const sequences = [
      "x Rw M2 y' r2 S z2 L' E2 Fw' x' B2",
      "z' M E' x2 U R' y S2 Lw D' z Uw2",
      "x y z2 R U2 M' Rw2 E S' f' L2 y' B x",
      "x x' R2 y y2 y U' z2 z2",
    ];
    for (const source of sequences) {
      const tokens = source.split(" ");
      const result = rewriteRotationTokens(tokens);
      expect(result.ok, source).toBe(true);
      if (!result.ok) continue;
      expect(result.moves.some(move => rotation.test(move))).toBe(false);
      expect(result.originalRotations).toBe(tokens.filter(move => rotation.test(move)).length);
      expect(result.moves.length).toBe(tokens.length - result.originalRotations);
      for (const start of ["", sample, "F2 U L B' D2 R U2"]) {
        const expected = wasm.scrambleToStickers(join(start, source));
        expect(wasm.scrambleToStickers(join(start, result.moves.join(" "), result.residualRotation)), source).toBe(expected);
      }
    }
  });

  it("cross-checks every move family under each elementary rotation with Rust/WASM", () => {
    for (const turn of ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"]) {
      for (const move of ["R", "U2", "F'", "Dw", "Lw2", "Bw'", "M", "E'", "S2"]) {
        const raw = [turn, move];
        const result = rewriteRotationTokens(raw);
        expect(result.ok, raw.join(" ")).toBe(true);
        if (!result.ok) continue;
        expect(result.moves).toHaveLength(1);
        expect(rotation.test(result.moves[0]!)).toBe(false);
        expect(wasm.scrambleToStickers(join(sample, result.moves[0]!, result.residualRotation))).toBe(
          wasm.scrambleToStickers(join(sample, raw.join(" ")))
        );
      }
    }
  });

  it("preserves no-rotation notation and reports cancelling rotations without inventing layer turns", () => {
    expect(rewriteRotationTokens(["R2", "U'", "M", "r2"])).toEqual({
      ok: true, moves: ["R2", "U'", "M", "r2"], residualRotation: "", originalTurns: 4, originalRotations: 0,
    });
    expect(rewriteRotationTokens(["x", "x'"])).toEqual({
      ok: true, moves: [], residualRotation: "", originalTurns: 0, originalRotations: 2,
    });
    const residual = rewriteRotationTokens(["y"]);
    expect(residual.ok && residual.residualRotation).toBe("y");
  });

  it("rejects bounded or unsupported tokens without an output", () => {
    expect(rewriteRotationTokens(["R U", ""])).toEqual({ ok: false, reason: "notation" });
    expect(rewriteRotationTokens(["x", "Q"])).toEqual({ ok: false, reason: "notation" });
    expect(rewriteRotationTokens(Array(MAX_USER_SOLUTION_MOVES + 1).fill("R"))).toEqual({ ok: false, reason: "tooLong" });
    expect(rewriteRotationTokens(["R".repeat(4097)])).toEqual({ ok: false, reason: "tooLong" });
  });
});

describe("rotation-free selected solver reference", () => {
  it.each(colours)("verifies actual solved WASM reference from the same initial hold (%s cross)", color => {
    const reference = wasm.solve(initial, { crossColor: color, opening: "cross", lastLayer: "auto" });
    const result = rotationFreeSolution(reference, initial, color);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const rawHeld = reference.trace.map(step => heldMove(step.move, color));
    const heldStart = orientForCross(initial, color);
    const outputEnd = applyFastMoves(heldStart, result.moves.join(" "));
    expect(isSolvedAnyOrientation(outputEnd)).toBe(true);
    expect(isSolvedAnyOrientation(applyFastMoves(heldStart, rawHeld.join(" ")))).toBe(true);
    expect(result.originalTurns).toBe(rawHeld.length - result.originalRotations);
    expect(result.originalRotations).toBe(rawHeld.filter(move => rotation.test(move)).length);
    expect(result.moves.every(move => !rotation.test(move))).toBe(true);
    const setup = join(studioScrambleAlg(sample), CROSS_TO_D_ROTATION[color]);
    const expected = wasm.scrambleToStickers(join(setup, rawHeld.join(" ")));
    expect(wasm.scrambleToStickers(join(setup, result.moves.join(" "), result.residualRotation))).toBe(expected);
    if (color === "U") expect(result.originalRotations).toBeGreaterThan(0); // actual regression fixture
  });

  it("does not rewrite a reference from a different cube or tampered/unfinished replay", () => {
    const reference = wasm.solve(initial, { crossColor: "D", opening: "cross" });
    expect(rotationFreeSolution(reference, SOLVED_FAST_STATE, "D")).toEqual({ ok: false, reason: "reference" });
    const invalid = structuredClone(reference);
    invalid.trace[0]!.state = SOLVED_FAST_STATE;
    expect(rotationFreeSolution(invalid, initial, "D")).toEqual({ ok: false, reason: "reference" });
    expect(rotationFreeSolution({ ...reference, trace: [], phases: [], final_state: initial }, initial, "D")).toEqual({ ok: false, reason: "reference" });
  });

  it("discloses the residual hold if a verified solved sequence ends at a different orientation", () => {
    const reference = wasm.solve(initial, { crossColor: "D", opening: "cross" });
    const final = reference.phases.at(-1)!;
    const rotatedEnd = applyFastMoves(reference.final_state, "y");
    final.moves.push("y");
    final.algorithm += " y";
    final.state_after = rotatedEnd;
    final.end += 1;
    reference.trace.push({ index: reference.trace.length + 1, phase: final.name, move: "y", state: rotatedEnd });
    reference.final_state = rotatedEnd;
    reference.algorithm += " y";
    const result = rotationFreeSolution(reference, initial, "D");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.originalRotations).toBeGreaterThan(0);
    expect(result.residualRotation).not.toBe("");
    const output = applyFastMoves(initial, result.moves.join(" "));
    expect(output).not.toBe(rotatedEnd);
    expect(isSolvedAnyOrientation(output)).toBe(true);
    expect(applyFastMoves(output, result.residualRotation)).toBe(rotatedEnd);
  });
});
