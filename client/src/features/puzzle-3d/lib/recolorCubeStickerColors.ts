import { CUBE_COLORS } from "./cubeColors";

type ColorAttribute = {
  normalized?: boolean;
  count: number;
  __recolored?: boolean;
  getX(index: number): number;
  getY(index: number): number;
  getZ(index: number): number;
  setXYZ(index: number, x: number, y: number, z: number): void;
  needsUpdate: boolean;
  array?: Uint8Array;
};

type ColoredGeometry = {
  getAttribute(name: string): ColorAttribute | undefined;
};

type StickerMaterial = {
  color?: {
    r: number;
    g: number;
    b: number;
    setRGB(r: number, g: number, b: number): unknown;
  };
  vertexColors?: boolean;
  __recolored?: boolean;
};

export type ColoredObject = {
  geometry?: ColoredGeometry;
  material?: StickerMaterial | StickerMaterial[];
  traverse(callback: (child: ColoredObject) => void): void;
};

type Rgb = { r: number; g: number; b: number };

// Sáu màu gốc của cubing.js, theo mặt khi cầm U trắng, F xanh.
const SOURCE: Record<string, Rgb> = {
  U: { r: 1, g: 1, b: 1 },
  D: { r: 1, g: 1, b: 0 },
  L: { r: 1, g: 128 / 255, b: 0 },
  R: { r: 1, g: 0, b: 0 },
  F: { r: 68 / 255, g: 238 / 255, b: 0 },
};

// 3×3 dùng xanh lá khác các cỡ còn lại.
const EXTRA_SOURCE: Record<string, Rgb> = {
  F: { r: 0, g: 1, b: 0 },
  B: { r: 34 / 255, g: 102 / 255, b: 1 },
};

// cubing.js hiểu màu đỉnh là tuyến tính, nên đổi mã sRGB của web sang tuyến tính.
function linear(hex: string): Rgb {
  const channel = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return { r: channel(1), g: channel(3), b: channel(5) };
}

// CUBE_COLORS đặt tên theo khối cầm vàng ở trên (U vàng, D trắng, R cam, L đỏ).
const WHITE_TOP: Record<string, string> = { U: "D", D: "U", L: "R", R: "L", F: "F", B: "B" };
const YELLOW_TOP: Record<string, string> = { U: "U", D: "D", L: "L", R: "R", F: "F", B: "B" };

function paletteFor(faces: Record<string, string>) {
  return [...Object.entries(SOURCE), ...Object.entries(EXTRA_SOURCE)].map(([face, from]) => [from, linear(CUBE_COLORS[faces[face]!]!)] as const);
}

const PALETTES = { whiteTop: paletteFor(WHITE_TOP), yellowTop: paletteFor(YELLOW_TOP) };

const TOLERANCE = 0.1;

function distance(color: Rgb, anchor: Rgb) {
  return Math.max(
    Math.abs(color.r - anchor.r),
    Math.abs(color.g - anchor.g),
    Math.abs(color.b - anchor.b),
  );
}

function patchBackupBytes(attribute: ColorAttribute, whiteTop: boolean): void {
  const raw = attribute.array;
  if (!raw || raw.BYTES_PER_ELEMENT !== 1) return;
  const full = new Uint8Array(raw.buffer);
  const liveBytes = raw.byteLength;
  const start = raw.byteOffset + liveBytes;
  const end = start + liveBytes;
  if (full.length < end) return;
  for (let index = start; index < end; index += 3) {
    const target = matchSwap({
      r: full[index]! / 255,
      g: full[index + 1]! / 255,
      b: full[index + 2]! / 255,
    }, whiteTop);
    if (target) {
      full[index] = Math.round(target.r * 255);
      full[index + 1] = Math.round(target.g * 255);
      full[index + 2] = Math.round(target.b * 255);
    }
  }
}

function matchSwap(color: Rgb, whiteTop: boolean): Rgb | null {
  for (const [from, to] of PALETTES[whiteTop ? "whiteTop" : "yellowTop"]) {
    if (distance(color, from) <= TOLERANCE) return to;
  }
  return null;
}

/** Đổi màu gốc của cubing.js sang bộ màu chung của web; mỗi hình chỉ đổi một lần. */
export function recolorCubeStickerColors(root: ColoredObject, whiteTop = false): number {
  let swapped = 0;
  root.traverse(child => {
    const geometry = child.geometry;
    const attribute = geometry?.getAttribute("color");
    if (attribute && !attribute.__recolored) {
      for (let index = 0; index < attribute.count; index += 1) {
        const color = {
          r: attribute.getX(index),
          g: attribute.getY(index),
          b: attribute.getZ(index),
        };
        const target = matchSwap(color, whiteTop);
        if (target) {
          attribute.setXYZ(index, target.r, target.g, target.b);
          swapped += 1;
        }
      }
      patchBackupBytes(attribute, whiteTop);
      attribute.__recolored = true;
      attribute.needsUpdate = true;
    }
    const material = child.material;
    if (!material) return;
    const materials = Array.isArray(material) ? material : [material];
    for (const entry of materials) {
      if (!entry?.color || entry.vertexColors || entry.__recolored) continue;
      const target = matchSwap(entry.color, whiteTop);
      if (target) {
        entry.color.setRGB(target.r, target.g, target.b);
        entry.__recolored = true;
        swapped += 1;
      }
    }
  });
  return swapped;
}
