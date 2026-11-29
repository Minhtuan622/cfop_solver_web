import { describe, expect, it } from "vitest";
import { DAILY_EVENTS, dailyDateKey, dailyStreak, isDateKey, longestDailyStreak, previousDateKey, weekStartKey } from "../shared/dailyChallenge";
import { dailyScramble, seededDailyScramble } from "./services/dailyScramble";
import { dailyEffectiveMs, rankDailyResults } from "./routers/daily";

describe("thử thách hằng ngày", () => {
  it("scramble chuẩn được tạo một lần, lưu lại và mọi lần sau (kể cả máy chủ khác) dùng bản đã lưu", async () => {
    const saved = new Map<string, string>();
    let generated = 0;
    const store = {
      find: async (date: string, event: string) => saved.get(`${date}:${event}`) ?? null,
      insertIfAbsent: async (date: string, event: string, scramble: string) => {
        if (!saved.has(`${date}:${event}`)) saved.set(`${date}:${event}`, scramble);
      },
      generate: async () => `S${++generated}`,
    };
    const [a, b] = await Promise.all([dailyScramble("2030-01-01", "333", store), dailyScramble("2030-01-01", "333", store)]);
    expect(a).toBe(b);
    expect(generated).toBe(1);
    expect(await dailyScramble("2030-01-01", "333", store)).toBe(a);
    expect(generated).toBe(1);
    expect(await dailyScramble("2030-01-02", "333", store)).not.toBe(a);
  });

  it("máy chủ khác lưu trước thì bản đã lưu thắng; tạo lỗi thì dùng scramble dự phòng có hạt giống", async () => {
    const saved = new Map<string, string>([["2030-02-02:333", "TỪ-MÁY-KHÁC"]]);
    const raced = {
      find: async (date: string, event: string) => (saved.has(`${date}:${event}`) ? saved.get(`${date}:${event}`)! : null),
      insertIfAbsent: async () => undefined,
      generate: async () => "CỦA-TÔI",
    };
    expect(await dailyScramble("2030-02-02", "333", raced)).toBe("TỪ-MÁY-KHÁC");
    const broken = { find: async () => null, insertIfAbsent: async () => undefined, generate: async () => { throw new Error("cubing lỗi"); } };
    expect(await dailyScramble("2030-03-03", "333", broken)).toBe(seededDailyScramble("2030-03-03", "333"));
  });

  it("xếp hạng tuần giữ kết quả tốt nhất mỗi người, DNF cuối, đếm số lượt", () => {
    const base = { avatarUrl: null };
    const ranked = rankDailyResults([
      { ...base, accountId: 1, displayName: "A", elapsedMs: 9000, penalty: "none" as const },
      { ...base, accountId: 1, displayName: "A", elapsedMs: 8000, penalty: "+2" as const },
      { ...base, accountId: 2, displayName: "B", elapsedMs: 9500, penalty: "none" as const },
      { ...base, accountId: 3, displayName: "C", elapsedMs: 1000, penalty: "DNF" as const },
    ]);
    expect(ranked.map(row => [row.accountId, row.rank, row.days])).toEqual([[1, 1, 2], [2, 2, 1], [3, 3, 1]]);
    expect(ranked[0].elapsedMs).toBe(9000);
  });

  it("tuần bắt đầu từ thứ Hai", () => {
    expect(weekStartKey("2026-11-29")).toBe("2026-11-23"); // Chủ nhật
    expect(weekStartKey("2026-11-23")).toBe("2026-11-23"); // thứ Hai
    expect(weekStartKey("2026-11-25")).toBe("2026-11-23");
  });

  it("scramble cố định theo ngày và event, khác nhau giữa các ngày", () => {
    for (const eventId of DAILY_EVENTS) {
      expect(seededDailyScramble("2026-11-29", eventId)).toBe(seededDailyScramble("2026-11-29", eventId));
      expect(seededDailyScramble("2026-11-29", eventId)).not.toBe(seededDailyScramble("2026-11-30", eventId));
    }
    expect(seededDailyScramble("2026-11-29", "333")).not.toBe(seededDailyScramble("2026-11-29", "333oh"));
  });

  it("scramble không lặp mặt liên tiếp và có độ dài đúng", () => {
    const moves = seededDailyScramble("2026-01-01", "333").split(" ");
    expect(moves).toHaveLength(20);
    moves.slice(1).forEach((move, index) => expect(move[0]).not.toBe(moves[index][0]));
    expect(seededDailyScramble("2026-01-01", "222").split(" ")).toHaveLength(11);
    expect(seededDailyScramble("2026-01-01", "skewb")).toMatch(/^[URLB]'?( [URLB]'?)*$/);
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
