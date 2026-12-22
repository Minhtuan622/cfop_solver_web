import { describe, expect, it } from "vitest";
import { formatSeconds } from "./formatShortSolveTime";

describe("formatSeconds", () => {
  it("cắt về phía 0 cho cả số dương và số âm", () => {
    expect(formatSeconds(9_876)).toBe("9.87");
    expect(formatSeconds(-10.2)).toBe("-0.01");
    expect(formatSeconds(-1)).toBe("0.00");
  });
});
