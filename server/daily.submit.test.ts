import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { dailySubmitDay } from "../shared/dailyChallenge";

vi.mock("./db", async () => {
  const daily = await vi.importActual<typeof import("./db/daily")>("./db/daily");
  return Object.fromEntries(Object.entries(daily).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value]));
});
vi.mock("./services/feedAchievements", () => ({ postDailyStreak: vi.fn() }));
vi.mock("./services/dailyBeaten", () => ({ notifyFriendsBeaten: vi.fn(async () => undefined) }));

import { appRouter } from "./routers";
import * as db from "./db";

const mocked = vi.mocked(db);
const caller = () => appRouter.createCaller({
  cfopAccount: { id: 1 },
  req: { headers: {}, socket: { remoteAddress: "10.0.0.2" } },
  res: { setHeader: vi.fn() },
} as unknown as TrpcContext);
const solve = { eventId: "333" as const, elapsedMs: 12_000, penalty: "none" as const };
/** 00:05 ngày 23/12 theo giờ Việt Nam. */
const justAfterMidnight = Date.parse("2026-12-22T17:05:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: justAfterMidnight });
  mocked.findDailyResult.mockResolvedValue(null);
});
afterEach(() => vi.useRealTimers());

describe("daily.submit", () => {
  it("lượt giải ngày hôm qua nộp ngay sau nửa đêm vẫn tính cho ngày hôm qua", async () => {
    await expect(caller().daily.submit({ ...solve, dateKey: "2026-12-22" })).resolves.toEqual({ dateKey: "2026-12-22" });
    expect(mocked.insertDailyResult).toHaveBeenCalledWith(expect.objectContaining({ dateKey: "2026-12-22" }));
  });

  it("quá hạn thì không tính sang ngày mới", async () => {
    vi.setSystemTime(Date.parse("2026-12-22T18:00:00Z"));
    await expect(caller().daily.submit({ ...solve, dateKey: "2026-12-22" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocked.insertDailyResult).not.toHaveBeenCalled();
    expect(dailySubmitDay(undefined)).toBe("2026-12-23");
    expect(dailySubmitDay("2026-12-21", justAfterMidnight)).toBeNull();
  });

  it("lỗi cơ sở dữ liệu không bị báo thành đã nộp; nộp trùng thì báo đã nộp", async () => {
    mocked.insertDailyResult.mockRejectedValue(new Error("connection lost"));
    await expect(caller().daily.submit(solve)).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
    mocked.findDailyResult.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1 } as never);
    await expect(caller().daily.submit(solve)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
