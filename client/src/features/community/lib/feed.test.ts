import { describe, expect, it } from "vitest";
import { feedAchievementParts, feedRelativeTime } from "./feedFormat";
import { communityTabFromPath, communityTabHref, legacyCommunityTab } from "./communityTabs";
import { shareableRecords } from "./useShareRecords";

const t = (key: string, values: Record<string, string | number> = {}) =>
  `${key}${Object.entries(values).map(([name, value]) => ` ${name}=${value}`).join("")}`;

describe("feed formatting", () => {
  it("names the record and event of a PB with its time", () => {
    expect(feedAchievementParts({ kind: "pb", record: "single", eventId: "333", valueMs: 9840 }, "vi", t))
      .toEqual({ title: "feed.achievement.pb record=Single event=3×3×3", value: "9.84" });
  });

  it("hides the score of FMC and MBLD competitions", () => {
    const base = { kind: "competition" as const, roomName: "CLB", format: "mo3", rank: 2, players: 5, scoreMs: 30000 };
    expect(feedAchievementParts({ ...base, eventId: "333fm" }, "en", t)?.value).toBeNull();
    expect(feedAchievementParts({ ...base, eventId: "333" }, "en", t)?.value).toBe("30.00");
  });

  it("has no block for a plain post", () => {
    expect(feedAchievementParts({ kind: "text" }, "vi", t)).toBeNull();
  });

  it("says how long ago a post was written", () => {
    const now = Date.parse("2026-12-17T10:00:00Z");
    expect(feedRelativeTime(now - 5 * 60_000, "en", now)).toBe("5 minutes ago");
    expect(feedRelativeTime(now - 3 * 3_600_000, "en", now)).toBe("3 hours ago");
  });
});

describe("community tabs", () => {
  it("opens the feed for signed-in people and explore for visitors", () => {
    expect(communityTabFromPath(null, true)).toBe("feed");
    expect(communityTabFromPath(null, false)).toBe("explore");
    expect(communityTabFromPath("friends", false)).toBe("friends");
    expect(communityTabFromPath("nope", true)).toBeNull();
    expect(communityTabFromPath("feed", true)).toBeNull();
  });

  it("gives each section its own address and moves old ?tab= links", () => {
    expect(communityTabHref("feed")).toBe("/community");
    expect(communityTabHref("messages")).toBe("/community/messages");
    expect(legacyCommunityTab("?tab=groups")).toBe("groups");
    expect(legacyCommunityTab("?tab=feed")).toBeNull();
    expect(legacyCommunityTab("?tab=nope")).toBeNull();
  });
});

describe("which PBs get shared", () => {
  const records = [{ key: "single", value: 9840.4 }, { key: "ao5", value: 11000 }, { key: "ao50", value: 12000 }];

  it("shares single, ao5 and ao12 once there is enough history", () => {
    expect(shareableRecords("333", 25, records)).toEqual([
      { record: "single", eventId: "333", valueMs: 9840 },
      { record: "ao5", eventId: "333", valueMs: 11000 },
    ]);
  });

  it("skips early solves, practice drills and FMC", () => {
    expect(shareableRecords("333", 24, records)).toEqual([]);
    expect(shareableRecords("333", 100, records, true)).toEqual([]);
    expect(shareableRecords("333fm", 100, records)).toEqual([]);
  });
});

describe("kỷ lục bấm nhầm", () => {
  it("không đăng kỷ lục dưới 0.1 giây (chạm hai lần liền)", () => {
    expect(shareableRecords("333", 100, [{ key: "single", value: 40 }, { key: "ao5", value: 8_200 }])).toEqual([
      { record: "ao5", eventId: "333", valueMs: 8_200 },
    ]);
  });
});
