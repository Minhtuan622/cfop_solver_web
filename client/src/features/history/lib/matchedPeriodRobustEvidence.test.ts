import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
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

describe("Matched-period robust time evidence", () => {
  for (const [period, currentStart, previousStart] of [["week", monday, priorMonday], ["month", month, priorMonth]] as const) {
    it(`reports the same Type-7 median, IQR and valid/DNF counts in both ${period} views`, () => {
      const current = Array.from({ length: 10 }, (_, i) => solve(`current-${i}`, currentStart + i, {
        elapsedMs: 10009 + 1000 * i - (i === 3 ? 2000 : 0), penalty: i === 3 ? "+2" : "none",
      }));
      const prior = Array.from({ length: 10 }, (_, i) => solve(`prior-${i}`, previousStart + i, { elapsedMs: 20000 }));
      const entries = [...current, ...prior,
        solve("dnf-zero", currentStart + 20, { elapsedMs: 0, penalty: "DNF" }),
        solve("dnf-elapsed", currentStart + 21, { penalty: "DNF" }),
        solve("future", NOW + 1, { elapsedMs: 1000 }),
      ];
      const expected = { validCount: 10, dnfCount: 2, medianMs: 14500, iqrMs: 4500 };
      const priorExpected = { validCount: 10, dnfCount: 0, medianMs: 20000, iqrMs: 0 };
      const history = periodCompare(entries, period, NOW);
      const report = timer(entries, period);
      expect.soft(history.thisWeek).toMatchObject({ count: 12, mean: 14509, best: 10009, evidence: expected });
      expect.soft(history.lastWeek).toMatchObject({ count: 10, evidence: priorExpected });
      expect.soft(report.current).toMatchObject({ count: 12, meanMs: 14509, bestMs: 10009, evidence: expected });
      expect.soft(report.previous).toMatchObject({ count: 10, evidence: priorExpected });
      expect(report.meanDeltaMs).toBe(-5491);
    });
  }

  it("withholds median and IQR independently until ten valid times, even with many DNFs", () => {
    const entries = [
      ...Array.from({ length: 9 }, (_, i) => solve(`valid-${i}`, monday + i)),
      ...Array.from({ length: 5 }, (_, i) => solve(`dnf-${i}`, monday + 100 + i, { elapsedMs: 0, penalty: "DNF" })),
    ];
    expect(periodCompare(entries, "week", NOW).thisWeek).toMatchObject({
      count: 14, evidence: { validCount: 9, dnfCount: 5, medianMs: null, iqrMs: null },
    });
    expect(timer(entries, "week").previous).toMatchObject({
      count: 0, evidence: { validCount: 0, dnfCount: 0, medianMs: null, iqrMs: null },
    });
  });

  it("retains activity counts but supplies no timed evidence in scored or mixed scopes", () => {
    for (const rows of [
      [solve("fmc", monday, { eventId: "333fm", fmc: { timeUsedMs: 10000, notes: "" } })],
      [solve("current", monday), solve("prior", priorMonday, { eventId: "222" })],
    ]) {
      expect(periodCompare(rows, "week", NOW).thisWeek).toMatchObject({ count: 1, mean: null, evidence: null });
      expect(timer(rows, "week").current).toMatchObject({ count: 1, meanMs: null, evidence: null });
    }
  });
});
