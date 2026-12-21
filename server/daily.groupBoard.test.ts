import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const daily = await vi.importActual<typeof import("./db/daily")>("./db/daily");
  const groups = await vi.importActual<typeof import("./db/groups")>("./db/groups");
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  return Object.fromEntries(
    Object.entries({ ...social, ...groups, ...daily }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
});

import { appRouter } from "./routers";
import * as db from "./db";

const mocked = vi.mocked(db);
const caller = (accountId: number | null) => appRouter.createCaller({
  cfopAccount: accountId === null ? null : { id: accountId },
  req: { headers: {}, socket: { remoteAddress: "10.0.0.1" } },
  res: { setHeader: vi.fn() },
} as unknown as TrpcContext);
const row = (accountId: number, elapsedMs: number) => ({ accountId, displayName: `P${accountId}`, avatarUrl: null, elapsedMs, penalty: "none" as const, days: 1 });

beforeEach(() => vi.clearAllMocks());

describe("daily.leaderboard theo nhóm", () => {
  it("thành viên thấy bảng xếp hạng giữa các thành viên nhóm", async () => {
    mocked.groupRole.mockResolvedValue("member");
    mocked.groupMemberIds.mockResolvedValue([1, 2, 3]);
    mocked.topDailyResults.mockResolvedValue([row(2, 8_000), row(1, 9_000)]);
    const board = await caller(1).daily.leaderboard({ eventId: "333", scope: "group", groupId: 71 });
    expect(mocked.topDailyResults).toHaveBeenCalledWith(expect.any(String), "333", 100, [1, 2, 3]);
    expect(board.top.map(item => item.rank)).toEqual([1, 2]);
    expect(board.myRank).toBe(2);
  });

  it("người ngoài nhóm hay chưa đăng nhập nhận bảng rỗng", async () => {
    mocked.groupRole.mockResolvedValue(null);
    expect((await caller(5).daily.leaderboard({ eventId: "333", scope: "group", groupId: 72 })).top).toEqual([]);
    expect((await caller(null).daily.leaderboard({ eventId: "333", scope: "group", groupId: 72 })).top).toEqual([]);
    expect(mocked.groupMemberIds).not.toHaveBeenCalled();
  });
});
