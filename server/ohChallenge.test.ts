import { describe, expect, it } from "vitest";
import { ohAverage, ohBest, ohWeekEndsAt, ohWeekStart, parseOhTime } from "../shared/ohChallenge";

describe("weekly 3x3 OH challenge", () => {
  it("reads typed times", () => {
    expect(parseOhTime("12.34")).toEqual({ elapsedMs: 12340, penalty: "none" });
    expect(parseOhTime("1:02.5")).toEqual({ elapsedMs: 62500, penalty: "none" });
    expect(parseOhTime("15,2+")).toEqual({ elapsedMs: 15200, penalty: "+2" });
    expect(parseOhTime("dnf")).toEqual({ elapsedMs: 0, penalty: "DNF" });
    expect(parseOhTime("1:75")).toBeNull();
    expect(parseOhTime("abc")).toBeNull();
    expect(parseOhTime("0")).toBeNull();
  });

  it("computes a WCA Ao5", () => {
    const at = (ms: number, penalty: "none" | "+2" | "DNF" = "none") => ({ elapsedMs: ms, penalty });
    expect(ohAverage([at(10000), at(12000), at(11000), at(9000), at(20000)])).toBe(11000);
    expect(ohAverage([at(10000), at(12000), at(11000), at(9000), at(0, "DNF")])).toBe(11000);
    expect(ohAverage([at(10000), at(0, "DNF"), at(11000), at(9000), at(0, "DNF")])).toBeNull();
    expect(ohAverage([at(10000), at(10000, "+2"), at(10000), at(10000), at(10000)])).toBe(10000);
    expect(ohBest([at(10000, "+2"), at(0, "DNF"), at(11000)])).toBe(11000);
  });

  it("weeks start Monday 00:00 Vietnam time", () => {
    expect(ohWeekStart(Date.parse("2026-12-20T16:59:00Z"))).toBe("2026-12-14");
    expect(ohWeekStart(Date.parse("2026-12-20T17:00:00Z"))).toBe("2026-12-21");
    expect(ohWeekEndsAt("2026-12-14").toISOString()).toBe("2026-12-20T17:00:00.000Z");
  });
});
