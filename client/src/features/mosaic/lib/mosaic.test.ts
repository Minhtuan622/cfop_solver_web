import { describe, expect, it } from "vitest";
import { HOLDINGS, STICKERS, cubesOf, faceTarget, mosaicRows, quantize, type Sticker } from "./mosaic";

const OPPOSITE: Record<Sticker, Sticker> = { white: "yellow", yellow: "white", red: "orange", orange: "red", blue: "green", green: "blue" };

describe("tranh ghép rubik", () => {
  it("cách cầm nào cũng đủ 6 màu và các mặt đối nhau đúng màu", () => {
    for (const color of STICKERS) {
      const [u, r, f, d, l, b] = HOLDINGS[color];
      expect(u).toBe(color);
      expect(new Set(HOLDINGS[color]).size).toBe(6);
      expect([d, l, b]).toEqual([OPPOSITE[u!], OPPOSITE[r!], OPPOSITE[f!]]);
    }
  });

  it("đổi 9 ô sang tên mặt theo màu tâm", () => {
    expect(faceTarget(Array.from({ length: 9 }, () => "red" as const))).toEqual(Array(9).fill("U"));
  });

  it("chọn màu sticker gần nhất và coi chỗ trong suốt là trắng", () => {
    expect(quantize([250, 250, 250, 255, 180, 20, 50, 255, 0, 0, 0, 0], 3, 1, false)).toEqual(["white", "red", "white"]);
  });

  it("chia ô thành khối theo hàng", () => {
    const cells: Sticker[] = Array.from({ length: 18 }, (_, i) => (i % 6 < 3 ? "red" : "blue"));
    expect(cubesOf(cells, 2)).toEqual([Array(9).fill("red"), Array(9).fill("blue")]);
  });

  it("số hàng theo tỉ lệ ảnh", () => {
    expect(mosaicRows(6, 600, 400)).toBe(4);
    expect(mosaicRows(12, 100, 1000)).toBe(16);
  });
});
