import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { weekCompare, weekStart } from "./weekCompare";

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
const solve = (createdAt: number, elapsedMs: number, penalty: SolveHistoryEntry["penalty"] = "none"): SolveHistoryEntry => ({
  id: `${createdAt}-${elapsedMs}`, createdAt, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble", moves: 0, penalty, solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
});

describe("tuần này so với tuần trước", () => {
  it("tuần bắt đầu thứ Hai", () => {
    expect(new Date(weekStart(at(24))).getDate()).toBe(21); // thứ Năm 24/12 -> thứ Hai 21/12
    expect(new Date(weekStart(at(21, 0))).getDate()).toBe(21);
    expect(new Date(weekStart(at(20))).getDate()).toBe(14); // Chủ nhật thuộc tuần trước
  });

  it("đếm, trung bình và tốt nhất, tuần trước chỉ tính tới cùng thời điểm, DNF không tính vào thời gian", () => {
    const now = at(23, 20); // thứ Tư 20:00
    const result = weekCompare([
      solve(at(22), 10_000), solve(at(21), 12_000), solve(at(21), 9_000, "DNF"),
      solve(at(19), 14_000), // thứ Bảy tuần trước: sau cùng thời điểm, không tính
      solve(at(16, 19), 11_000), solve(at(15), 12_000, "+2"),
      solve(at(10), 8_000),
    ], now);
    expect(result.thisWeek).toEqual({ count: 3, mean: 11_000, best: 10_000 });
    expect(result.lastWeek).toEqual({ count: 2, mean: 12_500, best: 11_000 });
  });
});
