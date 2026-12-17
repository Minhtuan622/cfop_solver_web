import { describe, expect, it } from "vitest";
import { clampCrop, sourceRect } from "./avatarCrop";

describe("cắt ảnh đại diện", () => {
  it("ảnh ngang zoom 1 lấy hình vuông ở giữa theo cạnh ngắn", () => {
    const rect = sourceRect({ zoom: 1, offsetX: 0, offsetY: 0 }, 400, 200, 100);
    expect(rect.x).toBe(100);
    expect(rect.y).toBeCloseTo(0);
    expect(rect.size).toBe(200);
  });

  it("zoom 2 lấy một nửa cạnh và vẫn ở giữa", () => {
    const rect = sourceRect({ zoom: 2, offsetX: 0, offsetY: 0 }, 200, 200, 100);
    expect(rect).toEqual({ x: 50, y: 50, size: 100 });
  });

  it("không cho kéo ảnh ra khỏi khung để hở viền", () => {
    const clamped = clampCrop({ zoom: 1, offsetX: 999, offsetY: 999 }, 400, 200, 100);
    expect(clamped.offsetY).toBe(0);
    expect(clamped.offsetX).toBe(50);
    const rect = sourceRect({ zoom: 1, offsetX: 999, offsetY: 0 }, 400, 200, 100);
    expect(rect.x).toBeCloseTo(0);
  });

  it("zoom bị giới hạn trong 1–4", () => {
    expect(clampCrop({ zoom: 99, offsetX: 0, offsetY: 0 }, 100, 100, 100).zoom).toBe(4);
    expect(clampCrop({ zoom: 0.2, offsetX: 0, offsetY: 0 }, 100, 100, 100).zoom).toBe(1);
  });
});
