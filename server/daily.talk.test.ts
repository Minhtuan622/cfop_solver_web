import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const daily = await vi.importActual<typeof import("./db/daily")>("./db/daily");
  const talk = await vi.importActual<typeof import("./db/dailyTalk")>("./db/dailyTalk");
  return Object.fromEntries(Object.entries({ ...daily, ...talk }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value]));
});
vi.mock("./services/feedAchievements", () => ({ postDailyStreak: vi.fn() }));
vi.mock("./services/dailyBeaten", () => ({ notifyFriendsBeaten: vi.fn(async () => undefined) }));

import { appRouter } from "./routers";
import * as db from "./db";

const mocked = vi.mocked(db);
const caller = () => appRouter.createCaller({
  cfopAccount: { id: 1 },
  req: { headers: {}, socket: { remoteAddress: "10.0.0.3" } },
  res: { setHeader: vi.fn() },
} as unknown as TrpcContext);
const line = { id: 4, accountId: 8, content: "Cross 6 bước", createdAt: new Date(), displayName: "Lan", avatarUrl: "", elapsedMs: 11_000, penalty: "none" as const };

beforeEach(() => {
  vi.clearAllMocks();
  // 10:00 ngày 1/1/2027 theo giờ Việt Nam.
  vi.useFakeTimers({ now: Date.parse("2027-01-01T03:00:00Z") });
  mocked.findDailyResult.mockResolvedValue(null);
  mocked.countDailyTalk.mockResolvedValue(2);
  mocked.listDailyTalk.mockResolvedValue([line]);
});
afterEach(() => vi.useRealTimers());

describe("daily talk", () => {
  it("chưa nộp thì chỉ biết số câu, không đọc và không viết được", async () => {
    await expect(caller().daily.talk({ eventId: "333" })).resolves.toEqual({ dateKey: "2027-01-01", locked: true, total: 2, comments: [] });
    expect(mocked.listDailyTalk).not.toHaveBeenCalled();
    await expect(caller().daily.talkSend({ eventId: "333", content: "cross của mình" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.insertDailyTalk).not.toHaveBeenCalled();
  });

  it("nộp rồi thì đọc và viết vào đúng ngày, đúng nội dung", async () => {
    mocked.findDailyResult.mockResolvedValue({ id: 1 } as never);
    const talk = await caller().daily.talk({ eventId: "333" });
    expect(talk.locked).toBe(false);
    expect(talk.comments).toEqual([{ ...line, mine: false }]);
    await caller().daily.talkSend({ eventId: "333", content: "  F2L slot trước  " });
    expect(mocked.insertDailyTalk).toHaveBeenCalledWith({ accountId: 1, dateKey: "2027-01-01", eventId: "333", content: "F2L slot trước" });
    expect(mocked.findDailyResult).toHaveBeenLastCalledWith(1, "2027-01-01", "333");
  });

  it("xoá chỉ đi theo tài khoản của mình", async () => {
    await caller().daily.talkRemove({ id: 4 });
    expect(mocked.deleteDailyTalk).toHaveBeenCalledWith(1, 4);
  });
});
