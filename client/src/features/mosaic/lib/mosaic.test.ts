import { describe, expect, it } from "vitest";
import {
  CENTERED,
  HOLDINGS,
  STICKERS,
  cropRect,
  cubesOf,
  faceTarget,
  mosaicRows,
  quantize,
  type Sticker,
} from "./mosaic";

const OPPOSITE: Record<Sticker, Sticker> = {
  white: "yellow",
  yellow: "white",
  red: "orange",
  orange: "red",
  blue: "green",
  green: "blue",
};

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
    expect(faceTarget(Array.from({ length: 9 }, () => "red" as const))).toEqual(
      Array(9).fill("U")
    );
  });

  it("kiểu đúng màu chọn sticker gần nhất và coi chỗ trong suốt là trắng", () => {
    const pixels = [250, 250, 250, 255, 180, 20, 50, 255, 0, 0, 0, 0];
    expect(quantize(pixels, 3, 1, { style: "color", smooth: false })).toEqual([
      "white",
      "red",
      "white",
    ]);
  });

  it("kiểu rõ nét đi từ xanh dương (tối) đến trắng (sáng), không dùng xanh lá", () => {
    const grays = Array.from({ length: 64 }, (_, i) => i * 4);
    const pixels = grays.flatMap(v => [v, v, v, 255]);
    const stickers = quantize(pixels, 64, 1, { style: "tone", smooth: false });
    expect([...new Set(stickers)]).toEqual([
      "blue",
      "red",
      "orange",
      "yellow",
      "white",
    ]);
  });

  it("khung cắt đúng tỉ lệ, phóng to và không ra ngoài ảnh", () => {
    expect(cropRect(600, 400, 30, 30, CENTERED)).toEqual({
      sx: 100,
      sy: 0,
      sw: 400,
      sh: 400,
    });
    expect(cropRect(600, 400, 30, 30, { zoom: 2, x: 1, y: 0 })).toEqual({
      sx: 400,
      sy: 0,
      sw: 200,
      sh: 200,
    });
    expect(cropRect(600, 400, 30, 30, { zoom: 0.5, x: 9, y: -1 })).toEqual({
      sx: 200,
      sy: 0,
      sw: 400,
      sh: 400,
    });
  });

  it("chia ô thành khối theo hàng", () => {
    const cells: Sticker[] = Array.from({ length: 18 }, (_, i) =>
      i % 6 < 3 ? "red" : "blue"
    );
    expect(cubesOf(cells, 2)).toEqual([
      Array(9).fill("red"),
      Array(9).fill("blue"),
    ]);
  });

  it("số hàng theo tỉ lệ ảnh", () => {
    expect(mosaicRows(6, 600, 400)).toBe(4);
    expect(mosaicRows(40, 100, 1000)).toBe(60);
  });
});
