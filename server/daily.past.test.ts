import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const daily = await vi.importActual<typeof import("./db/daily")>("./db/daily");
  return Object.fromEntries(Object.entries(daily).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value]));
});

import { appRouter } from "./routers";
import * as db from "./db";
import { dailyDateKey, msUntilNextDailyDay, pastDateKeys } from "../shared/dailyChallenge";

const mocked = vi.mocked(db);
const caller = appRouter.createCaller({
  cfopAccount: null,
  req: { headers: {}, socket: { remoteAddress: "10.0.0.2" } },
  res: { setHeader: vi.fn() },
} as unknown as TrpcContext);

beforeEach(() => vi.clearAllMocks());

describe("xem lại ngày trước của Thử thách ngày", () => {
  it("7 ngày trước, mới nhất trước", () => {
    expect(pastDateKeys("2026-03-02", 3)).toEqual(["2026-03-01", "2026-02-28", "2026-02-27"]);
    expect(pastDateKeys("2026-12-21")).toHaveLength(7);
  });

  it("đếm ngược tới nửa đêm giờ Việt Nam", () => {
    // 23:59:00 giờ Việt Nam là 16:59:00 UTC.
    expect(msUntilNextDailyDay(Date.UTC(2026, 11, 21, 16, 59, 0))).toBe(60_000);
    // Đúng nửa đêm thì còn trọn một ngày.
    expect(msUntilNextDailyDay(Date.UTC(2026, 11, 21, 17, 0, 0))).toBe(86_400_000);
  });

  it("trả scramble của ngày đã qua mà không tạo mới", async () => {
    const yesterday = pastDateKeys(dailyDateKey())[0];
    mocked.findDailyScramble.mockResolvedValue("R U R' U'");
    expect(await caller.daily.pastScramble({ eventId: "333", dateKey: yesterday })).toEqual({ dateKey: yesterday, scramble: "R U R' U'" });
    expect(mocked.insertDailyScrambleIfAbsent).not.toHaveBeenCalled();
  });

  it("không lộ scramble hôm nay, ngày mai hay ngày quá xa", async () => {
    const today = dailyDateKey();
    const tooOld = pastDateKeys(today, 10)[9];
    for (const dateKey of [today, "2099-01-01", tooOld]) {
      expect((await caller.daily.pastScramble({ eventId: "222", dateKey })).scramble).toBeNull();
    }
    expect(mocked.findDailyScramble).not.toHaveBeenCalled();
  });
});
