import { describe, expect, it } from "vitest";
import { isRunningOn, ongoingQueryWindow } from "@shared/wcaOngoing";

describe("ongoing competitions", () => {
  it("queries a wide window so multi-day competitions are not missed", () => {
    expect(ongoingQueryWindow("2026-12-11")).toEqual({ start: "2026-11-27", end: "2026-12-25" });
    expect(ongoingQueryWindow("2026-01-05").start).toBe("2025-12-22");
  });

  it("keeps only competitions whose dates include today", () => {
    const today = "2026-12-11";
    expect(isRunningOn({ startDate: "2026-12-10", endDate: "2026-12-12" }, today)).toBe(true);
    expect(isRunningOn({ startDate: "2026-12-11", endDate: "2026-12-11" }, today)).toBe(true);
    expect(isRunningOn({ startDate: "2026-12-12", endDate: "2026-12-13" }, today)).toBe(false);
    expect(isRunningOn({ startDate: "2026-12-08", endDate: "2026-12-10" }, today)).toBe(false);
  });
});
