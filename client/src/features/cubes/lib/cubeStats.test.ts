import { describe, expect, it } from "vitest";
import type { Cube } from "@/lib/cubes";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { cubeStats, daysSince, solvesSince } from "./cubeStats";

const cube: Cube = { id: "a", name: "RS3M", puzzle: "333", createdAt: 1, updatedAt: 1, logs: [] };
const solve = (index: number, elapsedMs: number, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id: `${index}`, createdAt: new Date(2026, 11, 20, 10, index).getTime(), elapsedMs, inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0,
  penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333", cubeId: "a", ...patch,
});

describe("số liệu từng con khối", () => {
  it("chỉ tính lượt của con đó, tách theo nội dung, bỏ phiên luyện", () => {
    const entries = [
      ...[10_000, 11_000, 12_000, 13_000, 14_000].map((ms, index) => solve(index, ms)),
      solve(10, 1_000, { cubeId: "b" }),
      solve(11, 2_000, { cubeId: undefined }),
      solve(12, 3_000, { sessionId: "p" }),
      solve(13, 20_000, { eventId: "333oh" }),
    ];
    const stats = cubeStats(cube, entries, [{ id: "p", name: "OLL", eventId: "333", kind: "practice", createdAt: 1 }]);
    expect(stats.map(item => [item.eventId, item.count, item.single])).toEqual([["333", 5, 10_000], ["333oh", 1, 20_000]]);
    expect(stats[0]!.averages).toEqual([
      { key: "ao5", current: 12_000, best: 12_000 },
      { key: "ao12", current: undefined, best: undefined },
    ]);
  });

  it("đếm ngày và số lượt từ lần bảo dưỡng", () => {
    const now = new Date(2026, 11, 26, 1).getTime();
    expect(daysSince("2026-12-20", now)).toBe(6);
    expect(daysSince("2026-12-26", now)).toBe(0);
    expect(solvesSince("a", "2026-12-20", [solve(1, 9_000), solve(2, 9_000, { createdAt: new Date(2026, 11, 19, 23).getTime() })])).toBe(1);
  });
});
