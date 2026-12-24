/** Đổi ảnh thành tranh ghép rubik: mỗi khối 3x3 góp một mặt 9 ô, mỗi ô một trong 6 màu sticker chuẩn. */
import type { Face } from "./faceSolver";

export const STICKERS = [
  "white",
  "yellow",
  "red",
  "orange",
  "blue",
  "green",
] as const;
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

export const MOSAIC_COLUMNS = [10, 20, 30, 40] as const;
export const DEFAULT_MOSAIC_COLUMNS = 20;
export const MAX_MOSAIC_ROWS = 60;
export const MAX_MOSAIC_ZOOM = 5;

/** Số hàng khối giữ gần đúng tỉ lệ ảnh. */
export function mosaicRows(
  columns: number,
  width: number,
  height: number
): number {
  if (!width || !height) return columns;
  return Math.min(
    MAX_MOSAIC_ROWS,
    Math.max(1, Math.round((columns * height) / width))
  );
}

/** Khung cắt: `zoom` từ 1 trở lên, `x` `y` từ 0 đến 1 là vị trí khung trong phần ảnh còn thừa. */
export type MosaicView = { zoom: number; x: number; y: number };
export const CENTERED: MosaicView = { zoom: 1, x: 0.5, y: 0.5 };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Vùng ảnh gốc sẽ được ghép, đúng tỉ lệ width × height của lưới ô. */
export function cropRect(
  imageWidth: number,
  imageHeight: number,
  width: number,
  height: number,
  view: MosaicView
) {
  const scale =
    Math.min(imageWidth / width, imageHeight / height) /
    clamp(view.zoom, 1, MAX_MOSAIC_ZOOM);
  const sw = width * scale;
  const sh = height * scale;
  return {
    sx: (imageWidth - sw) * clamp(view.x, 0, 1),
    sy: (imageHeight - sh) * clamp(view.y, 0, 1),
    sw,
    sh,
  };
}

/** `tone` ghép theo độ sáng tối (hình phức tạp vẫn nhận ra), `color` ghép theo màu gần nhất. */
export const MOSAIC_STYLES = ["tone", "color"] as const;
export type MosaicStyle = (typeof MOSAIC_STYLES)[number];

/** Từ tối đến sáng. Không dùng xanh lá vì độ sáng của nó trùng với đỏ và cam. */
const TONES: readonly Sticker[] = ["blue", "red", "orange", "yellow", "white"];
const TONE_LEVELS = TONES.map((_, i) => (255 * i) / (TONES.length - 1));

type Rgb = [number, number, number];
const rgbOf = (hex: string): Rgb =>
  [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
const PALETTE = STICKERS.map(name => rgbOf(STICKER_HEX[name]));

/** Khoảng cách màu "redmean": gần với mắt người hơn khoảng cách RGB thẳng. */
function nearest([r, g, b]: readonly number[]): number {
  let best = 0;
  let bestDistance = Infinity;
  PALETTE.forEach(([pr, pg, pb], index) => {
    const mean = (r! + pr) / 2;
    const distance =
      (2 + mean / 256) * (r! - pr) ** 2 +
      4 * (g! - pg) ** 2 +
      (2 + (255 - mean) / 256) * (b! - pb) ** 2;
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

function nearestTone([value]: readonly number[]): number {
  return Math.round(clamp(value!, 0, 255) / (255 / (TONES.length - 1)));
}

/** Làm nét: đẩy mỗi ô ra xa trung bình 3×3 quanh nó để viền và chi tiết không bị nhoè khi thu nhỏ. */
function sharpen(
  cells: readonly (readonly number[])[],
  width: number,
  height: number,
  amount: number
): number[][] {
  return cells.map((cell, i) => {
    const x = i % width;
    const y = Math.floor(i / width);
    const sum = cell.map(() => 0);
    let count = 0;
    for (
      let ny = Math.max(0, y - 1);
      ny <= Math.min(height - 1, y + 1);
      ny += 1
    )
      for (
        let nx = Math.max(0, x - 1);
        nx <= Math.min(width - 1, x + 1);
        nx += 1
      ) {
        cells[ny * width + nx]!.forEach((value, c) => (sum[c]! += value));
        count += 1;
      }
    return cell.map((value, c) =>
      clamp(value + amount * (value - sum[c]! / count), 0, 255)
    );
  });
}

/** Độ sáng từng ô, kéo cho đủ từ tối đến sáng rồi chia đều một phần giữa các màu. */
function tones(colors: readonly Rgb[]): number[][] {
  let values = colors.map(([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b);
  const sorted = [...values].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.02)]!;
  const high = sorted[Math.floor(sorted.length * 0.98)]!;
  // Ảnh gần như một màu thì giữ nguyên, kéo giãn chỉ làm nổi nhiễu.
  if (high - low >= 40)
    values = values.map(value =>
      clamp(((value - low) * 255) / (high - low), 0, 255)
    );
  const ranked = [...values].sort((a, b) => a - b);
  const position = (value: number, after: boolean) => {
    let from = 0;
    let to = ranked.length;
    while (from < to) {
      const middle = (from + to) >> 1;
      if (ranked[middle]! < value || (after && ranked[middle] === value))
        from = middle + 1;
      else to = middle;
    }
    return from;
  };
  return values.map(value => {
    const rank =
      (255 * (position(value, false) + position(value, true))) /
      2 /
      values.length;
    return [value * 0.6 + rank * 0.4];
  });
}

/**
 * `pixels` là dữ liệu RGBA cỡ width × height (một điểm cho một ô). `smooth` chia sai số sang ô bên cạnh
 * (Floyd–Steinberg) để ảnh chụp còn chuyển sắc.
 */
export function quantize(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
  { style, smooth }: { style: MosaicStyle; smooth: boolean }
): Sticker[] {
  const colors = Array.from({ length: width * height }, (_, i): Rgb => {
    // Chỗ trong suốt coi như nền trắng.
    const alpha = pixels[i * 4 + 3]! / 255;
    return [0, 1, 2].map(
      c => pixels[i * 4 + c]! * alpha + 255 * (1 - alpha)
    ) as Rgb;
  });
  const tone = style === "tone";
  const work = sharpen(
    tone ? tones(colors) : colors,
    width,
    height,
    tone ? 0.8 : 0.4
  );
  // Chia bớt một phần sai số thì hạt nhiễu ít hơn, hình nhìn rõ hơn.
  const strength = tone ? 0.5 : 0.35;
  const result: Sticker[] = [];
  const spread = (x: number, y: number, error: number[], share: number) => {
    if (x < 0 || x >= width || y >= height) return;
    const cell = work[y * width + x]!;
    error.forEach(
      (value, c) => (cell[c] = clamp(cell[c]! + value * share, 0, 255))
    );
  };
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const value = work[y * width + x]!;
      const index = tone ? nearestTone(value) : nearest(value);
      result.push(tone ? TONES[index]! : STICKERS[index]!);
      if (!smooth) continue;
      const target: readonly number[] = tone
        ? [TONE_LEVELS[index]!]
        : PALETTE[index]!;
      const error = value.map((part, c) => (part - target[c]!) * strength);
      spread(x + 1, y, error, 7 / 16);
      spread(x - 1, y + 1, error, 3 / 16);
      spread(x, y + 1, error, 5 / 16);
      spread(x + 1, y + 1, error, 1 / 16);
    }
  return result;
}

/** Chia lưới ô thành từng khối, trái sang phải rồi trên xuống dưới. */
export function cubesOf(
  cells: readonly Sticker[],
  columns: number
): Sticker[][] {
  const rows = cells.length / (columns * 9);
  return Array.from({ length: columns * rows }, (_, cube) => {
    const left = (cube % columns) * 3;
    const top = Math.floor(cube / columns) * 3;
    return Array.from(
      { length: 9 },
      (_, i) => cells[(top + Math.floor(i / 3)) * columns * 3 + left + (i % 3)]!
    );
  });
}
