import { oklchToHex, rgbToOklch, type Oklch } from "./colorScale";

/** Bảng màu rút ra từ một ảnh: các gam màu nổi bật (đậm trước) và cặp màu gợi ý cho giao diện. */
export type ImagePalette = {
  swatches: string[];
  suggestion: { primary: string; accent: string };
};

const HUE_BINS = 24;
const MIN_CHROMA = 0.035;
const MIN_LIGHTNESS = 0.12;
const MAX_LIGHTNESS = 0.97;
const MIN_SHARE = 0.02;
const MIN_HUE_GAP = (35 * Math.PI) / 180;
const ACCENT_HUE_GAP = (40 * Math.PI) / 180;
const MAX_SWATCHES = 5;

type Bin = { count: number; weight: number; l: number; a: number; b: number; c: number };

function hueDistance(first: number, second: number): number {
  const diff = Math.abs(first - second) % (2 * Math.PI);
  return diff > Math.PI ? 2 * Math.PI - diff : diff;
}

function binColor(bin: Bin): Oklch {
  return {
    l: bin.l / bin.weight,
    c: bin.c / bin.weight,
    h: Math.atan2(bin.b / bin.weight, bin.a / bin.weight),
  };
}

// Màu trong ảnh có thể quá nhạt hoặc quá tối để làm màu nút; giữ sắc độ (hue) và kéo
// độ sáng, độ rực về khoảng dùng được. deriveTokens vẫn chỉnh tiếp cho đủ tương phản.
function asThemeSeed(color: Oklch): string {
  return oklchToHex({
    l: Math.min(0.7, Math.max(0.42, color.l)),
    c: Math.min(0.2, Math.max(0.08, color.c)),
    h: color.h,
  });
}

/**
 * Tìm các gam màu chính của ảnh từ dữ liệu điểm ảnh RGBA (ảnh đã thu nhỏ, vài nghìn điểm là đủ).
 * Điểm ảnh gần xám không tính vào gam màu; ảnh gần như đen trắng vẫn có gợi ý trung tính.
 */
export function extractPalette(pixels: ArrayLike<number>): ImagePalette {
  const bins: Bin[] = Array.from({ length: HUE_BINS }, () => ({ count: 0, weight: 0, l: 0, a: 0, b: 0, c: 0 }));
  let total = 0;
  let neutralL = 0;
  let neutralA = 0;
  let neutralB = 0;

  for (let index = 0; index + 3 < pixels.length; index += 4) {
    if (pixels[index + 3] < 128) continue;
    const color = rgbToOklch(pixels[index], pixels[index + 1], pixels[index + 2]);
    total += 1;
    const a = color.c * Math.cos(color.h);
    const b = color.c * Math.sin(color.h);
    neutralL += color.l;
    neutralA += a;
    neutralB += b;
    if (color.c < MIN_CHROMA || color.l <= MIN_LIGHTNESS || color.l >= MAX_LIGHTNESS) continue;
    const turn = (color.h + 2 * Math.PI) % (2 * Math.PI);
    const bin = bins[Math.min(HUE_BINS - 1, Math.floor((turn / (2 * Math.PI)) * HUE_BINS))];
    // Điểm càng rực càng nặng ký, để một mảng màu rõ thắng một vùng xỉn rộng.
    const weight = 0.35 + Math.min(color.c / 0.15, 1);
    bin.count += 1;
    bin.weight += weight;
    bin.l += color.l * weight;
    bin.a += a * weight;
    bin.b += b * weight;
    bin.c += color.c * weight;
  }

  if (total === 0) {
    return { swatches: [], suggestion: { primary: "#475569", accent: "#0369a1" } };
  }

  const picked: Oklch[] = [];
  const ranked = bins
    .filter(bin => bin.count / total >= MIN_SHARE)
    .sort((first, second) => second.weight - first.weight);
  for (const bin of ranked) {
    const color = binColor(bin);
    if (picked.every(other => hueDistance(other.h, color.h) >= MIN_HUE_GAP)) picked.push(color);
    if (picked.length >= MAX_SWATCHES) break;
  }

  if (picked.length === 0) {
    const hue = Math.atan2(neutralB, neutralA);
    const neutral: Oklch = { l: neutralL / total, c: Math.hypot(neutralA, neutralB) / total, h: hue };
    return {
      swatches: [oklchToHex(neutral)],
      suggestion: {
        primary: oklchToHex({ l: 0.45, c: Math.min(0.04, neutral.c), h: hue }),
        accent: oklchToHex({ l: 0.5, c: 0.11, h: hue + Math.PI * 0.83 }),
      },
    };
  }

  const swatches = picked.map(oklchToHex);
  return { swatches, suggestion: suggestionFor(swatches, 0) };
}

/** Cặp màu chủ đạo và màu nhấn khi lấy ô màu thứ `index` làm màu chủ đạo. */
export function suggestionFor(swatches: readonly string[], index: number): ImagePalette["suggestion"] {
  const colors = swatches.map(hex => {
    const value = Number.parseInt(hex.slice(1), 16);
    return rgbToOklch((value >> 16) & 255, (value >> 8) & 255, value & 255);
  });
  const primary = colors[index] ?? colors[0];
  if (!primary) return { primary: "#475569", accent: "#0369a1" };
  const accent =
    colors.find((color, at) => at !== index && hueDistance(color.h, primary.h) >= ACCENT_HUE_GAP) ??
    // Ảnh chỉ có một gam: lấy màu gần đối diện trên vòng màu để nút phụ vẫn tách khỏi nút chính.
    { l: primary.l, c: Math.max(primary.c, 0.1), h: primary.h + Math.PI * 0.83 };
  return { primary: asThemeSeed(primary), accent: asThemeSeed(accent) };
}
