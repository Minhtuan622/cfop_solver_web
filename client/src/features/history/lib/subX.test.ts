import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { defaultSubXTarget, percent, subXStats } from "./subX";

const solve = (index: number, elapsedMs: number, penalty: SolveHistoryEntry["penalty"] = "none"): SolveHistoryEntry => ({
  id: `s${index}`, createdAt: 1_000_000 - index, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble",
  moves: 0, penalty, solution: "", note: "", tags: [], phaseSplits: [],
});

describe("tỉ lệ sub-X", () => {
  it("mốc mặc định là số giây ngay dưới trung bình", () => {
    expect(defaultSubXTarget([solve(0, 13_200), solve(1, 14_100)])).toBe(13);
    expect(defaultSubXTarget([solve(0, 9_000, "DNF")])).toBeNull();
  });

  it("so 100 lượt gần nhất với 100 lượt trước đó, DNF không phải sub-X", () => {
    const recent = Array.from({ length: 100 }, (_, i) => solve(i, i < 40 ? 11_000 : 13_500, i === 0 ? "DNF" : "none"));
    const older = Array.from({ length: 100 }, (_, i) => solve(100 + i, i < 30 ? 11_500 : 14_000));
    const stats = subXStats([...recent, ...older], 12)!;
    expect(stats.recent).toEqual({ under: 39, total: 100 });
    expect(stats.previous).toEqual({ under: 30, total: 100 });
    expect(stats.allUnder).toBe(69);
    expect(percent(stats.recent)).toBe(39);
  });

  it("chưa đủ lượt cũ thì không so", () => {
    expect(subXStats([solve(0, 9_000), solve(1, 11_000)], 10)?.previous).toBeNull();
  });
});
