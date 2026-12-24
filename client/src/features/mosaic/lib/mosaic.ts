/** Đổi ảnh thành tranh ghép rubik: mỗi khối 3x3 góp một mặt 9 ô, mỗi ô một trong 6 màu sticker chuẩn. */
import type { Face } from "./faceSolver";

export const STICKERS = ["white", "yellow", "red", "orange", "blue", "green"] as const;
export type Sticker = (typeof STICKERS)[number];

export const STICKER_HEX: Record<Sticker, string> = {
  white: "#f2f2f2",
  yellow: "#ffd500",
  red: "#b71234",
  orange: "#ff5800",
  blue: "#0046ad",
  green: "#009b48",
};

/**
 * Cách cầm khối theo màu tâm: màu của sáu mặt [U, R, F, D, L, B] trên khối chuẩn (trắng đối vàng,
 * đỏ đối cam, xanh lá đối xanh dương).
 */
export const HOLDINGS: Record<Sticker, readonly Sticker[]> = {
  white: ["white", "red", "green", "yellow", "orange", "blue"],
  yellow: ["yellow", "orange", "green", "white", "red", "blue"],
  green: ["green", "orange", "white", "blue", "red", "yellow"],
  blue: ["blue", "red", "white", "green", "orange", "yellow"],
  red: ["red", "green", "white", "orange", "blue", "yellow"],
  orange: ["orange", "blue", "white", "red", "green", "yellow"],
};

const FACE_ORDER: readonly Face[] = ["U", "R", "F", "D", "L", "B"];

/** 9 ô của một mặt đổi sang tên mặt khi cầm khối với màu tâm ở trên. */
export function faceTarget(cells: readonly Sticker[]): Face[] {
  const holding = HOLDINGS[cells[4]!];
  return cells.map(color => FACE_ORDER[holding.indexOf(color)]!);
}

export const MOSAIC_COLUMNS = [6, 9, 12] as const;
export const MAX_MOSAIC_ROWS = 16;

/** Số hàng khối giữ gần đúng tỉ lệ ảnh. */
export function mosaicRows(columns: number, width: number, height: number): number {
  if (!width || !height) return columns;
  return Math.min(MAX_MOSAIC_ROWS, Math.max(1, Math.round((columns * height) / width)));
}

type Rgb = [number, number, number];
const rgbOf = (hex: string): Rgb => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
const PALETTE = STICKERS.map(name => rgbOf(STICKER_HEX[name]));

/** Khoảng cách màu "redmean": gần với mắt người hơn khoảng cách RGB thẳng. */
function nearest([r, g, b]: Rgb): number {
  let best = 0;
  let bestDistance = Infinity;
  PALETTE.forEach(([pr, pg, pb], index) => {
    const mean = (r + pr) / 2;
    const distance = (2 + mean / 256) * (r - pr) ** 2 + 4 * (g - pg) ** 2 + (2 + (255 - mean) / 256) * (b - pb) ** 2;
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

/**
 * `pixels` là dữ liệu RGBA cỡ width × height (một điểm cho một ô). `smooth` chia sai số sang ô bên cạnh
 * (Floyd–Steinberg) để ảnh chụp còn chuyển sắc.
 */
export function quantize(pixels: ArrayLike<number>, width: number, height: number, smooth: boolean): Sticker[] {
  const work = Array.from({ length: width * height }, (_, i): Rgb => {
    // Chỗ trong suốt coi như nền trắng.
    const alpha = pixels[i * 4 + 3]! / 255;
    return [0, 1, 2].map(c => pixels[i * 4 + c]! * alpha + 255 * (1 - alpha)) as Rgb;
  });
  const result: Sticker[] = [];
  const spread = (x: number, y: number, error: Rgb, share: number) => {
    if (x < 0 || x >= width || y >= height) return;
    const cell = work[y * width + x]!;
    for (let c = 0; c < 3; c += 1) cell[c] = Math.min(255, Math.max(0, cell[c]! + error[c]! * share));
  };
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const color = work[y * width + x]!;
      const index = nearest(color);
      result.push(STICKERS[index]!);
      if (!smooth) continue;
      const error = color.map((value, c) => value - PALETTE[index]![c]!) as Rgb;
      spread(x + 1, y, error, 7 / 16);
      spread(x - 1, y + 1, error, 3 / 16);
      spread(x, y + 1, error, 5 / 16);
      spread(x + 1, y + 1, error, 1 / 16);
    }
  return result;
}

/** Chia lưới ô thành từng khối, trái sang phải rồi trên xuống dưới. */
export function cubesOf(cells: readonly Sticker[], columns: number): Sticker[][] {
  const rows = cells.length / (columns * 9);
  return Array.from({ length: columns * rows }, (_, cube) => {
    const left = (cube % columns) * 3;
    const top = Math.floor(cube / columns) * 3;
    return Array.from({ length: 9 }, (_, i) => cells[(top + Math.floor(i / 3)) * columns * 3 + left + (i % 3)]!);
  });
}
