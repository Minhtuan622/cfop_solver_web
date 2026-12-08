import { describe, expect, it } from "vitest";
import { buildComparison, headToHead } from "./services/wca/compare";
import type { WcaPersonResultPayload, WcaProfile } from "./services/wca/types";

const row = (competition_id: string, event_id: string, round_type_id: string, pos: number | null): WcaPersonResultPayload => ({
  id: Math.random(),
  competition_id,
  event_id,
  round_type_id,
  pos,
});

const profile = (wcaId: string, single: number, average: number | null, extra: string[] = []): WcaProfile => ({
  wcaId,
  name: wcaId,
  countryName: "Vietnam",
  countryIso2: "VN",
  avatarUrl: null,
  profileUrl: "x",
  competitionCount: 3,
  totalSolves: 10,
  medals: { gold: 0, silver: 0, bronze: 0, total: 0 },
  records: { national: 0, continental: 0, world: 0, total: 0 },
  personalRecords: [
    { eventId: "333", singleCentiseconds: single, averageCentiseconds: average, singleRanks: { world: 1, continental: 1, country: 1 }, averageRanks: { world: 1, continental: 1, country: 1 } },
    ...extra.map(eventId => ({ eventId, singleCentiseconds: 900, averageCentiseconds: null, singleRanks: { world: 1, continental: 1, country: 1 }, averageRanks: { world: null, continental: null, country: null } })),
  ],
});

describe("headToHead", () => {
  it("counts only rounds both people finished with a position", () => {
    const result = headToHead(
      [row("C1", "333", "1", 5), row("C1", "333", "f", 2), row("C2", "333", "f", 7), row("C3", "444", "f", 1), row("C4", "333", "f", null)],
      [row("C1", "333", "1", 9), row("C1", "333", "f", 2), row("C2", "333", "f", 3), row("C3", "555", "f", 1), row("C4", "333", "f", 1)]
    );
    expect(result).toMatchObject({ rounds: 3, aWins: 1, bWins: 1, ties: 1, competitions: 2 });
    expect(result.byEvent).toEqual([{ eventId: "333", rounds: 3, aWins: 1, bWins: 1 }]);
  });
  it("returns zeros when they never met", () => {
    expect(headToHead([row("C1", "333", "f", 1)], [row("C2", "333", "f", 1)])).toMatchObject({ rounds: 0, aWins: 0, bWins: 0, byEvent: [], recent: [] });
  });
});

describe("buildComparison", () => {
  it("keeps only events both people have and nulls missing values", () => {
    const result = buildComparison(profile("2016AAAA01", 700, 900, ["444"]), profile("2018BBBB01", 800, null), [], []);
    expect(result.events.map(event => event.eventId)).toEqual(["333"]);
    expect(result.events[0]).toMatchObject({ single: { a: 700, b: 800 }, average: { a: 900, b: null } });
  });
});
