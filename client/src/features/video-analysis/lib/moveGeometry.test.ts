import { describe, expect, it } from "vitest";
import { applyFastMoves, FAST_MOVE_NAMES, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { FACELETS, faceletIndex, layerTurnFor, type Axis, type Face, type LayerTurn, type Vec3 } from "./moveGeometry";

const NORMALS: Record<Face, Vec3> = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };

function rotateVector([x, y, z]: Vec3, axis: Axis, angle: number): Vec3 {
  const cos = Math.round(Math.cos(angle));
  const sin = Math.round(Math.sin(angle));
  if (axis === "x") return [x, y * cos - z * sin, y * sin + z * cos];
  if (axis === "y") return [x * cos + z * sin, y, -x * sin + z * cos];
  return [x * cos - y * sin, x * sin + y * cos, z];
}

function faceOf(normal: Vec3): Face {
  return (Object.keys(NORMALS) as Face[]).find(face => NORMALS[face].every((value, axis) => value === normal[axis]))!;
}

/** Quay vật lý từng ô theo ma trận quay (giống renderer 3D) rồi đọc lại chuỗi 54 ô. */
function applyPhysically(state: string, turn: LayerTurn): string {
  const axisIndex = { x: 0, y: 1, z: 2 }[turn.axis];
  const out = state.split("");
  for (const facelet of FACELETS) {
    if (!turn.layers.includes(facelet.position[axisIndex])) continue;
    const position = rotateVector(facelet.position, turn.axis, turn.angle);
    const normal = rotateVector(NORMALS[facelet.face], turn.axis, turn.angle);
    out[faceletIndex(faceOf(normal), position)] = state[facelet.index];
  }
  return out.join("");
}

describe("FACELETS", () => {
  it("maps the 54 facelets one-to-one onto fastCube indexes", () => {
    expect(FACELETS.map(facelet => facelet.index)).toEqual(Array.from({ length: 54 }, (_, index) => index));
    expect(FACELETS.filter(facelet => facelet.face === "U").every(facelet => facelet.index < 9)).toBe(true);
  });
});

describe("layerTurnFor", () => {
  it("covers every move fastCube supports", () => {
    expect(FAST_MOVE_NAMES.filter(move => !layerTurnFor(move))).toEqual([]);
    expect(layerTurnFor("Q")).toBeNull();
  });

  it("uses the right-hand rule around the positive axis", () => {
    expect(layerTurnFor("R")).toEqual({ axis: "x", layers: [1], angle: -Math.PI / 2 });
    expect(layerTurnFor("L")).toEqual({ axis: "x", layers: [-1], angle: Math.PI / 2 });
    expect(layerTurnFor("M")).toEqual({ axis: "x", layers: [0], angle: Math.PI / 2 });
    expect(layerTurnFor("E")).toEqual({ axis: "y", layers: [0], angle: Math.PI / 2 });
    expect(layerTurnFor("S")).toEqual({ axis: "z", layers: [0], angle: -Math.PI / 2 });
    expect(layerTurnFor("U2")).toEqual({ axis: "y", layers: [1], angle: -Math.PI });
    expect(layerTurnFor("x'")).toEqual({ axis: "x", layers: [-1, 0, 1], angle: Math.PI / 2 });
  });

  it("animates every move into exactly the state fastCube computes", () => {
    const scrambled = applyFastMoves(SOLVED_FAST_STATE, "R U2 F' L D B2 M E' S r' u2 f");
    for (const move of FAST_MOVE_NAMES)
      expect(applyPhysically(scrambled, layerTurnFor(move)!), move).toBe(applyFastMoves(scrambled, move));
  });
});
