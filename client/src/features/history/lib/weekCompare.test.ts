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

  it("does not carry skipped-midnight hours into Monday (regression in America/Santiago)", () => {
    // In Santiago the Sunday 2024-09-08 midnight advances to 01:00 due
    // to DST. The week's Monday still starts at its own local midnight.
    const now = new Date(2024, 8, 8, 12).getTime();
    const monday = new Date(2024, 8, 2).getTime();
    const priorMonday = new Date(2024, 7, 26).getTime();
    const priorCutoff = priorMonday + (now - monday);
    expect(weekStart(now)).toBe(monday);
    const result = weekCompare([
      solve(monday + 30 * 60_000, 10000),
      solve(now, 0, "DNF"),
      solve(now + 1, 1000),
      solve(priorMonday, 12000),
      solve(priorCutoff, 14000, "+2"),
      solve(priorCutoff + 1, 1000),
    ], now);
    expect(result.thisWeek).toMatchObject({ count: 2, mean: 10000, best: 10000 });
    expect(result.lastWeek).toMatchObject({ count: 2, mean: 14000, best: 12000 });
  });

  it("đếm, trung bình và tốt nhất, tuần trước chỉ tính tới cùng thời điểm, DNF không tính vào thời gian", () => {
    const now = at(23, 20); // thứ Tư 20:00
    const result = weekCompare([
      solve(at(22), 10_000), solve(at(21), 12_000), solve(at(21), 9_000, "DNF"),
      solve(at(19), 14_000), // thứ Bảy tuần trước: sau cùng thời điểm, không tính
      solve(at(16, 19), 11_000), solve(at(15), 12_000, "+2"),
      solve(at(10), 8_000),
    ], now);
    expect(result.thisWeek).toMatchObject({ count: 3, mean: 11_000, best: 10_000 });
    expect(result.lastWeek).toMatchObject({ count: 2, mean: 12_500, best: 11_000 });
  });
});

describe("periodCompare theo tháng", () => {
  it("so từ ngày 1 tới cùng thời điểm của tháng trước", async () => {
    const { periodCompare } = await import("./weekCompare");
    const now = new Date(2026, 11, 10, 12).getTime();
    const at = (month: number, day: number) => new Date(2026, month, day, 9).getTime();
    const solve = (createdAt: number, elapsedMs: number) => ({ id: String(createdAt), createdAt, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble" as const, moves: 0, penalty: "none" as const, solution: "", note: "", tags: [], phaseSplits: [] });
    const entries = [solve(at(11, 2), 10_000), solve(at(11, 9), 12_000), solve(at(10, 5), 11_000), solve(at(10, 20), 9_000)];
    const { thisWeek, lastWeek } = periodCompare(entries, "month", now);
    expect(thisWeek).toMatchObject({ count: 2, mean: 11_000, best: 10_000 });
    expect(lastWeek).toMatchObject({ count: 1, mean: 11_000, best: 11_000 });
  });
});
