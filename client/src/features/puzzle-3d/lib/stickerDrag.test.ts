import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { applyFastMoves } from "@/lib/fastCube";
import { applyNxnMoves } from "@/lib/nxnCube";
import { cellStep, indexFor, indexFor4 } from "./cubeGuideFacelets";
import { cubeHalfSize, pickSticker, turnForDrag, type Vec3 } from "./stickerDrag";

type Dimension = 2 | 3 | 4;
const COORDS: Record<Dimension, number[]> = { 2: [-1, 1], 3: [-1, 0, 1], 4: [-3, -1, 1, 3] };
const NORMALS: Array<[string, Vec3]> = [
  ["R", [1, 0, 0]],
  ["L", [-1, 0, 0]],
  ["U", [0, 1, 0]],
  ["D", [0, -1, 0]],
  ["F", [0, 0, 1]],
  ["B", [0, 0, -1]],
];

const faceOf = (normal: Vec3) => NORMALS.find(([, n]) => n.every((value, i) => value === normal[i]))![0];

function faceletAt(dimension: Dimension, point: Vec3, normal: Vec3) {
  const step = cellStep(dimension);
  const max = COORDS[dimension].at(-1)!;
  const [x, y, z] = point.map((value, i) => {
    if (normal[i]) return normal[i] * max;
    return COORDS[dimension].reduce((best, c) => (Math.abs(c * step - value) < Math.abs(best * step - value) ? c : best));
  });
  return dimension === 4 ? indexFor4(faceOf(normal), x, y, z) : indexFor(faceOf(normal), x, y, z);
}

/** Camera nhìn thẳng vào một mặt, hơi lệch để chiếu như ngoài đời. */
function view(normal: Vec3) {
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  const tilt = Math.abs(normal[1]) ? new THREE.Vector3(0.4, 0, 1.2) : new THREE.Vector3(0.4, 0.5, 0.4);
  camera.position.copy(new THREE.Vector3(...normal).multiplyScalar(6).add(tilt));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return (point: Vec3) => {
    const p = new THREE.Vector3(...point).project(camera);
    return { x: (p.x + 1) * 200, y: (1 - p.y) * 200 };
  };
}

describe("kéo miếng dán để xoay tầng", () => {
  for (const dimension of [2, 3, 4] as const) {
    it(`miếng dán đi đúng theo hướng kéo trên khối ${dimension}×${dimension}`, () => {
      const step = cellStep(dimension);
      const half = cubeHalfSize(dimension);
      const total = dimension === 4 ? 96 : 54;
      // Mỗi vị trí một ký tự riêng để theo dõi miếng dán sau nước đi.
      const labels = Array.from({ length: total }, (_, i) => String.fromCharCode(200 + i)).join("");
      let checked = 0;
      for (const [, normal] of NORMALS) {
        const project = view(normal);
        const normalAxis = normal.findIndex(Boolean);
        const tangents = [0, 1, 2].filter(axis => axis !== normalAxis);
        for (const a of COORDS[dimension]) {
          for (const b of COORDS[dimension]) {
            const point: Vec3 = [0, 0, 0];
            point[normalAxis] = normal[normalAxis] * half;
            point[tangents[0]] = a * step;
            point[tangents[1]] = b * step;
            for (const tangent of tangents) {
              for (const sign of [1, -1]) {
                const direction: Vec3 = [0, 0, 0];
                direction[tangent] = sign;
                const from = project(point);
                const ahead = [...point] as Vec3;
                ahead[tangent] += sign * 0.3;
                const to = project(ahead);
                const token = turnForDrag({ point, normal }, { x: to.x - from.x, y: to.y - from.y }, project, dimension)!;
                expect(token).toBeTruthy();

                const after = dimension === 4 ? applyNxnMoves(4, labels, token) : applyFastMoves(labels, token);
                const landed = after.indexOf(labels[faceletAt(dimension, point, normal)]);
                // Nước ¼ vòng theo hướng kéo: quay điểm và pháp tuyến quanh ω = n × d.
                const omega = new THREE.Vector3(...normal).cross(new THREE.Vector3(...direction));
                const rotate = (v: Vec3) => new THREE.Vector3(...v).applyAxisAngle(omega, Math.PI / 2).toArray() as Vec3;
                const expected = faceletAt(dimension, rotate(point), rotate(normal).map(Math.round) as Vec3);
                expect(landed, `${token} ${faceOf(normal)} ${a},${b} → ${direction}`).toBe(expected);
                checked += 1;
              }
            }
          }
        }
      }
      expect(checked).toBe(6 * COORDS[dimension].length ** 2 * 4);
    });
  }

  it("tia đi ngoài khối thì không chọn miếng nào", () => {
    const hit = pickSticker([0, 0, 6], [0, 0, -1], 3)!;
    expect(hit.normal).toEqual([0, 0, 1]);
    expect(hit.point[2]).toBeCloseTo(cubeHalfSize(3));
    expect(pickSticker([2, 0, 6], [0, 0, -1], 3)).toBeNull();
  });
});
