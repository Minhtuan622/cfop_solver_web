import { describe, expect, it } from "vitest";
import {
  consistencyComparison,
  dailyHeatmap,
  monthComparison,
  subXStreak,
  suggestSubXThresholds,
  timeDistribution,
  weekComparison,
} from "./timerInsights";

type Entry = Parameters<typeof timeDistribution>[0][number];

const solve = (
  createdAt: number,
  elapsedMs: number,
  penalty: Entry["penalty"] = "none"
): Entry => ({ createdAt, elapsedMs, penalty });

describe("timeDistribution", () => {
  it("returns no bins for an empty or all-DNF history", () => {
    expect(timeDistribution([])).toEqual([]);
    expect(timeDistribution([solve(1, 9000, "DNF")])).toEqual([]);
  });

  it("counts every valid solve exactly once and ignores DNF", () => {
    const entries = [
      solve(1, 9100),
      solve(2, 9900),
      solve(3, 12_400),
      solve(4, 15_000, "DNF"),
      solve(5, 10_000, "+2"),
    ];
    const bins = timeDistribution(entries, 6);
    expect(bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(4);
    for (const bin of bins) expect(bin.toMs).toBeGreaterThan(bin.fromMs);
    const bin12 = bins.find(bin => 12_000 >= bin.fromMs && 12_000 < bin.toMs);
    expect(bin12?.count).toBeGreaterThanOrEqual(1);
  });

  it("handles identical times", () => {
    const bins = timeDistribution([solve(1, 8000), solve(2, 8000)]);
    expect(bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(2);
  });
});

describe("dailyHeatmap", () => {
  const now = new Date(2026, 10, 23, 15, 0).getTime();
  const day = (offset: number, hour = 10) =>
    new Date(2026, 10, 23 - offset, hour).getTime();

  it("returns one cell per day ending today, oldest first", () => {
    const cells = dailyHeatmap([], 7, now);
    expect(cells).toHaveLength(7);
    expect(cells[6].key).toBe("2026-11-23");
    expect(cells[0].key).toBe("2026-11-17");
    expect(cells.every(cell => cell.level === 0)).toBe(true);
  });

  it("scales levels against the busiest day", () => {
    const entries = [
      ...Array.from({ length: 8 }, () => ({ createdAt: day(0) })),
      { createdAt: day(1) },
      { createdAt: day(30) },
    ];
    const cells = dailyHeatmap(entries, 7, now);
    expect(cells[6].count).toBe(8);
    expect(cells[6].level).toBe(4);
    expect(cells[5].count).toBe(1);
    expect(cells[5].level).toBe(1);
    expect(cells.reduce((sum, cell) => sum + cell.count, 0)).toBe(9);
  });
});

describe("subXStreak", () => {
  it("tracks the running and best streak, breaking on DNF and slow solves", () => {
    const entries = [
      solve(1, 9000),
      solve(2, 9500),
      solve(3, 9800),
      solve(4, 11_000),
      solve(5, 9000),
      solve(6, 9000, "DNF"),
      solve(7, 8000),
      solve(8, 8500),
    ];
    expect(subXStreak(entries, 10_000)).toEqual({
      thresholdMs: 10_000,
      current: 2,
      best: 3,
    });
  });

  it("does not depend on input order", () => {
    const entries = [solve(3, 9000), solve(1, 12_000), solve(2, 9000)];
    expect(subXStreak(entries, 10_000).current).toBe(2);
  });

  it("treats +2 as slower than the raw time", () => {
    expect(subXStreak([solve(1, 9000, "+2")], 10_000).current).toBe(0);
  });
});

describe("suggestSubXThresholds", () => {
  it("proposes round thresholds above the best time", () => {
    const entries = [solve(1, 8200), solve(2, 10_400), solve(3, 11_900)];
    const thresholds = suggestSubXThresholds(entries);
    expect(thresholds.length).toBeGreaterThan(0);
    expect(thresholds[0]).toBeGreaterThan(8200);
    expect(thresholds.every(value => value % 1000 === 0)).toBe(true);
  });

  it("returns nothing without valid solves", () => {
    expect(suggestSubXThresholds([])).toEqual([]);
  });
});

describe("period comparison", () => {
  const now = new Date(2026, 10, 25, 12).getTime();
  const at = (month: number, dayOfMonth: number) =>
    new Date(2026, month, dayOfMonth, 9).getTime();

  it("compares this week with last week", () => {
    const entries = [
      solve(at(10, 24), 10_000),
      solve(at(10, 23), 12_000),
      solve(at(10, 16), 14_000),
      solve(at(10, 18), 18_000),
      solve(at(10, 20), 1_000), // later than the corresponding Wednesday in the prior week
      solve(at(10, 10), 5000),
    ];
    const result = weekComparison(entries, now);
    expect(result.current).toMatchObject({ count: 2, meanMs: 11_000, bestMs: 10_000 });
    expect(result.previous).toMatchObject({ count: 2, meanMs: 16_000, bestMs: 14_000 });
    expect(result.meanDeltaMs).toBe(-5000);
  });

  it("compares this month with last month and tolerates an empty period", () => {
    const entries = [solve(at(10, 2), 9000), solve(at(9, 15), 11_000)];
    const result = monthComparison(entries, now);
    expect(result.current.count).toBe(1);
    expect(result.previous.bestMs).toBe(11_000);
    expect(result.meanDeltaMs).toBe(-2000);
    expect(monthComparison([], now).meanDeltaMs).toBeNull();
  });

  it("matches elapsed time exactly, includes boundary DNFs and +2, excludes later and future records", () => {
    const now = new Date(2026, 10, 23, 10).getTime(); // Monday morning
    const currentStart = new Date(2026, 10, 23).getTime();
    const previousStart = new Date(2026, 10, 16).getTime();
    const priorCutoff = previousStart + (now - currentStart);
    const entries = [
      solve(currentStart, 8000, "+2"),
      solve(now, 0, "DNF"),
      solve(now + 1, 1000),
      solve(previousStart, 12000),
      solve(priorCutoff, 0, "DNF"),
      solve(priorCutoff + 1, 1000),
      solve(currentStart - 1, 1000),
    ];
    const result = weekComparison(entries, now);
    expect(result.current).toMatchObject({ count: 2, meanMs: 10_000, bestMs: 10_000 });
    expect(result.previous).toMatchObject({ count: 2, meanMs: 12_000, bestMs: 12_000 });
    expect(result.meanDeltaMs).toBe(-2000);
  });

  it("caps comparison at the prior month end when the elapsed current month is longer", () => {
    const now = new Date(2024, 2, 31, 12).getTime();
    const currentStart = new Date(2024, 2, 1).getTime();
    const previousStart = new Date(2024, 1, 1).getTime();
    const result = monthComparison([
      solve(previousStart - 1, 1000),
      solve(previousStart, 15000),
      solve(currentStart - 1, 17000),
      solve(currentStart, 10000),
      solve(now, 12000),
      solve(now + 1, 1000),
    ], now);
    expect(result.current).toMatchObject({ count: 2, meanMs: 11_000, bestMs: 10_000 });
    expect(result.previous).toMatchObject({ count: 2, meanMs: 16_000, bestMs: 15_000 });
  });

  it("compares equal elapsed durations across a possible DST transition", () => {
    const now = new Date(2024, 2, 11, 12).getTime();
    const currentStart = new Date(2024, 2, 11).getTime();
    const previousStart = new Date(2024, 2, 4).getTime();
    const cutoff = previousStart + now - currentStart;
    const result = weekComparison([solve(cutoff, 12000), solve(cutoff + 1, 1000), solve(now, 10000)], now);
    expect(result.previous).toMatchObject({ count: 1, meanMs: 12_000, bestMs: 12_000 });
  });
});


describe("time consistency (same event/session only)", () => {
  it("computes Type-7 median and IQR from adjusted centisecond times, and counts zero-elapsed DNF", () => {
    const entries = [
      ...Array.from({ length: 9 }, (_, index) => solve(index + 1, (index + 1) * 1000 + 9)),
      solve(10, 8009, "+2"), // becomes 10.00s at centisecond precision
      solve(11, 0, "DNF"),
      solve(12, 1000, "DNF"),
    ];
    const result = consistencyComparison(entries, 100);
    expect(result.current).toEqual({
      attemptCount: 12, validCount: 10, dnfCount: 2, dnfRate: 2 / 12,
      medianMs: 5500, q1Ms: 3250, q3Ms: 7750, iqrMs: 4500,
    });
    expect(result.previous).toBeNull();
  });

  it("withholds dispersion and rate until their respective minimum sample", () => {
    const none = consistencyComparison([], 100).current;
    expect(none).toMatchObject({ attemptCount: 0, dnfRate: null, medianMs: null, iqrMs: null });
    const small = consistencyComparison(Array.from({ length: 9 }, (_, i) => solve(i, 15_000)), 100).current;
    expect(small).toMatchObject({ attemptCount: 9, validCount: 9, dnfRate: null, medianMs: null, iqrMs: null });
    const enoughAttempts = consistencyComparison([...Array.from({ length: 9 }, (_, i) => solve(i, 15_000)), solve(9, 0, "DNF")], 100).current;
    expect(enoughAttempts).toMatchObject({ attemptCount: 10, validCount: 9, dnfCount: 1, dnfRate: 0.1, medianMs: null, iqrMs: null });
  });

  it("counts all DNF samples in the denominator but does not invent times", () => {
    const attempts = Array.from({ length: 50 }, (_, i) => solve(i, 0, "DNF"));
    expect(consistencyComparison(attempts, 100).current).toMatchObject({
      attemptCount: 50, validCount: 0, dnfCount: 50, dnfRate: 1, medianMs: null, q1Ms: null, q3Ms: null, iqrMs: null,
    });
  });

  it("compares exactly 50 recent and 50 preceding attempts; no partial baseline or in-place mutation", () => {
    const attempts = Array.from({ length: 120 }, (_, i) => solve(i, i < 70 ? 25_000 : 12_000));
    const original = [...attempts];
    const result = consistencyComparison(attempts, 200);
    expect(result.current).toMatchObject({ attemptCount: 50, validCount: 50, medianMs: 12_000, iqrMs: 0, dnfRate: 0 });
    expect(result.previous).toMatchObject({ attemptCount: 50, validCount: 50, medianMs: 25_000, iqrMs: 0, dnfRate: 0 });
    expect(attempts).toEqual(original);
    expect(consistencyComparison([...attempts].reverse(), 200)).toEqual(result);
    expect(consistencyComparison(attempts.slice(0, 99), 200).previous).toBeNull();
  });

  it("excludes malformed, future and zero non-DNF times; does not silently remove 0ms DNF", () => {
    const invalid = [
      solve(101, 10_000), solve(NaN, 10_000), solve(1, NaN),
      solve(1, Infinity), solve(2, 0), solve(2, 0, "+2"), solve(3, -1000),
      solve(4, -1, "DNF"),
    ];
    expect(consistencyComparison([...invalid, solve(5, 0, "DNF"), solve(6, 9_000)], 100).current).toMatchObject({
      attemptCount: 2, validCount: 1, dnfCount: 1, dnfRate: null, medianMs: null,
    });
  });

  it("keeps DNF as an attempt when deciding which 50 records are newest", () => {
    const older = Array.from({ length: 50 }, (_, i) => solve(i, 20_000));
    const recent = Array.from({ length: 50 }, (_, i) => solve(i + 50, 0, "DNF"));
    const result = consistencyComparison([...recent, ...older], 200);
    expect(result.current).toMatchObject({ attemptCount: 50, validCount: 0, dnfRate: 1, iqrMs: null });
    expect(result.previous).toMatchObject({ attemptCount: 50, validCount: 50, medianMs: 20_000, iqrMs: 0 });
  });
});
