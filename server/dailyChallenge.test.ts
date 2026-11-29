import { describe, expect, it } from "vitest";
import { DAILY_EVENTS, dailyDateKey, dailyStreak, isDateKey, longestDailyStreak, previousDateKey } from "../shared/dailyChallenge";
import { dailyScramble } from "./services/dailyScramble";
import { dailyEffectiveMs } from "./routers/daily";

describe("thử thách hằng ngày", () => {
  it("scramble cố định theo ngày và event, khác nhau giữa các ngày", () => {
    for (const eventId of DAILY_EVENTS) {
      expect(dailyScramble("2026-11-29", eventId)).toBe(dailyScramble("2026-11-29", eventId));
      expect(dailyScramble("2026-11-29", eventId)).not.toBe(dailyScramble("2026-11-30", eventId));
    }
    expect(dailyScramble("2026-11-29", "333")).not.toBe(dailyScramble("2026-11-29", "333oh"));
  });

  it("scramble không lặp mặt liên tiếp và có độ dài đúng", () => {
    const moves = dailyScramble("2026-01-01", "333").split(" ");
    expect(moves).toHaveLength(20);
    moves.slice(1).forEach((move, index) => expect(move[0]).not.toBe(moves[index][0]));
    expect(dailyScramble("2026-01-01", "222").split(" ")).toHaveLength(11);
    expect(dailyScramble("2026-01-01", "skewb")).toMatch(/^[URLB]'?( [URLB]'?)*$/);
  });

  it("ngày giờ Việt Nam và chuỗi ngày liên tiếp", () => {
    expect(dailyDateKey(Date.parse("2026-11-29T16:59:59Z"))).toBe("2026-11-29");
    expect(dailyDateKey(Date.parse("2026-11-29T17:00:00Z"))).toBe("2026-11-30");
    expect(previousDateKey("2026-03-01")).toBe("2026-02-28");
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(dailyStreak(["2026-11-27", "2026-11-28", "2026-11-29"], "2026-11-29")).toBe(3);
    expect(dailyStreak(["2026-11-27", "2026-11-28"], "2026-11-29")).toBe(2);
    expect(dailyStreak(["2026-11-25"], "2026-11-29")).toBe(0);
    expect(longestDailyStreak(["2026-11-01", "2026-11-02", "2026-11-05", "2026-11-06", "2026-11-07"])).toBe(3);
  });

  it("xếp hạng đặt DNF cuối và cộng +2", () => {
    expect(dailyEffectiveMs({ elapsedMs: 9_000, penalty: "+2" })).toBe(11_000);
    expect(dailyEffectiveMs({ elapsedMs: 1, penalty: "DNF" })).toBe(Number.POSITIVE_INFINITY);
  });
});
