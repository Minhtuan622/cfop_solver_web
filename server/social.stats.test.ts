import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  const daily = await vi.importActual<typeof import("./db/daily")>("./db/daily");
  const bests = await vi.importActual<typeof import("./db/personalBests")>("./db/personalBests");
  return Object.fromEntries(
    Object.entries({ ...daily, ...bests, ...social }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
});

import { appRouter } from "./routers";
import * as db from "./db";
import { NO_RELATION } from "./db/social";

const mocked = vi.mocked(db);

function caller(accountId: number | null) {
  return appRouter.createCaller({
    cfopAccount: accountId === null ? null : { id: accountId },
    req: { headers: {}, socket: { remoteAddress: "10.0.0.1" } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

function account(id: number, extra: Record<string, unknown> = {}) {
  return { id, displayName: `Người ${id}`, avatarUrl: "", wcaId: null, isPrivate: false, bio: "", province: null, messagePolicy: "friends" as const, activityVisibility: "everyone" as const, createdAt: new Date("2026-01-01T00:00:00Z"), ...extra };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.relationBetween.mockResolvedValue(NO_RELATION);
  mocked.accountsWithStaleBests.mockResolvedValue([]);
  mocked.getStoredBests.mockResolvedValue(new Map([
    ["333", { single: { ms: 8_120, sourceIds: ["a"] }, average: { ms: 10_400, sourceIds: ["a", "b", "c", "d", "e"] } }],
    ["222", { single: { ms: 2_300, sourceIds: ["f"] }, average: null }],
  ]) as never);
  mocked.listAccountDailyResults.mockResolvedValue([{ dateKey: "2020-01-02", eventId: "333", elapsedMs: 9000, penalty: "none" }, { dateKey: "2020-01-01", eventId: "333", elapsedMs: 9000, penalty: "none" }] as never);
});

describe("social.stats", () => {
  it("trả kỷ lục theo thứ tự nội dung và số ngày Thử thách ngày", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(101));
    const stats = await caller(null).social.stats({ accountId: 101 });
    expect(stats?.bests.map(row => row.eventId)).toEqual(["333", "222"]);
    expect(stats?.bests[0]).toEqual({ eventId: "333", singleMs: 8_120, averageMs: 10_400 });
    expect(stats?.daily).toMatchObject({ totalDays: 2, bestStreak: 2 });
  });

  it("chỉ bạn bè thấy khi để chế độ bạn bè", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(102, { activityVisibility: "friends" }));
    expect(await caller(9).social.stats({ accountId: 102 })).toBeNull();
    mocked.relationBetween.mockResolvedValue({ ...NO_RELATION, friend: true });
    expect(await caller(9).social.stats({ accountId: 102 })).not.toBeNull();
  });

  it("tắt thì chỉ chính mình thấy", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(103, { activityVisibility: "nobody" }));
    mocked.relationBetween.mockResolvedValue({ ...NO_RELATION, friend: true });
    expect(await caller(9).social.stats({ accountId: 103 })).toBeNull();
    expect(await caller(103).social.stats({ accountId: 103 })).not.toBeNull();
  });

  it("tài khoản riêng tư hay bị chặn thì không thấy", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(104, { isPrivate: true }));
    expect(await caller(9).social.stats({ accountId: 104 })).toBeNull();
    mocked.findSocialAccount.mockResolvedValue(account(105));
    mocked.relationBetween.mockResolvedValue({ ...NO_RELATION, blockedByThem: true });
    expect(await caller(9).social.stats({ accountId: 105 })).toBeNull();
  });
});
