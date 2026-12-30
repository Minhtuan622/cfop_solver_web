import { describe, expect, it } from "vitest";
import { multiBlindResult } from "@/lib/multiBlind";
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
  it("puts timed-out MBLD attempts below valid scores and preserves DNF order", () => {
    const player = (accountId: number, solved: number, elapsedMs: number) => {
      const result = multiBlindResult({ attempted: 5, solved }, elapsedMs);
      return { accountId, displayName: String(accountId), currentResult: { elapsedMs, penalty: result.valid ? "none" as const : "DNF" as const, multiBlindScore: result.score } };
    };
    const players = [player(1, 5, 3_001_000), player(2, 4, 100_000), player(3, 3, 60_000), player(4, 1, 80_000), { accountId: 5, displayName: "5", currentResult: null }, player(6, 4, 90_000), player(7, 5, 120_000)];
    expect(players[0].currentResult).toMatchObject({ penalty: "DNF", multiBlindScore: 5 });
    expect(sortRoundResults(players).map(row => row.accountId)).toEqual([7, 6, 2, 3, 1, 4]);
    expect(players.map(row => row.accountId)).toEqual([1,2,3,4,5,6,7]);
    expect(sortRoundResults([players[3], players[0]]).map(row => row.accountId)).toEqual([4,1]);
  });
});
