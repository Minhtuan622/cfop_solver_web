import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { weekComparison, monthComparison } from "@/features/timer/lib/timerInsights";
import { periodCompare, type ComparePeriod } from "./weekCompare";

const NOW = new Date(2026, 11, 21, 12).getTime();
const monday = new Date(2026, 11, 21).getTime();
const priorMonday = new Date(2026, 11, 14).getTime();
const month = new Date(2026, 11, 1).getTime();
const priorMonth = new Date(2026, 10, 1).getTime();
function solve(id: string, createdAt: number, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return {
    id, createdAt, elapsedMs: 15000, inspectionMs: 0, input: "R U", inputKind: "scramble",
    source: "manual", eventId: "333", penalty: "none", moves: 0, solution: "", note: "", tags: [], phaseSplits: [], ...patch,
  };
}
const timer = (entries: readonly SolveHistoryEntry[], period: ComparePeriod) =>
  (period === "week" ? weekComparison : monthComparison)(entries, NOW);

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe("Matched-period analytics from persisted attempts", () => {
  for (const [period, currentStart, previousStart] of [["week", monday, priorMonday], ["month", month, priorMonth]] as const) {
    it(`does not let malformed backup rows make the ${period} look faster in History or Timer`, () => {
      const entries = [
        solve("current", currentStart),
        solve("plus2", currentStart + 1, { elapsedMs: 13000, penalty: "+2" }),
        solve("dnf", currentStart + 2, { elapsedMs: 0, penalty: "DNF" }),
        { ...solve("bad", currentStart + 3), elapsedMs: "invalid" },
        solve("prior", previousStart, { elapsedMs: 20000 }),
        solve("prior-dnf", previousStart + 1, { elapsedMs: 0, penalty: "DNF" }),
        solve("future", NOW + 1, { elapsedMs: 1000 }),
      ];
      importSolveHistory({ entries });
      const stored = readSolveHistory();
      expect(stored.find(row => row.id === "bad")?.elapsedMs).toBe(0);
      const before = localStorage.getItem("cfop-solve-history-v1");
      expect.soft(periodCompare(stored, period, NOW)).toMatchObject({
        thisWeek: { count: 3, mean: 15000, best: 15000 },
        lastWeek: { count: 2, mean: 20000, best: 20000 },
      });
      expect.soft(timer(stored, period)).toMatchObject({
        current: { count: 3, meanMs: 15000, bestMs: 15000 },
        previous: { count: 2, meanMs: 20000, bestMs: 20000 }, meanDeltaMs: -5000,
      });
      expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
    });
  }

  it("uses one event across both periods and globally rejects duplicate/tombstoned evidence", () => {
    const legacy = solve("legacy", monday, { eventId: undefined });
    const removed = solve("removed", monday, { elapsedMs: 1000 });
    const entries = [
      legacy, { ...legacy },
      removed, { ...removed, createdAt: priorMonth, deletedAt: 0 },
      solve("prior", priorMonday, { elapsedMs: 20000 }),
      solve("bad-zero-plus2", monday, { elapsedMs: 0, penalty: "+2" }),
      solve("malformed", monday, { elapsedMs: Infinity }),
    ];
    expect(periodCompare(entries, "week", NOW)).toMatchObject({
      thisWeek: { count: 1, mean: 15000, best: 15000 },
      lastWeek: { count: 1, mean: 20000, best: 20000 },
    });
    expect(timer(entries, "week").meanDeltaMs).toBe(-5000);
    const mixed = [...entries, solve("other-event", priorMonday, { eventId: "222", elapsedMs: 2000 })];
    expect(periodCompare(mixed, "week", NOW)).toMatchObject({
      thisWeek: { count: 1, mean: null, best: null }, lastWeek: { count: 2, mean: null, best: null },
    });
    expect(timer(mixed, "week")).toMatchObject({
      current: { count: 1, meanMs: null, bestMs: null },
      previous: { count: 2, meanMs: null, bestMs: null }, meanDeltaMs: null,
    });
  });

  it("preserves scored activity without presenting FMC moves or MBLD points as timed results", () => {
    for (const entry of [
      solve("fmc", monday, { eventId: "333fm", elapsedMs: 25000, moves: 25, fmc: { timeUsedMs: 300000, notes: "" } }),
      solve("mbld", monday, { eventId: "333mbf", elapsedMs: 180000, multiBlind: { attempted: 2, solved: 2 } }),
      solve("legacy-fmc", monday, { eventId: "333fm" }),
    ]) {
      expect.soft(periodCompare([entry], "week", NOW).thisWeek).toMatchObject({ count: 1, mean: null, best: null });
      expect.soft(timer([entry], "week").current).toMatchObject({ count: 1, meanMs: null, bestMs: null });
    }
  });
});
