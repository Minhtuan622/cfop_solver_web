import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyFastMoves, isSolvedAnyOrientation } from "@/lib/fastCube";
import { heldNotationResult, orientForCross, scrambledState, solutionSetupRotation } from "@/lib/scrambleOrientation";
import { cfopReportPayload } from "./solverPresentation";

const initial = scrambledState("R U R' U' L2 D F2 U R2 B' L F'");
const colors = ["U", "R", "F", "D", "L", "B"] as const;

beforeAll(() => {
  wasm.initSync({ module: readFileSync(path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
});

describe("held-frame CFOP report export", () => {
  it.each(colors)("keeps displayed notation and downloaded sticker snapshots in the same frame (%s cross)", color => {
    for (const opening of ["cross", "xcross"] as const) {
      const raw = wasm.solve(initial, { crossColor: color, opening });
      const shown = heldNotationResult(raw, color);
      const before = JSON.stringify(shown);
      const report = cfopReportPayload(shown, color);
      expect(report.format).toBe("cfop-solver-studio/report@1");
      expect(report.coordinateFrame).toEqual({
        notation: "held-cross-down", stickerStates: "held-cross-down",
        crossColor: color, setupRotation: solutionSetupRotation(color),
      });
      expect(report.totalMoves).toBe(raw.trace.length);
      expect(report.algorithm).toBe(shown.algorithm);
      // The export only fixes snapshots; playback/display and engine state
      // are deliberately not changed or mutated.
      expect(JSON.stringify(shown)).toBe(before);
      expect(report.trace.map(step => step.move)).toEqual(shown.trace.map(step => step.move));
      let state = orientForCross(initial, color);
      for (const step of report.trace) {
        state = applyFastMoves(state, step.move);
        expect(state).toBe(step.state);
      }
      expect(state).toBe(orientForCross(raw.final_state, color));
      expect(isSolvedAnyOrientation(state)).toBe(true);

      state = orientForCross(initial, color);
      for (let index = 0; index < report.phases.length; index += 1) {
        const phase = report.phases[index]!;
        state = applyFastMoves(state, phase.algorithm);
        expect(state).toBe(phase.state_after);
        expect(state).toBe(orientForCross(raw.phases[index]!.state_after, color));
      }
      expect(applyFastMoves(orientForCross(initial, color), report.algorithm)).toBe(state);
    }
  });

  it("preserves report@1 studio fields for callers without a held-frame colour", () => {
    const raw = wasm.solve(initial, { crossColor: "D", opening: "cross" });
    const report = cfopReportPayload(raw);
    expect(report.coordinateFrame).toBeUndefined();
    expect(report.trace).toEqual(raw.trace);
    expect(report.phases).toEqual(raw.phases);
    expect(report.algorithm).toBe(raw.algorithm);
  });
});
