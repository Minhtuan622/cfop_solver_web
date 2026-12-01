import { describe, expect, it } from "vitest";
import { nxnMovePerm, nxnStickerAt, NXN_FACES } from "@/lib/nxnCube";
import { indexFor4, parseMoveFor } from "./cubeGuideFacelets";

const COORDS = [-3, -1, 1, 3];
type Exposed = { face: (typeof NXN_FACES)[number]; x: number; y: number; z: number };

function exposedStickers(): Exposed[] {
  const out: Exposed[] = [];
  for (const x of COORDS)
    for (const y of COORDS)
      for (const z of COORDS) {
        if (y === 3) out.push({ face: "U", x, y, z });
        if (y === -3) out.push({ face: "D", x, y, z });
        if (z === 3) out.push({ face: "F", x, y, z });
        if (z === -3) out.push({ face: "B", x, y, z });
        if (x === 3) out.push({ face: "R", x, y, z });
        if (x === -3) out.push({ face: "L", x, y, z });
      }
  return out;
}

function rotate([x, y, z]: [number, number, number], axis: "x" | "y" | "z", angle: number): [number, number, number] {
  const c = Math.round(Math.cos(angle));
  const s = Math.round(Math.sin(angle));
  if (axis === "x") return [x, y * c - z * s, y * s + z * c];
  if (axis === "y") return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}

describe("bộ vẽ 3D 4×4 khớp engine", () => {
  it("chỉ số nhãn dán của bộ vẽ trỏ đúng vị trí và mặt theo engine", () => {
    const stickers = exposedStickers();
    expect(stickers).toHaveLength(96);
    const seen = new Set<number>();
    for (const { face, x, y, z } of stickers) {
      const index = indexFor4(face, x, y, z);
      seen.add(index);
      const at = nxnStickerAt(4, index);
      expect(at.face, `${face} ${x},${y},${z}`).toBe(face);
      expect(at.position, `${face} ${x},${y},${z}`).toEqual([x, y, z]);
    }
    expect(seen.size).toBe(96);
  });

  it("xoay các khối con theo nước đi ra cùng hoán vị với engine", () => {
    const moves = ["U", "R'", "F2", "Dw", "Lw'", "3Rw", "2R", "2L'", "3U", "2F2", "x", "y'", "z", "r", "b2"];
    for (const move of moves) {
      const parsed = parseMoveFor(4, move)!;
      const perm = nxnMovePerm(4, move)!;
      expect(parsed, move).not.toBeNull();
      for (const { face, x, y, z } of exposedStickers()) {
        const index = indexFor4(face, x, y, z);
        const axisValue = { x, y, z }[parsed.axis];
        let target = index;
        if (parsed.layers.includes(axisValue)) {
          // Cả vị trí và hướng mặt của nhãn dán quay cùng nhau.
          const position = rotate([x, y, z], parsed.axis, parsed.angle);
          const normal = rotate(
            face === "U" ? [0, 1, 0] : face === "D" ? [0, -1, 0] : face === "F" ? [0, 0, 1] : face === "B" ? [0, 0, -1] : face === "R" ? [1, 0, 0] : [-1, 0, 0],
            parsed.axis,
            parsed.angle
          );
          const newFace = normal[1] === 1 ? "U" : normal[1] === -1 ? "D" : normal[2] === 1 ? "F" : normal[2] === -1 ? "B" : normal[0] === 1 ? "R" : "L";
          target = indexFor4(newFace, position[0], position[1], position[2]);
        }
        expect(target, `${move} nhãn ${face} ${x},${y},${z}`).toBe(perm[index]);
      }
    }
  });

  it("3×3 và 2×2 vẫn dùng bộ đọc nước đi cũ", () => {
    expect(parseMoveFor(3, "R")).toMatchObject({ axis: "x", layers: [1] });
    expect(parseMoveFor(2, "U'")).toMatchObject({ axis: "y", layers: [1] });
    expect(parseMoveFor(4, "R")).toMatchObject({ axis: "x", layers: [3] });
    expect(parseMoveFor(4, "Q")).toBeNull();
  });
});
