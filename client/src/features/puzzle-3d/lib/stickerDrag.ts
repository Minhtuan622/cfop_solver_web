/** Kéo trên miếng dán để xoay tầng: từ tia chuột và hướng kéo suy ra nước đi. */
import { bodySize, cellStep, parseMoveFor } from "./cubeGuideFacelets";

export type Vec3 = [number, number, number];
export type StickerHit = { point: Vec3; normal: Vec3 };

/** Kéo ngắn hơn mức này (px) coi như chạm, chưa xoay. */
export const TURN_DRAG_PX = 12;

const AXES = ["x", "y", "z"] as const;

const TURN_TOKENS: Record<2 | 3 | 4, readonly string[]> = {
  2: ["R", "L", "U", "D", "F", "B"],
  3: ["R", "L", "M", "U", "D", "E", "F", "B", "S"],
  4: ["R", "L", "U", "D", "F", "B", "2R", "2L", "2U", "2D", "2F", "2B"],
};

/** Nửa cạnh của cả khối trong toạ độ cảnh. */
export function cubeHalfSize(dimension: 2 | 3 | 4) {
  return (dimension === 4 ? 3 : 1) * cellStep(dimension) + bodySize(dimension) / 2;
}

/** Điểm tia chạm vào khối (hộp bao), trong toạ độ của khối; null khi tia đi ra ngoài. */
export function pickSticker(origin: Vec3, direction: Vec3, dimension: 2 | 3 | 4): StickerHit | null {
  const half = cubeHalfSize(dimension);
  let near = -Infinity;
  let far = Infinity;
  let nearAxis = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    if (Math.abs(direction[axis]) < 1e-9) {
      if (Math.abs(origin[axis]) > half) return null;
      continue;
    }
    const a = (-half - origin[axis]) / direction[axis];
    const b = (half - origin[axis]) / direction[axis];
    if (Math.min(a, b) > near) {
      near = Math.min(a, b);
      nearAxis = axis;
    }
    far = Math.min(far, Math.max(a, b));
  }
  if (near > far || near < 0) return null;
  const point = origin.map((value, i) => value + direction[i] * near) as Vec3;
  const normal: Vec3 = [0, 0, 0];
  normal[nearAxis] = direction[nearAxis] > 0 ? -1 : 1;
  return { point, normal };
}

/** Toạ độ lớp (cùng hệ với `parseMoveFor`) chứa một toạ độ cảnh. */
function layerAt(value: number, dimension: 2 | 3 | 4) {
  if (dimension === 2) return value > 0 ? 1 : -1;
  const step = cellStep(dimension);
  if (dimension === 3) return Math.max(-1, Math.min(1, Math.round(value / step)));
  return Math.max(-3, Math.min(3, 2 * Math.floor(value / (2 * step)) + 1));
}

/**
 * Nước đi ứng với cú kéo bắt đầu tại `hit`.
 * `project` chiếu một điểm của khối ra màn hình (px), `drag` là hướng kéo (px).
 */
export function turnForDrag(
  hit: StickerHit,
  drag: { x: number; y: number },
  project: (point: Vec3) => { x: number; y: number },
  dimension: 2 | 3 | 4,
): string | null {
  const normalAxis = hit.normal.findIndex(value => value !== 0);
  const [first, second] = [0, 1, 2].filter(axis => axis !== normalAxis);
  const start = project(hit.point);
  const onScreen = (axis: number) => {
    const moved = [...hit.point] as Vec3;
    moved[axis] += 0.1;
    const end = project(moved);
    return { x: end.x - start.x, y: end.y - start.y };
  };
  const u = onScreen(first);
  const v = onScreen(second);
  const det = u.x * v.y - u.y * v.x;
  if (Math.abs(det) < 1e-6) return null;
  const alongFirst = (drag.x * v.y - drag.y * v.x) / det;
  const alongSecond = (u.x * drag.y - u.y * drag.x) / det;
  const tangentAxis = Math.abs(alongFirst) >= Math.abs(alongSecond) ? first : second;
  const direction: Vec3 = [0, 0, 0];
  direction[tangentAxis] = Math.sign(tangentAxis === first ? alongFirst : alongSecond);

  // Trục quay ω = pháp tuyến × hướng kéo: điểm trên mặt đó đi đúng theo hướng ngón tay.
  const [nx, ny, nz] = hit.normal;
  const [dx, dy, dz] = direction;
  const omega: Vec3 = [ny * dz - nz * dy, nz * dx - nx * dz, nx * dy - ny * dx];
  const turnAxis = omega.findIndex(value => value !== 0);
  if (turnAxis < 0) return null;
  const sign = Math.sign(omega[turnAxis]);
  const layer = layerAt(hit.point[turnAxis], dimension);

  for (const base of TURN_TOKENS[dimension]) {
    for (const token of [base, `${base}'`]) {
      const move = parseMoveFor(dimension, token);
      if (move && move.axis === AXES[turnAxis] && move.layers.length === 1 && move.layers[0] === layer && Math.sign(move.angle) === sign) return token;
    }
  }
  return null;
}
