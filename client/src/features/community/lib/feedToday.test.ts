import { describe, expect, it } from "vitest";
import { formatCubeTime, pickOfTheDay, weekSummary } from "./feedToday";

const DAY = 24 * 60 * 60 * 1000;

describe("feedToday", () => {
  it("picks the same item all day and a different one the next day", () => {
    const items = ["a", "b", "c", "d", "e", "f", "g"];
    const morning = new Date(2026, 11, 20, 7, 0);
    const evening = new Date(2026, 11, 20, 23, 0);
    const tomorrow = new Date(2026, 11, 21, 7, 0);
    expect(pickOfTheDay(items, morning)).toBe(pickOfTheDay(items, evening));
    expect(pickOfTheDay(items, tomorrow)).not.toBe(pickOfTheDay(items, morning));
    expect(pickOfTheDay([], morning)).toBeNull();
  });

  it("sums the last 7 days and compares with the 7 before", () => {
    const now = new Date(2026, 11, 20, 12, 0);
    const at = (daysAgo: number) => now.getTime() - daysAgo * DAY;
    const summary = weekSummary([
      { createdAt: at(0.1), timeMs: 12_340 },
      { createdAt: at(0.2), timeMs: null },
      { createdAt: at(3), timeMs: 10_500 },
      { createdAt: at(8), timeMs: 9_000 },
      { createdAt: at(20), timeMs: 8_000 },
    ], now);
    expect(summary).toEqual({ count: 3, previousCount: 1, best: 10_500, activeDays: 2 });
  });

  it("formats times the way cubers write them", () => {
    expect(formatCubeTime(9_876)).toBe("9.87");
    expect(formatCubeTime(62_340)).toBe("1:02.34");
  });
});
