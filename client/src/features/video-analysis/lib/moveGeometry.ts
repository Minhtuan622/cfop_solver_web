import { applyFastMoves, FAST_MOVE_NAMES } from "@/lib/fastCube";

export type Axis = "x" | "y" | "z";
export type Face = "U" | "R" | "F" | "D" | "L" | "B";
export type Vec3 = readonly [number, number, number];

/** Một nước xoay dưới dạng hình học: các lớp nằm trên trục `axis` có toạ độ thuộc `layers` quay một góc `angle` (radian, quy tắc bàn tay phải). */
export type LayerTurn = { axis: Axis; layers: readonly number[]; angle: number };

export type Facelet = { index: number; face: Face; position: Vec3 };

const AXIS_INDEX: Record<Axis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

const FACE_NORMAL: Record<Face, Vec3> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

const FACE_OFFSET: Record<Face, number> = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 };

const MOVE_LAYERS: Record<string, { axis: Axis; layers: readonly number[] }> = {
  R: { axis: "x", layers: [1] },
  L: { axis: "x", layers: [-1] },
  M: { axis: "x", layers: [0] },
  r: { axis: "x", layers: [0, 1] },
  l: { axis: "x", layers: [-1, 0] },
  x: { axis: "x", layers: [-1, 0, 1] },
  U: { axis: "y", layers: [1] },
  D: { axis: "y", layers: [-1] },
  E: { axis: "y", layers: [0] },
  u: { axis: "y", layers: [0, 1] },
  d: { axis: "y", layers: [-1, 0] },
  y: { axis: "y", layers: [-1, 0, 1] },
  F: { axis: "z", layers: [1] },
  B: { axis: "z", layers: [-1] },
  S: { axis: "z", layers: [0] },
  f: { axis: "z", layers: [0, 1] },
  b: { axis: "z", layers: [-1, 0] },
  z: { axis: "z", layers: [-1, 0, 1] },
};

/** Chỉ số ô màu trong chuỗi 54 ký tự của `fastCube`, theo mặt và toạ độ khối con (-1, 0, 1). */
export function faceletIndex(face: Face, [x, y, z]: Vec3): number {
  switch (face) {
    case "U":
      return FACE_OFFSET.U + (z + 1) * 3 + (x + 1);
    case "D":
      return FACE_OFFSET.D + (1 - z) * 3 + (x + 1);
    case "F":
      return FACE_OFFSET.F + (1 - y) * 3 + (x + 1);
    case "B":
      return FACE_OFFSET.B + (1 - y) * 3 + (1 - x);
    case "R":
      return FACE_OFFSET.R + (1 - y) * 3 + (1 - z);
    default:
      return FACE_OFFSET.L + (1 - y) * 3 + (z + 1);
  }
}

function buildFacelets(): Facelet[] {
  const facelets: Facelet[] = [];
  for (const face of Object.keys(FACE_NORMAL) as Face[]) {
    const normal = FACE_NORMAL[face];
    const fixedAxis = normal.findIndex(component => component !== 0);
    const coords = [-1, 0, 1];
    for (const a of coords)
      for (const b of coords) {
        const free = [0, 1, 2].filter(axis => axis !== fixedAxis);
        const position: [number, number, number] = [0, 0, 0];
        position[fixedAxis] = normal[fixedAxis];
        position[free[0]] = a;
        position[free[1]] = b;
        facelets.push({ index: faceletIndex(face, position), face, position });
      }
  }
  return facelets.sort((left, right) => left.index - right.index);
}

/** 54 ô màu, mỗi ô kèm mặt và toạ độ khối con chứa nó. */
export const FACELETS: readonly Facelet[] = buildFacelets();

function rotateQuarter([x, y, z]: Vec3, axis: Axis): Vec3 {
  if (axis === "x") return [x, -z, y];
  if (axis === "y") return [z, y, -x];
  return [-y, x, z];
}

function rotate(vector: Vec3, axis: Axis, quarters: number): Vec3 {
  let result = vector;
  for (let turn = 0; turn < quarters; turn += 1) result = rotateQuarter(result, axis);
  return result;
}

function faceOfNormal(normal: Vec3): Face {
  const face = (Object.keys(FACE_NORMAL) as Face[]).find(candidate =>
    FACE_NORMAL[candidate].every((component, axis) => component === normal[axis])
  );
  if (!face) throw new Error(`No face for normal ${normal.join(",")}`);
  return face;
}

const LABELS = Array.from({ length: 54 }, (_, index) => String.fromCharCode(0x4e00 + index)).join("");

/** Ô `source` đi tới ô nào sau nước `move`, đọc trực tiếp từ hoán vị của `fastCube`. */
function destinationsOf(move: string): number[] {
  const after = applyFastMoves(LABELS, move);
  const destinations = Array<number>(54);
  for (let destination = 0; destination < 54; destination += 1)
    destinations[after.charCodeAt(destination) - 0x4e00] = destination;
  return destinations;
}

function predictedDestinations(axis: Axis, layers: readonly number[], quarters: number): number[] {
  const axisIndex = AXIS_INDEX[axis];
  return FACELETS.map(facelet => {
    if (!layers.includes(facelet.position[axisIndex])) return facelet.index;
    const position = rotate(facelet.position, axis, quarters);
    const normal = rotate(FACE_NORMAL[facelet.face], axis, quarters);
    return faceletIndex(faceOfNormal(normal), position);
  });
}

function deriveLayerTurn(move: string): LayerTurn | null {
  const spec = MOVE_LAYERS[move[0]];
  if (!spec) return null;
  const expected = destinationsOf(move);
  const quarters = [1, 3, 2].find(candidate =>
    predictedDestinations(spec.axis, spec.layers, candidate).every((destination, index) => destination === expected[index])
  );
  if (quarters === undefined) return null;
  return { axis: spec.axis, layers: spec.layers, angle: quarters === 3 ? -Math.PI / 2 : (Math.PI / 2) * quarters };
}

const LAYER_TURNS: ReadonlyMap<string, LayerTurn> = (() => {
  const table = new Map<string, LayerTurn>();
  for (const move of FAST_MOVE_NAMES) {
    const turn = deriveLayerTurn(move);
    if (turn) table.set(move, turn);
  }
  for (const [move, turn] of table) {
    if (!move.endsWith("2")) continue;
    const quarter = table.get(move.slice(0, -1));
    if (quarter) table.set(move, { ...turn, angle: 2 * quarter.angle });
  }
  return table;
})();

/**
 * Hình học của một nước, suy ra từ chính hoán vị `fastCube` nên chiều quay luôn khớp trạng thái.
 * Nước nửa vòng quay theo chiều của nước một phần tư tương ứng.
 */
export function layerTurnFor(move: string): LayerTurn | null {
  return LAYER_TURNS.get(move) ?? null;
}
