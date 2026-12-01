import { describe, expect, it } from "vitest";
import { parseSolutionSteps } from "./solutionSteps";

describe("parseSolutionSteps", () => {
  it("tách từng giai đoạn kèm tên và nước đi", () => {
    const steps = parseSolutionSteps("x' z' // inspection\nU' r' R2 // cross\nR' U' R // 1st pair\nU' R' U2 R  U'  // ZBLL / 4th pair");
    expect(steps).toEqual([
      { label: "inspection", moves: "x' z'" },
      { label: "cross", moves: "U' r' R2" },
      { label: "1st pair", moves: "R' U' R" },
      { label: "ZBLL / 4th pair", moves: "U' R' U2 R U'" },
    ]);
  });

  it("giữ dòng không có chú thích và bỏ dòng trống", () => {
    expect(parseSolutionSteps("x2 // inspection\n\nR U R' U'\n")).toEqual([
      { label: "inspection", moves: "x2" },
      { label: null, moves: "R U R' U'" },
    ]);
  });

  it("không có chú thích nào thì không tách (hiển thị nguyên văn)", () => {
    expect(parseSolutionSteps("R U R' U' F")).toEqual([]);
    expect(parseSolutionSteps("")).toEqual([]);
  });
});
