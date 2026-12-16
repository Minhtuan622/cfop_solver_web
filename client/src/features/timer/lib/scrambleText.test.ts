import { describe, expect, it } from "vitest";
import { scrambleShrinkSteps, scrambleTextClass } from "./scrambleText";

const moves = (count: number, move = "3Rw'") => Array.from({ length: count }, () => move).join(" ");

describe("scrambleTextClass", () => {
  it("giữ cỡ chữ đã chọn cho xáo 3x3", () => {
    const scramble = "D2 L2 B2 U' F2 D' R2 U2 R2 F2 U' B' L D' F2 L F' U' B L' F'";
    expect(scrambleShrinkSteps(scramble)).toBe(0);
    expect(scrambleTextClass("md", scramble)).toContain("text-lg sm:text-2xl");
    expect(scrambleTextClass("lg", scramble)).toContain("text-xl sm:text-3xl");
  });

  it("thu nhỏ chữ khi xáo dài như 7x7", () => {
    const scramble = moves(100);
    expect(scrambleShrinkSteps(scramble)).toBe(3);
    expect(scrambleTextClass("md", scramble)).toContain("text-xs sm:text-sm");
    expect(scrambleTextClass("lg", scramble)).toContain("text-sm sm:text-base");
  });

  it("không nhỏ hơn bậc nhỏ nhất", () => {
    expect(scrambleTextClass("sm", moves(120))).toContain("text-xs sm:text-sm");
  });

  it("xáo 4x4 chỉ nhỏ đi một bậc", () => {
    expect(scrambleShrinkSteps(moves(40, "Rw"))).toBe(1);
  });
});
