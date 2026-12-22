import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CUBE_COLORS, CUBE_FALLBACK_COLOR } from "./cubeColors";
import { CELL_2, CELL_3, CELL_4, FACE_ORDER, bodySize, cellStep, indexFor, indexFor4 } from "./cubeGuideFacelets";

const _geoSticker3 = new RoundedBoxGeometry(CELL_3 * 0.88, CELL_3 * 0.88, 0.052, 4, 0.075);
const _geoBody3 = new RoundedBoxGeometry(CELL_3 * 0.94, CELL_3 * 0.94, CELL_3 * 0.94, 4, 0.09);
const _geoSticker2 = new RoundedBoxGeometry(CELL_2 * 0.88, CELL_2 * 0.88, 0.052, 4, 0.075);
const _geoBody2 = new RoundedBoxGeometry(CELL_2 * 0.94, CELL_2 * 0.94, CELL_2 * 0.94, 4, 0.09);
const _geoSticker4 = new RoundedBoxGeometry(CELL_4 * 0.88, CELL_4 * 0.88, 0.04, 4, 0.06);
const _geoBody4 = new RoundedBoxGeometry(CELL_4 * 0.94, CELL_4 * 0.94, CELL_4 * 0.94, 4, 0.07);

export type Cubie = {
  unit: { x: number; y: number; z: number };
  group: THREE.Group;
  stickerMaterials: THREE.MeshLambertMaterial[];
  /** Vị trí trong chuỗi facelet của từng miếng dán, cùng thứ tự với `stickerMaterials`. */
  facelets: number[];
};

export type TrackedScene = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: THREE.Group;
  alignGroup: THREE.Group;
  host: HTMLDivElement;
  /** Đặt lại cỡ khung vẽ rồi vẽ; chỉ cần khi khung đổi kích thước. */
  resize: () => void;
  /** Vẽ lại một khung hình với góc nhìn hiện tại. */
  draw: () => void;
};

export const BASE_FOV = 34;

export function disposeObject(object: THREE.Object3D) {
  object.traverse(node => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach(m => m.dispose());
      else material?.dispose();
    }
  });
}

const stickerColor = (state: string, index: number) => CUBE_COLORS[state[index] ?? "?"] ?? CUBE_FALLBACK_COLOR;

/** Đổi màu miếng dán tại chỗ: tạo vật liệu mới mỗi nước xoay làm trình duyệt biên dịch lại shader, khối bị giật. */
export function paintCubies(cubies: Cubie[], nextState: string) {
  for (const cubie of cubies) {
    cubie.stickerMaterials.forEach((material, i) => material.color.set(stickerColor(nextState, cubie.facelets[i])));
  }
}

export function buildCubies(
  root: THREE.Group,
  nextState: string,
  dimension: 2 | 3 | 4
): Cubie[] {
  const cubies: Cubie[] = [];
  const cell = cellStep(dimension);
  const coords = dimension === 4 ? [-3, -1, 1, 3] : dimension === 2 ? [-1, 1] : [-1, 0, 1];

  const stickerGeometry = dimension === 4 ? _geoSticker4 : dimension === 2 ? _geoSticker2 : _geoSticker3;
  const bodyGeometry = dimension === 4 ? _geoBody4 : dimension === 2 ? _geoBody2 : _geoBody3;
  const edge = dimension === 4 ? 3 : 1;

  for (const x of coords) {
    for (const y of coords) {
      for (const z of coords) {
        if (dimension === 3 && x === 0 && y === 0 && z === 0) continue;
        // 4×4: khối con bên trong không có mặt nào lộ ra nên không cần vẽ.
        if (dimension === 4 && ![x, y, z].some(c => Math.abs(c) === 3)) continue;
        const group = new THREE.Group();
        group.position.set(x * cell, y * cell, z * cell);
        const bodyMaterial = new THREE.MeshLambertMaterial({ color: "#141414" });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        group.add(body);
        const cubie: Cubie = { unit: { x, y, z }, group, stickerMaterials: [], facelets: [] };
        for (const face of FACE_ORDER) {
          const exposed =
            (face === "U" && y === edge) ||
            (face === "D" && y === -edge) ||
            (face === "F" && z === edge) ||
            (face === "B" && z === -edge) ||
            (face === "R" && x === edge) ||
            (face === "L" && x === -edge);
          if (!exposed) continue;
          const faceletIndex = dimension === 4 ? indexFor4(face, x, y, z) : indexFor(face, x, y, z);
          const material = new THREE.MeshLambertMaterial({ color: stickerColor(nextState, faceletIndex) });
          const sticker = new THREE.Mesh(stickerGeometry, material);
          const offset = bodySize(dimension) / 2 + 0.026;
          switch (face) {
            case "U":
              sticker.position.set(0, offset, 0);
              sticker.rotation.set(-Math.PI / 2, 0, 0);
              break;
            case "D":
              sticker.position.set(0, -offset, 0);
              sticker.rotation.set(Math.PI / 2, 0, 0);
              break;
            case "F":
              sticker.position.set(0, 0, offset);
              break;
            case "B":
              sticker.position.set(0, 0, -offset);
              sticker.rotation.set(0, Math.PI, 0);
              break;
            case "R":
              sticker.position.set(offset, 0, 0);
              sticker.rotation.set(0, Math.PI / 2, 0);
              break;
            default:
              sticker.position.set(-offset, 0, 0);
              sticker.rotation.set(0, -Math.PI / 2, 0);
              break;
          }
          group.add(sticker);
          cubie.stickerMaterials.push(material);
          cubie.facelets.push(faceletIndex);
        }
        root.add(group);
        cubies.push(cubie);
      }
    }
  }
  return cubies;
}
