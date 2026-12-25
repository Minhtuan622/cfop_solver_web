import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async importOriginal => {
  const actual = await importOriginal<typeof import("./db")>();
  return Object.fromEntries(Object.entries(actual).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value]));
});

import { appRouter } from "./routers";
import * as db from "./db";
import { closeFinishedAwardMonths, improvements, resetClosedAwardMonths, topScorers } from "./services/awards";
import { awardMonth, finishedAwardMonths, monthEndsAt, monthStartsAt, previousMonth } from "../shared/awards";

const mocked = vi.mocked(db);
/** 20/12/2026 12:00 giờ Việt Nam. */
const NOW = new Date("2026-12-20T05:00:00Z");

function caller(accountId: number | null) {
  return appRouter.createCaller({
    cfopAccount: accountId === null ? null : { id: accountId },
    req: { headers: {}, socket: { remoteAddress: "10.0.0.1" } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

const old = { createdAt: new Date("2026-01-01T00:00:00Z"), lockedAt: null, activityVisibility: "everyone" };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  resetClosedAwardMonths();
  mocked.awardAccount.mockResolvedValue(old);
  mocked.isBlockedEitherWay.mockResolvedValue(false);
  mocked.closedAwardSeasons.mockResolvedValue(new Set());
  mocked.fastestDailySingles.mockResolvedValue([]);
  mocked.dailyDaysPlayed.mockResolvedValue([]);
  mocked.dailyMeans.mockResolvedValue([]);
  mocked.roomWinCounts.mockResolvedValue([]);
  mocked.mostReactedPosts.mockResolvedValue([]);
  mocked.awardVoteTally.mockResolvedValue([]);
});

describe("mùa giải Cubing Awards", () => {
  it("tính tháng theo giờ Việt Nam", () => {
    expect(awardMonth(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01");
    expect(previousMonth("2027-01")).toBe("2026-12");
    expect(monthStartsAt("2027-01")).toBe(Date.parse("2026-12-31T17:00:00Z"));
    expect(monthEndsAt("2026-12")).toBe(monthStartsAt("2027-01"));
  });

  it("chỉ chốt tháng đã qua 15 phút", () => {
    expect(finishedAwardMonths(Date.parse("2026-12-31T17:10:00Z"))).toEqual([]);
    expect(finishedAwardMonths(Date.parse("2026-12-31T17:15:00Z"))).toEqual(["2026-12"]);
  });

  it("người bằng điểm cùng nhận, dưới mức tối thiểu thì không ai nhận", () => {
    const rows = [{ accountId: 1, value: 7 }, { accountId: 2, value: 7 }, { accountId: 3, value: 6 }];
    expect(topScorers(rows, 5).map(row => row.accountId)).toEqual([1, 2]);
    expect(topScorers(rows, 8)).toEqual([]);
  });

  it("tiến bộ tính bằng phần vạn và bỏ người chậm đi", () => {
    expect(
      improvements(
        [{ accountId: 1, value: 9_000 }, { accountId: 2, value: 12_000 }, { accountId: 3, value: 8_000 }],
        [{ accountId: 1, value: 10_000 }, { accountId: 2, value: 11_000 }]
      )
    ).toEqual([{ accountId: 1, value: 1_000 }]);
  });

  it("chốt tháng một lần, giải bình chọn cần ít nhất 2 phiếu", async () => {
    mocked.fastestDailySingles.mockImplementation(async (_from, _to, eventId) => (eventId === "333" ? [{ accountId: 4, value: 8_000 }] : []));
    mocked.awardVoteTally.mockResolvedValue([
      { category: "inspire", accountId: 5, value: 2 },
      { category: "helper", accountId: 6, value: 1 },
    ]);
    const january = Date.parse("2027-01-02T00:00:00Z");
    await closeFinishedAwardMonths(january);
    await closeFinishedAwardMonths(january);
    expect(mocked.saveAwardSeason).toHaveBeenCalledTimes(1);
    expect(mocked.saveAwardSeason).toHaveBeenCalledWith("2026-12", [
      { category: "fastest333", accountId: 4, value: 8_000, postId: null },
      { category: "inspire", accountId: 5, value: 2 },
    ]);
  });
});

describe("awards router", () => {
  it("ghi phiếu cho tháng đang diễn ra", async () => {
    await caller(1).awards.vote({ category: "helper", nomineeId: 2 });
    expect(mocked.saveAwardVote).toHaveBeenCalledWith({ month: "2026-12", category: "helper", voterId: 1, nomineeId: 2 });
  });

  it("không cho tự bầu, người ẩn hoạt động hay người đã chặn", async () => {
    await expect(caller(1).awards.vote({ category: "helper", nomineeId: 1 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.awardAccount.mockResolvedValue({ ...old, activityVisibility: "nobody" });
    await expect(caller(1).awards.vote({ category: "helper", nomineeId: 2 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.awardAccount.mockResolvedValue(old);
    mocked.isBlockedEitherWay.mockResolvedValue(true);
    await expect(caller(1).awards.vote({ category: "helper", nomineeId: 2 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.saveAwardVote).not.toHaveBeenCalled();
  });

  it("tài khoản vừa tạo chưa bỏ phiếu được, tân binh phải mới tham gia", async () => {
    mocked.awardAccount.mockImplementation(async id => (id === 1 ? { ...old, createdAt: new Date("2026-12-19T00:00:00Z") } : old));
    await expect(caller(1).awards.vote({ category: "inspire", nomineeId: 2 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.awardAccount.mockResolvedValue(old);
    await expect(caller(3).awards.vote({ category: "newcomer", nomineeId: 2 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("không lộ số phiếu trong mùa đang diễn ra", async () => {
    mocked.awardVoteTally.mockResolvedValue([
      { category: "inspire", accountId: 2, value: 9 },
      { category: "inspire", accountId: 3, value: 1 },
    ]);
    mocked.awardPeople.mockResolvedValue(new Map([
      [2, { displayName: "Vinh", avatarUrl: "" }],
      [3, { displayName: "An", avatarUrl: "" }],
    ]));
    const result = await caller(null).awards.current();
    const inspire = result.votes.find(entry => entry.category === "inspire")!;
    expect(inspire.nominees).toEqual([
      { accountId: 3, displayName: "An", avatarUrl: "" },
      { accountId: 2, displayName: "Vinh", avatarUrl: "" },
    ]);
    expect(result.canVote).toBe("signin");
  });
});
