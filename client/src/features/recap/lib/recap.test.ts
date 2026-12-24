import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { buildRecap, longestStreak, recapYear } from "./recap";

const solve = (at: Date, elapsedMs: number, id = `${at.getTime()}-${elapsedMs}`): SolveHistoryEntry => ({
  id, createdAt: at.getTime(), elapsedMs, inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 2,
  penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
});

describe("tổng kết năm", () => {
  it("tháng 1 tính cho năm trước", () => {
    expect(recapYear(new Date(2026, 11, 24))).toBe(2026);
    expect(recapYear(new Date(2027, 0, 3))).toBe(2026);
  });

  it("chuỗi ngày dài nhất, qua cả đầu tháng", () => {
    expect(longestStreak(["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-03"])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it("chỉ lấy lượt trong năm và cộng ngày ôn công thức", () => {
    const entries = [1, 2, 3, 4, 5].map(i => solve(new Date(2026, 4, i, 12), 10_000 + i * 1000));
    entries.push(solve(new Date(2025, 11, 31, 12), 1000));
    const recap = buildRecap(entries, ["2026-05-06", "2025-01-01"], 2026);
    expect(recap).toMatchObject({ solves: 5, days: 6, streak: 6, event: "333", single: 11_000, ao5: 13_000 });
  });
});
