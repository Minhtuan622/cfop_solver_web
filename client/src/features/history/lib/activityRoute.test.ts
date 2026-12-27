import { describe, expect, it } from "vitest";
import { historyDayFromSearch, isHistoryActivityRoute } from "./activityRoute";

describe("direct history activity", () => {
  it("accepts only the exact activity destination, never import or backup intents", () => {
    expect(isHistoryActivityRoute("view=activity")).toBe(true);
    for (const value of ["", "view=ao5", "view=activity&backup", "view=activity&shared=1", "view=activity&view=ao5"])
      expect(isHistoryActivityRoute(value)).toBe(false);
  });

  it("only accepts an actual ISO local calendar day for the list handoff", () => {
    expect(historyDayFromSearch("day=2024-02-29")).toBe("2024-02-29");
    for (const value of ["day=2025-02-29", "day=2026-04-31", "day=2026-1-01", "day=2026-12-27&backup", "day=2026-12-27&day=2026-12-28", "day=foo", ""])
      expect(historyDayFromSearch(value)).toBeNull();
  });
});
