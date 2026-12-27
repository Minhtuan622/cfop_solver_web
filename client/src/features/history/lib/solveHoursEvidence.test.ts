import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { solveHours } from "./solveHours";

const NOW = new Date(2026, 11, 27, 12).getTime();
const at = (hour: number, day = 26) => new Date(2026, 11, day, hour).getTime();
function solve(id: string, hour: number, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return {
    id, createdAt: at(hour), elapsedMs: 12000, inspectionMs: 0, input: "R U",
    inputKind: "scramble", eventId: "333", source: "manual", penalty: "none",
    moves: 0, solution: "", note: "", tags: [], phaseSplits: [], ...patch,
  };
}
beforeEach(() => { localStorage.clear(); vi.spyOn(Date, "now").mockReturnValue(NOW); });
afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe("History hourly statistics use observed valid timed results", () => {
  it("does not present imported invalid zero times or future records as the fastest hour", () => {
    const entries = [
      ...Array.from({ length: 5 }, (_, i) => solve(`valid-${i}`, 7)),
      ...Array.from({ length: 5 }, (_, i) => ({ ...solve(`bad-${i}`, 3), elapsedMs: "invalid" })),
      ...Array.from({ length: 6 }, (_, i) => solve(`future-${i}`, 4, { createdAt: at(4, 28), elapsedMs: 1000 })),
      solve("typed-dnf", 3, { elapsedMs: 0, penalty: "DNF" }),
      solve("penalized", 7, { elapsedMs: 10000, penalty: "+2" }),
    ];
    importSolveHistory({ entries });
    const stored = readSolveHistory();
    expect(stored).toHaveLength(18);
    expect(stored.find(row => row.id === "bad-0")?.elapsedMs).toBe(0);
    const before = localStorage.getItem("cfop-solve-history-v1");
    const result = solveHours(stored);
    expect(result.fastest).toBe(7);
    expect(result.busiest).toBe(7);
    expect(result.buckets[7]).toMatchObject({ count: 6, mean: 12000 });
    expect(result.buckets[3]).toMatchObject({ count: 1, mean: null });
    expect(result.buckets[4]).toMatchObject({ count: 0, mean: null });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
  });

  it("reports activity without a false fastest time for scored events", () => {
    const moves = Array.from({ length: 5 }, (_, i) => solve(`fewest-${i}`, 4, {
      eventId: "333fm", elapsedMs: 25000, moves: 25, fmc: { timeUsedMs: 300000, notes: "" },
    }));
    const scored = solveHours(moves);
    expect(scored.busiest).toBe(4);
    expect(scored.fastest).toBeNull();
    expect(scored.buckets[4]).toMatchObject({ count: 5, mean: null });
  });

  it("keeps other scored-event activity and legacy timed rows without comparing different events", () => {
    const multi = Array.from({ length: 5 }, (_, i) => solve(`multi-${i}`, 6, {
      eventId: "333mbf", elapsedMs: 180000, multiBlind: { attempted: 2, solved: 2 },
    }));
    const legacyFmc = solve("legacy-fmc", 6, { eventId: "333fm" });
    expect(solveHours([...multi, legacyFmc], NOW)).toMatchObject({ busiest: 6, fastest: null });
    expect(solveHours(multi, NOW).buckets[6]).toMatchObject({ count: 5, mean: null });
    const legacy = Array.from({ length: 5 }, (_, i) => solve(`legacy-${i}`, 7, { eventId: undefined }));
    expect(solveHours(legacy, NOW)).toMatchObject({ fastest: 7, busiest: 7 });
    const other = Array.from({ length: 5 }, (_, i) => solve(`222-${i}`, 3, { eventId: "222", elapsedMs: 2000 }));
    const mixed = solveHours([...legacy, ...other], NOW);
    expect(mixed.fastest).toBeNull();
    expect(mixed.buckets[7]).toMatchObject({ count: 5, mean: null });
    expect(mixed.buckets[3]).toMatchObject({ count: 5, mean: null });
  });

  it("ignores tombstone/duplicate rows and preserves genuine DNF activity without speed", () => {
    const removed = solve("removed", 3, { elapsedMs: 1000 });
    const live = solve("live", 7);
    const result = solveHours([
      removed, { ...removed, deletedAt: 0 },
      live, { ...live },
      solve("dnf-zero", 7, { elapsedMs: 0, penalty: "DNF" }),
      solve("dnf-elapsed", 7, { penalty: "DNF" }),
      solve("zero-plus2", 7, { elapsedMs: 0, penalty: "+2" }),
      solve("malformed", 7, { elapsedMs: Infinity }),
    ], NOW);
    expect(result.buckets[3]).toMatchObject({ count: 0, mean: null });
    expect(result.buckets[7]).toMatchObject({ count: 3, mean: 12000 });
    expect(result.fastest).toBeNull(); // fewer than five valid times
  });
});
