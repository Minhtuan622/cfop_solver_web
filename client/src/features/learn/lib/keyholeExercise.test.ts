import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { validateCubeState } from "@/lib/cubeValidation";
import { isSolvedAnyOrientation } from "@/lib/fastCube";
import { KEYHOLE_MOVES, KEYHOLE_SETUP, PSEUDO_SETUP, keyholeCheckpoints } from "./keyholeExercise";
import { LESSONS } from "./curriculum";

beforeAll(() => {
  wasm.initSync({ module: readFileSync(path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm")) });
});

describe("verified instructional Keyhole F2L case", () => {
  it("matches independent WASM sticker replay at every checkpoint", () => {
    const checkpoints = keyholeCheckpoints();
    expect(checkpoints).toHaveLength(6);
    for (let cursor = 0; cursor < checkpoints.length; cursor += 1) {
      const setup = [KEYHOLE_SETUP, ...KEYHOLE_MOVES.slice(0, cursor)].join(" ");
      expect(checkpoints[cursor]!.state).toBe(wasm.scrambleToStickers(setup));
      expect(validateCubeState(checkpoints[cursor]!.state).valid).toBe(true);
    }
  });

  it("starts with a solved cross, FR corner correct, target edge on top, and FL available as keyhole", () => {
    const initial = keyholeCheckpoints()[0]!;
    expect(initial.cross).toBe(true);
    expect(initial.targetCorner).toBe("DRF");
    expect(initial.targetEdge).toBe("UF");
    expect(initial.slots).toEqual({
      FR: { corner: true, edge: false },
      FL: { corner: false, edge: false },
      BR: { corner: true, edge: true },
      BL: { corner: true, edge: true },
    });
  });

  it("temporarily borrows the FL corner position and inserts the FR edge before restoring D", () => {
    const [initial, offset, , beforeInsert, inserted, restored] = keyholeCheckpoints();
    const cubie = (state: string, indices: number[]) => indices.map(index => state[index]).sort().join("");
    expect(offset!.cross).toBe(false);
    expect(offset!.targetCorner).toBe("DBR");
    // The cubie occupying FL's bottom corner really moves into the FR position.
    expect(cubie(offset!.state, [29, 15, 26])).toBe(cubie(initial!.state, [27, 24, 44]));
    expect(beforeInsert!.targetEdge).toBe("UR");
    expect(inserted!.targetEdge).toBe("FR");
    expect(inserted!.slots.FR.edge).toBe(true);
    expect(inserted!.slots.FR.corner).toBe(false);
    expect(inserted!.targetCorner).toBe("DBR");
    expect(inserted!.cross).toBe(false);
    expect(restored!.targetCorner).toBe("DRF");
    expect(restored!.targetEdge).toBe("FR");
    expect(restored!.cross).toBe(true);
    expect(restored!.slots).toEqual({
      FR: { corner: true, edge: true },
      FL: { corner: false, edge: false },
      BR: initial!.slots.BR,
      BL: initial!.slots.BL,
    });
    expect(isSolvedAnyOrientation(restored!.state)).toBe(false);
  });

  it("is an instructional action from the intended advanced lesson, not marked as a generated solution", () => {
    const lesson = LESSONS.find(item => item.id === "s6-slots");
    expect(lesson?.action).toEqual({ href: "/learn/keyhole?example=fr", labelKey: "learn.keyhole.open" });
    expect(lesson?.algs).toBeUndefined();
  });
});

describe("verified pseudo-F2L two-slot case", () => {
  it("matches independent WASM at all checkpoints and restores both front slots together", () => {
    const checkpoints = keyholeCheckpoints(true);
    expect(checkpoints).toHaveLength(6);
    checkpoints.forEach((checkpoint, cursor) => {
      expect(checkpoint.state).toBe(wasm.scrambleToStickers([PSEUDO_SETUP, ...KEYHOLE_MOVES.slice(0, cursor)].join(" ")));
      expect(validateCubeState(checkpoint.state).valid).toBe(true);
    });
    const [start, offset, , joined, inserted, restored] = checkpoints;
    expect(start!.cross).toBe(true);
    expect(start!.slots).toEqual({
      FR: { corner: true, edge: false }, FL: { corner: false, edge: true },
      BR: { corner: true, edge: true }, BL: { corner: true, edge: true },
    });
    expect(start!.otherCorner).toBe("UFL");
    expect(start!.targetEdge).toBe("UF");
    expect(offset!.cross).toBe(false);
    expect(joined!.otherCorner).toBe("URF");
    expect(joined!.targetEdge).toBe("UR");
    expect(inserted!.otherCorner).toBe("DRF");
    expect(inserted!.targetCorner).toBe("DBR");
    expect(inserted!.targetEdge).toBe("FR");
    expect(inserted!.slots.FR).toEqual({ corner: false, edge: true });
    expect(inserted!.cross).toBe(false);
    expect(restored!.cross).toBe(true);
    expect(restored!.targetCorner).toBe("DRF");
    expect(restored!.otherCorner).toBe("DFL");
    expect(Object.values(restored!.slots).every(slot => slot.corner && slot.edge)).toBe(true);
    expect(isSolvedAnyOrientation(restored!.state)).toBe(false);
  });
});
