import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  const bests = await vi.importActual<typeof import("./db/personalBests")>("./db/personalBests");
  const competition = await vi.importActual<typeof import("./db/competition")>("./db/competition");
  return Object.fromEntries(
    Object.entries({ ...social, ...bests, ...competition }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
});
vi.mock("./services/notifications", () => ({ queueNotification: vi.fn() }));

import { appRouter } from "./routers";
import * as db from "./db";

const mocked = vi.mocked(db);

function caller(accountId: number | null) {
  return appRouter.createCaller({
    cfopAccount: accountId === null ? null : { id: accountId },
    req: { headers: {}, socket: { remoteAddress: `10.2.${accountId ?? 0}.1` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

const person = (id: number) => ({ id, displayName: `Người ${id}`, avatarUrl: "", wcaId: null, isPrivate: false });
const room = { id: 3, code: "ABCD12", status: "waiting" } as Awaited<ReturnType<typeof db.findCompetitionRoomByCode>>;

beforeEach(() => {
  vi.clearAllMocks();
  mocked.findSocialAccount.mockResolvedValue({ ...person(1), bio: "", province: "", messagePolicy: "friends", activityVisibility: "everyone", autoPostAchievements: true, createdAt: new Date() });
  mocked.listFriends.mockResolvedValue([person(2), person(3), person(4)]);
  mocked.accountsWithStaleBests.mockResolvedValue([]);
  mocked.isBlockedEitherWay.mockResolvedValue(false);
  mocked.areFriends.mockResolvedValue(true);
  mocked.findCompetitionRoomByCode.mockResolvedValue(room);
  mocked.findCompetitionMember.mockResolvedValue({ removedAt: null } as Awaited<ReturnType<typeof db.findCompetitionMember>>);
  mocked.roomMemberIds.mockResolvedValue(new Set());
});

describe("friends.leaderboard", () => {
  it("needs an account", async () => {
    await expect(caller(null).friends.leaderboard({ eventId: "333", type: "single" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("ranks me and my friends, shares a rank on ties and skips people without a time", async () => {
    mocked.listBestsFor.mockResolvedValue([
      { accountId: 2, singleMs: 9000, averageMs: null },
      { accountId: 1, singleMs: 10500, averageMs: 12000 },
      { accountId: 3, singleMs: 9000, averageMs: 11000 },
      { accountId: 4, singleMs: null, averageMs: null },
    ]);
    const board = await caller(1).friends.leaderboard({ eventId: "333", type: "single" });
    expect(mocked.listBestsFor).toHaveBeenCalledWith(1, [2, 3, 4, 1], "333");
    expect(board.friendCount).toBe(3);
    expect(board.rows.map(row => [row.rank, row.person.id, row.valueMs, row.isMe])).toEqual([
      [1, 2, 9000, false],
      [1, 3, 9000, false],
      [3, 1, 10500, true],
    ]);
    const average = await caller(1).friends.leaderboard({ eventId: "333", type: "average" });
    expect(average.rows.map(row => row.person.id)).toEqual([3, 1]);
  });

  it("works out bests for friends who have not synced since the feature shipped", async () => {
    mocked.accountsWithStaleBests.mockResolvedValue([{ accountId: 2, revision: 4, payload: { timer: [{ id: "a", createdAt: 1, elapsedMs: 9000, penalty: "none" }] } }]);
    mocked.getStoredBests.mockResolvedValue(new Map());
    mocked.listBestsFor.mockResolvedValue([]);
    await caller(1).friends.leaderboard({ eventId: "333", type: "single" });
    expect(mocked.replaceStoredBests).toHaveBeenCalledWith(2, new Map([["333", { single: { ms: 9000, sourceIds: ["a"] }, average: null }]]), 4);
  });
});

describe("friends.invite", () => {
  it("invites friends who are not in the room yet", async () => {
    mocked.roomMemberIds.mockResolvedValue(new Set([3]));
    mocked.areFriends.mockImplementation(async (_a, b) => b !== 4);
    const result = await caller(1).friends.invite({ code: "abcd12", accountIds: [2, 3, 4, 1, 2] });
    expect(result).toEqual({ sent: 1 });
    expect(mocked.saveRoomInvite).toHaveBeenCalledTimes(1);
    expect(mocked.saveRoomInvite).toHaveBeenCalledWith(3, 1, 2);
  });

  it("refuses people outside the room and finished rooms", async () => {
    mocked.findCompetitionMember.mockResolvedValueOnce(null);
    await expect(caller(1).friends.invite({ code: "ABCD12", accountIds: [2] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.findCompetitionRoomByCode.mockResolvedValueOnce({ ...room!, status: "finished" });
    await expect(caller(1).friends.invite({ code: "ABCD12", accountIds: [2] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("says so when nobody could be invited", async () => {
    mocked.isBlockedEitherWay.mockResolvedValue(true);
    await expect(caller(1).friends.invite({ code: "ABCD12", accountIds: [2] })).rejects.toMatchObject({ message: "Chỉ mời được bạn bè chưa ở trong phòng." });
  });
});

describe("friends.invites", () => {
  it("hides invites from people blocked either way and lets me dismiss one", async () => {
    mocked.listRoomInvites.mockResolvedValue([
      { id: 1, createdAt: new Date(), room: { code: "AAAA11", name: "Phòng A", eventId: "333", format: "ao5", status: "waiting" }, from: person(2) },
      { id: 2, createdAt: new Date(), room: { code: "BBBB22", name: "Phòng B", eventId: "333", format: "ao5", status: "waiting" }, from: person(5) },
    ]);
    mocked.isBlockedEitherWay.mockImplementation(async (_a, b) => b === 5);
    expect((await caller(1).friends.invites()).map(invite => invite.id)).toEqual([1]);
    mocked.dismissRoomInvite.mockResolvedValueOnce(false);
    await expect(caller(1).friends.dismissInvite({ inviteId: 9 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
