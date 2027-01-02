import { describe, expect, it } from "vitest";
import { recolorCubeStickerColors, type ColoredObject } from "./recolorCubeStickerColors";

// Màu gốc cubing.js: trắng, vàng, cam, đỏ, xanh lá, xanh dương, xanh lá của 3×3, nhựa đen.
const CUBING = [255, 255, 255, 255, 255, 0, 255, 128, 0, 255, 0, 0, 68, 238, 0, 34, 102, 255, 0, 255, 0, 20, 20, 20];

function makeScene() {
  const live = new Uint8Array(CUBING);
  const buffer = new Uint8Array(live.length * 2);
  buffer.set(live, 0);
  buffer.set(live, live.length);
  const attribute = {
    count: CUBING.length / 3,
    needsUpdate: false,
    array: buffer.subarray(0, live.length),
    getX: (index: number) => buffer[index * 3]! / 255,
    getY: (index: number) => buffer[index * 3 + 1]! / 255,
    getZ: (index: number) => buffer[index * 3 + 2]! / 255,
    setXYZ(index: number, x: number, y: number, z: number) {
      buffer.set([x, y, z].map(value => Math.round(value * 255)), index * 3);
    },
  };
  const root: ColoredObject = {
    geometry: { getAttribute: () => attribute },
    traverse(callback) { callback(this); },
  };
  // Đổi số tuyến tính trong buffer về mã sRGB như trên màn hình.
  const shown = (start: number) =>
    Array.from({ length: CUBING.length / 3 }, (_, face) =>
      `#${[0, 1, 2]
        .map(channel => {
          const value = buffer[start + face * 3 + channel]! / 255;
          const srgb = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
          return Math.round(srgb * 255);
        })
        .map(value => value.toString(16).padStart(2, "0"))
        .join("")}`);
  return { root, shown, size: live.length };
}

const near = (actual: string, expected: string) => {
  for (const at of [1, 3, 5])
    expect(Math.abs(parseInt(actual.slice(at, at + 2), 16) - parseInt(expected.slice(at, at + 2), 16))).toBeLessThanOrEqual(4);
};

describe("recolorCubeStickerColors", () => {
  it.each([
    [true, ["#f2f2f2", "#ffd500", "#ff5800", "#b71234", "#009b48", "#0046ad", "#009b48"]],
    [false, ["#ffd500", "#f2f2f2", "#b71234", "#ff5800", "#009b48", "#0046ad", "#009b48"]],
  ])("dùng bộ màu chung của web (trắng ở trên: %s), cả bản backup, chỉ một lần", (whiteTop, expected) => {
    const { root, shown, size } = makeScene();
    expect(recolorCubeStickerColors(root, whiteTop)).toBe(7);
    expect(recolorCubeStickerColors(root, whiteTop)).toBe(0);
    for (const start of [0, size]) expected.forEach((color, index) => near(shown(start)[index]!, color));
  });
});

// Giả lập vật liệu dùng chung ở cấp module của cubing.js (3×3).
type FakeMaterial = {
  color: { r: number; g: number; b: number; setRGB(r: number, g: number, b: number): void };
  clone(): FakeMaterial;
};

function material(r: number, g: number, b: number): FakeMaterial {
  const color = {
    r,
    g,
    b,
    setRGB(nextR: number, nextG: number, nextB: number) {
      Object.assign(color, { r: nextR, g: nextG, b: nextB });
    },
  };
  return { color, clone: () => material(color.r, color.g, color.b) };
}

const meshes = (shared: FakeMaterial[]) => {
  const children = shared.map(entry => ({ material: entry, traverse() {} }));
  const root: ColoredObject = {
    traverse(callback) { children.forEach(child => callback(child)); },
  };
  return { root, top: () => children[0]!.material, bottom: () => children[1]!.material };
};

describe("recolorCubeStickerColors với vật liệu dùng chung", () => {
  it.each([true, false])("hình hiện trước (trắng ở trên: %s) không quyết định màu hình sau", firstWhiteTop => {
    const shared = [material(1, 1, 1), material(1, 1, 0)];
    const first = meshes(shared);
    const second = meshes(shared);
    recolorCubeStickerColors(first.root, firstWhiteTop);
    recolorCubeStickerColors(second.root, !firstWhiteTop);

    const white = firstWhiteTop ? first : second;
    const yellow = firstWhiteTop ? second : first;
    // Vàng trên web có kênh xanh dương bằng 0, trắng ngà thì không.
    expect(white.top().color.b).toBeGreaterThan(0.5);
    expect(white.bottom().color.b).toBe(0);
    expect(yellow.top().color.b).toBe(0);
    expect(yellow.bottom().color.b).toBeGreaterThan(0.5);
    // Vật liệu gốc của cubing.js giữ nguyên.
    expect([shared[0]!.color.r, shared[0]!.color.g, shared[0]!.color.b]).toEqual([1, 1, 1]);
    expect([shared[1]!.color.r, shared[1]!.color.g, shared[1]!.color.b]).toEqual([1, 1, 0]);
  });

  it("dùng lại bản sao và đổi được sang bộ màu khác", () => {
    const shared = [material(1, 1, 1), material(1, 1, 0)];
    const view = meshes(shared);
    expect(recolorCubeStickerColors(view.root, false)).toBe(2);
    const yellowTop = view.top();
    expect(recolorCubeStickerColors(view.root, false)).toBe(0);
    expect(recolorCubeStickerColors(view.root, true)).toBe(2);
    expect(recolorCubeStickerColors(view.root, false)).toBe(2);
    expect(view.top()).toBe(yellowTop);
  });
});
