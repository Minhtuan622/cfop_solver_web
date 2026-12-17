import { describe, expect, it } from "vitest";
import { hexToOklch } from "../client/src/lib/colorScale";
import { extractPalette, suggestionFor } from "../client/src/lib/imagePalette";
import { DEFAULT_BACKGROUND_STRENGTH, parseBackgroundStrength } from "../client/src/lib/backgroundImage";

function pixels(parts: Array<[string, number]>): Uint8ClampedArray {
  const total = parts.reduce((sum, [, count]) => sum + count, 0);
  const data = new Uint8ClampedArray(total * 4);
  let offset = 0;
  for (const [hex, count] of parts) {
    const value = Number.parseInt(hex.slice(1), 16);
    for (let index = 0; index < count; index += 1) {
      data.set([(value >> 16) & 255, (value >> 8) & 255, value & 255, 255], offset);
      offset += 4;
    }
  }
  return data;
}

function hueDegrees(hex: string): number {
  return ((hexToOklch(hex).h * 180) / Math.PI + 360) % 360;
}

function hueGap(first: string, second: string): number {
  const diff = Math.abs(hueDegrees(first) - hueDegrees(second)) % 360;
  return diff > 180 ? 360 - diff : diff;
}

describe("nhận gam màu chính của ảnh nền", () => {
  it("lấy màu chiếm nhiều nhất làm màu chủ đạo, màu khác hẳn làm màu nhấn", () => {
    // Biển xanh chiếm phần lớn, bãi cát vàng ít hơn, một chút trắng xám.
    const palette = extractPalette(pixels([["#1d6fb8", 600], ["#e2b04a", 250], ["#f4f4f4", 150]]));
    expect(palette.swatches).toHaveLength(2);
    expect(hueGap(palette.swatches[0], "#1d6fb8")).toBeLessThan(10);
    expect(hueGap(palette.suggestion.primary, "#1d6fb8")).toBeLessThan(10);
    expect(hueGap(palette.suggestion.accent, "#e2b04a")).toBeLessThan(10);
  });

  it("bỏ qua vùng xám và đốm màu quá nhỏ", () => {
    const palette = extractPalette(pixels([["#808080", 900], ["#c0392b", 95], ["#27ae60", 5]]));
    expect(palette.swatches).toHaveLength(1);
    expect(hueGap(palette.swatches[0], "#c0392b")).toBeLessThan(10);
    // Chỉ có một gam: màu nhấn vẫn phải tách xa màu chủ đạo.
    expect(hueGap(palette.suggestion.primary, palette.suggestion.accent)).toBeGreaterThan(90);
  });

  it("ảnh đen trắng vẫn có gợi ý dùng được", () => {
    const palette = extractPalette(pixels([["#111111", 400], ["#eeeeee", 400], ["#777777", 200]]));
    expect(palette.swatches).toHaveLength(1);
    expect(palette.suggestion.primary).toMatch(/^#[0-9a-f]{6}$/);
    expect(palette.suggestion.accent).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("chọn ô màu khác thì màu chủ đạo đổi theo", () => {
    const palette = extractPalette(pixels([["#1d6fb8", 500], ["#e2b04a", 300], ["#8e44ad", 200]]));
    const second = suggestionFor(palette.swatches, 1);
    expect(hueGap(second.primary, palette.swatches[1])).toBeLessThan(10);
    expect(hueGap(second.accent, second.primary)).toBeGreaterThanOrEqual(40);
  });

  it("màu gợi ý không quá nhạt để làm nút", () => {
    const palette = extractPalette(pixels([["#fbe3ea", 1000]]));
    expect(hexToOklch(palette.suggestion.primary).l).toBeLessThanOrEqual(0.71);
  });

  it("ảnh trống không làm hỏng gợi ý", () => {
    expect(extractPalette(new Uint8ClampedArray(0)).swatches).toEqual([]);
  });
});

describe("độ rõ của ảnh nền", () => {
  it("giữ trong khoảng cho phép", () => {
    expect(parseBackgroundStrength(null)).toBe(DEFAULT_BACKGROUND_STRENGTH);
    expect(parseBackgroundStrength({ strength: 5 })).toBe(10);
    expect(parseBackgroundStrength({ strength: 99 })).toBe(60);
    expect(parseBackgroundStrength({ strength: 42.4 })).toBe(42);
    expect(parseBackgroundStrength({ strength: "50" })).toBe(DEFAULT_BACKGROUND_STRENGTH);
  });
});
