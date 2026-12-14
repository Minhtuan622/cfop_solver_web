import { describe, expect, it } from "vitest";
import { appendMove, removeLastMove } from "./scrambleKeys";

describe("bàn phím nước xoay", () => {
  it("thêm nước với một dấu cách ở giữa", () => {
    expect(appendMove("", "R")).toBe("R");
    expect(appendMove("R U", "F'")).toBe("R U F'");
    expect(appendMove("R U   ", "D2")).toBe("R U D2");
  });

  it("bỏ nước cuối", () => {
    expect(removeLastMove("R U F'")).toBe("R U");
    expect(removeLastMove("R  ")).toBe("");
    expect(removeLastMove("")).toBe("");
  });
});
