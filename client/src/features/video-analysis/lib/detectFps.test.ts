import { describe, expect, it } from "vitest";
import { fpsFromDeltas } from "./detectFps";

describe("fpsFromDeltas", () => {
  it("làm tròn về mức fps phổ biến", () => {
    expect(fpsFromDeltas(Array(10).fill(1 / 59.94))).toBe(60);
    expect(fpsFromDeltas(Array(10).fill(1 / 29.97))).toBe(30);
    expect(fpsFromDeltas(Array(10).fill(1 / 24))).toBe(24);
  });
  it("chịu được vài khoảng trễ lệch", () => {
    expect(fpsFromDeltas([1 / 60, 1 / 60, 3 / 60, 1 / 60, 1 / 60, 1 / 60])).toBe(60);
  });
  it("thiếu dữ liệu thì 30", () => {
    expect(fpsFromDeltas([])).toBe(30);
    expect(fpsFromDeltas([0.5, 0.5, 0.5, 0.5])).toBe(30);
  });
});
