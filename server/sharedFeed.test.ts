import { describe, expect, it } from "vitest";
import { feedDayKey, parseFeedAchievement } from "../shared/feed";

describe("feed achievements", () => {
  it("reads a stored PB", () => {
    expect(parseFeedAchievement("pb", { record: "ao5", eventId: "333oh", valueMs: 15230 }))
      .toEqual({ kind: "pb", record: "ao5", eventId: "333oh", valueMs: 15230 });
  });

  it("reads a finished competition and keeps a missing score as null", () => {
    expect(parseFeedAchievement("competition", { roomName: "Lớp 12A", eventId: "333mbf", format: "bo1", rank: 1, players: 4 }))
      .toEqual({ kind: "competition", roomName: "Lớp 12A", eventId: "333mbf", format: "bo1", rank: 1, players: 4, scoreMs: null });
  });

  it("reads a streak", () => {
    expect(parseFeedAchievement("streak", { days: 30 })).toEqual({ kind: "streak", days: 30 });
  });

  it("falls back to a plain post when details are broken", () => {
    expect(parseFeedAchievement("pb", { record: "ao100", eventId: "333", valueMs: 1 })).toEqual({ kind: "text" });
    expect(parseFeedAchievement("pb", null)).toEqual({ kind: "text" });
    expect(parseFeedAchievement("streak", { days: 0 })).toEqual({ kind: "text" });
    expect(parseFeedAchievement("text", null)).toEqual({ kind: "text" });
  });

  it("groups by the Vietnamese calendar day", () => {
    expect(feedDayKey(Date.parse("2026-12-17T16:59:00Z"))).toBe("2026-12-17");
    expect(feedDayKey(Date.parse("2026-12-17T17:00:00Z"))).toBe("2026-12-18");
  });
});
