import { describe, expect, it } from "vitest";
import { standingsText } from "./standingsText";

describe("standingsText", () => {
  it("liệt kê hạng, điểm và single tốt nhất", () => {
    const text = standingsText("Phòng thử · 3x3", [
      { accountId: 1, displayName: "Nam", lastResult: null, score: 12_500, best: 10_300 },
      { accountId: 2, displayName: "Bảo", lastResult: null, score: null },
    ]);
    expect(text).toBe("Phòng thử · 3x3\n1. Nam 00:12.50 (single 00:10.30)\n2. Bảo DNF");
  });
});
