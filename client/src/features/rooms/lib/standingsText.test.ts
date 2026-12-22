import { describe, expect, it } from "vitest";
import { sortRoundResults, standingsText } from "./standingsText";

describe("standingsText", () => {
  it("liệt kê hạng, điểm và single tốt nhất", () => {
    const text = standingsText("Phòng thử · 3x3", [
      { accountId: 1, displayName: "Nam", lastResult: null, score: 12_500, best: 10_300 },
      { accountId: 2, displayName: "Bảo", lastResult: null, score: null },
    ]);
    expect(text).toBe("Phòng thử · 3x3\n1. Nam 00:12.50 (single 00:10.30)\n2. Bảo DNF");
  });
});

describe("sortRoundResults", () => {
  it("nhanh trước, tính +2, DNF cuối, bỏ người chưa nộp", () => {
    const player = (accountId: number, elapsedMs: number | null, penalty: "none" | "+2" | "DNF" = "none") => ({ accountId, displayName: String(accountId), currentResult: elapsedMs === null ? null : { elapsedMs, penalty } });
    const sorted = sortRoundResults([player(1, 9_000, "DNF"), player(2, 9_000, "+2"), player(3, 10_000), player(4, null)]);
    expect(sorted.map(row => row.accountId)).toEqual([3, 2, 1]);
  });
});
