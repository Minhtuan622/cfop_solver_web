import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";
import { cfopAccounts } from "../../drizzle/schema";
import { createCfopAccount } from "./account";
import { getDb } from "./core";
import {
  countDailyResults,
  countWeeklyResults,
  countBeforeBucket,
  dailyRankHistogram,
  dailyRankOf,
  insertDailyResult,
  listAccountDailyResultsForDay,
  topDailyResults,
  topWeeklyResults,
  weeklyRankHistogram,
  weeklyRankOf,
} from "./daily";

// Một tuần ở năm 2099 để không đụng dữ liệu thật trong DB thử.
const WEEK = "2099-01-05";
const MONDAY = "2099-01-05";
const TUESDAY = "2099-01-06";
const EVENT = "333";

describe("countBeforeBucket", () => {
  it("đếm số người ở các ô nhỏ hơn", () => {
    const histogram = { buckets: [10, 20, 40], prefix: [0, 3, 5], total: 9 };
    expect(countBeforeBucket(histogram, 5)).toBe(0);
    expect(countBeforeBucket(histogram, 20)).toBe(3);
    expect(countBeforeBucket(histogram, 30)).toBe(5);
    expect(countBeforeBucket(histogram, 99)).toBe(9);
  });
});

describe.skipIf(!process.env.DATABASE_URL)("bảng xếp hạng daily đọc theo index", () => {
  const ids: number[] = [];
  const stamp = Date.now();

  beforeAll(async () => {
    for (const name of ["An", "Bình", "Chi", "Dũng"]) {
      const account = await createCfopAccount({ email: `daily-rank-${stamp}-${name.length}-${ids.length}@example.com`, displayName: name, passwordHash: "x" });
      ids.push(account.id);
    }
    const [an, binh, chi, dung] = ids;
    const submit = (accountId: number, dateKey: string, elapsedMs: number, penalty: "none" | "+2" | "DNF") =>
      insertDailyResult({ accountId, dateKey, weekStart: WEEK, eventId: EVENT, elapsedMs, penalty, flags: "" });
    await submit(an, MONDAY, 9_000, "none");
    await submit(binh, MONDAY, 8_000, "+2");
    await submit(chi, MONDAY, 5_000, "DNF");
    await submit(dung, MONDAY, 9_500, "none");
    await submit(chi, TUESDAY, 7_000, "none");
    await submit(binh, TUESDAY, 12_000, "none");
  });

  afterAll(async () => {
    const db = await getDb();
    if (db && ids.length) await db.delete(cfopAccounts).where(inArray(cfopAccounts.id, ids));
  });

  it("xếp hạng ngày: +2 cộng 2 giây, DNF luôn cuối", async () => {
    const [an, binh, chi, dung] = ids;
    const top = await topDailyResults(MONDAY, EVENT, 20);
    expect(top.map(row => row.accountId)).toEqual([an, dung, binh, chi]);
    expect(top[2]).toMatchObject({ elapsedMs: 8_000, penalty: "+2" });
    expect(await countDailyResults(MONDAY, EVENT)).toBe(4);
    expect(await dailyRankOf(binh, MONDAY, EVENT)).toBe(3);
    expect(await dailyRankOf(chi, MONDAY, EVENT)).toBe(4);
    expect(await dailyRankOf(chi, "2099-01-11", EVENT)).toBeNull();
  });

  it("xếp hạng tuần lấy thành tích tốt nhất và đếm số ngày", async () => {
    const [an, binh, chi, dung] = ids;
    const top = await topWeeklyResults(WEEK, "2099-01-11", EVENT, 20);
    expect(top.map(row => row.accountId)).toEqual([chi, an, dung, binh]);
    expect(top[0]).toMatchObject({ elapsedMs: 7_000, penalty: "none", days: 2 });
    expect(top[3]).toMatchObject({ elapsedMs: 8_000, penalty: "+2", days: 2 });
    expect(await countWeeklyResults(WEEK, EVENT)).toBe(4);
    expect(await weeklyRankOf(binh, WEEK, EVENT)).toBe(4);
    expect(await weeklyRankOf(an, WEEK, EVENT)).toBe(2);
  });

  it("hạng tính từ phân bố đã lưu khớp với đếm trực tiếp", async () => {
    const day = await dailyRankHistogram(MONDAY, EVENT);
    const week = await weeklyRankHistogram(WEEK, EVENT);
    expect(day.total).toBe(4);
    for (const id of ids) {
      expect(await dailyRankOf(id, MONDAY, EVENT, day)).toBe(await dailyRankOf(id, MONDAY, EVENT));
      expect(await weeklyRankOf(id, WEEK, EVENT, week)).toBe(await weeklyRankOf(id, WEEK, EVENT));
    }
  });

  it("lấy kết quả trong ngày của một tài khoản bằng một truy vấn", async () => {
    const rows = await listAccountDailyResultsForDay(ids[2], TUESDAY);
    expect(rows).toEqual([{ eventId: EVENT, elapsedMs: 7_000, penalty: "none" }]);
  });

  it("nộp trùng bị từ chối và không đổi thành tích tuần", async () => {
    await expect(
      insertDailyResult({ accountId: ids[0], dateKey: MONDAY, weekStart: WEEK, eventId: EVENT, elapsedMs: 1_000, penalty: "none", flags: "" })
    ).rejects.toThrow();
    expect(await weeklyRankOf(ids[0], WEEK, EVENT)).toBe(2);
  });
});
