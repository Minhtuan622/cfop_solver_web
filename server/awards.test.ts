import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async importOriginal => {
  const actual = await importOriginal<typeof import("./db")>();
  return Object.fromEntries(Object.entries(actual).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value]));
});

import { appRouter } from "./routers";
import { queueNotification } from "./services/notifications";
import * as db from "./db";
import { closeFinishedAwardYears, improvements, resetClosedAwardYears, topScorers, voterBadges } from "./services/awards";
import { awardYear, currentAwardYear, finishedAwardYears, votingOpen, votingOpensAt } from "../shared/awards";

vi.mock("./services/notifications", async importOriginal => ({ ...(await importOriginal<typeof import("./services/notifications")>()), queueNotification: vi.fn() }));

const mocked = vi.mocked(db);
/** 3/1/2027 12:00 giờ Việt Nam: đang bầu chọn mùa 2026. */
const VOTING = new Date("2027-01-03T05:00:00Z");

function caller(accountId: number | null) {
  return appRouter.createCaller({
    cfopAccount: accountId === null ? null : { id: accountId },
    req: { headers: {}, socket: { remoteAddress: "10.0.0.1" } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

const old = { createdAt: new Date("2026-01-01T00:00:00Z"), lockedAt: null, activityVisibility: "everyone", wcaVerifiedAt: null };
const nominee = { id: 7, year: 2026, category: "cuber", name: "An", note: "", url: "", createdAt: new Date() };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(VOTING);
  vi.clearAllMocks();
  resetClosedAwardYears();
  mocked.awardAccount.mockResolvedValue(old);
  mocked.findAwardNominee.mockResolvedValue(nominee);
  mocked.closedAwardSeasons.mockResolvedValue(new Set());
  mocked.fastestDailySingles.mockResolvedValue([]);
  mocked.dailyDaysPlayed.mockResolvedValue([]);
  mocked.dailyFirstAndLastMeans.mockResolvedValue([]);
  mocked.roomWinCounts.mockResolvedValue([]);
  mocked.mostReactedPosts.mockResolvedValue([]);
  mocked.awardVoteTally.mockResolvedValue([]);
  mocked.awardPeople.mockResolvedValue(new Map());
  mocked.listAwardNominees.mockResolvedValue([]);
  mocked.accountAwardVotes.mockResolvedValue([]);
  mocked.accountAwards.mockResolvedValue([]);
  mocked.accountVoteHistory.mockResolvedValue([]);
  mocked.hasLinkedSignIn.mockResolvedValue(true);
  mocked.accountDailyDays.mockResolvedValue(0);
  mocked.listAwardWinners.mockResolvedValue([]);
});

describe("mùa giải Cubing Awards", () => {
  it("tính năm theo giờ Việt Nam và giữ mùa cũ tới khi đóng bầu chọn", () => {
    expect(awardYear(new Date("2026-12-31T17:00:00Z"))).toBe(2027);
    expect(currentAwardYear(Date.parse("2026-12-26T00:00:00Z"))).toBe(2026);
    expect(currentAwardYear(VOTING.getTime())).toBe(2026);
    expect(currentAwardYear(Date.parse("2027-01-16T00:00:00Z"))).toBe(2027);
  });

  it("bầu chọn mở từ 1/1 tới hết 15/1", () => {
    expect(votingOpensAt(2026)).toBe(Date.parse("2026-12-31T17:00:00Z"));
    expect(votingOpen(2026, Date.parse("2026-12-31T16:59:00Z"))).toBe(false);
    expect(votingOpen(2026, Date.parse("2027-01-15T16:59:00Z"))).toBe(true);
    expect(votingOpen(2026, Date.parse("2027-01-15T17:00:00Z"))).toBe(false);
    expect(finishedAwardYears(Date.parse("2027-01-15T17:00:00Z"))).toEqual([2026]);
  });

  it("người bằng điểm cùng nhận, dưới mức tối thiểu thì không ai nhận", () => {
    const rows = [{ accountId: 1, value: 7 }, { accountId: 2, value: 7 }, { accountId: 3, value: 6 }];
    expect(topScorers(rows, 5).map(row => row.accountId)).toEqual([1, 2]);
    expect(topScorers(rows, 8)).toEqual([]);
  });

  it("tiến bộ tính bằng phần vạn và bỏ người chậm đi", () => {
    expect(improvements([{ accountId: 1, first: 10_000, last: 9_000 }, { accountId: 2, first: 11_000, last: 12_000 }])).toEqual([
      { accountId: 1, value: 1_000 },
    ]);
  });

  it("chốt năm một lần, giải bầu chọn cần ít nhất 2 phiếu", async () => {
    mocked.fastestDailySingles.mockResolvedValue([{ accountId: 4, eventId: "333", value: 8_000 }]);
    mocked.awardVoteTally.mockResolvedValue([
      { category: "cuber", name: "An", value: 2 },
      { category: "creator", name: "Bình", value: 1 },
    ]);
    const after = Date.parse("2027-01-20T00:00:00Z");
    await closeFinishedAwardYears(after);
    await closeFinishedAwardYears(after);
    expect(mocked.saveAwardSeason).toHaveBeenCalledTimes(1);
    expect(mocked.saveAwardSeason).toHaveBeenCalledWith(2026, [
      { category: "fastest333", accountId: 4, value: 8_000, postId: null },
      { category: "cuber", name: "An", value: 2 },
    ]);
  });
});

describe("phần thưởng", () => {
  const after = Date.parse("2027-01-20T00:00:00Z");

  it("báo mỗi người thắng một lần, chỉ khi chính lần này chốt được", async () => {
    mocked.fastestDailySingles.mockResolvedValue([{ accountId: 4, eventId: "333", value: 8_000 }, { accountId: 4, eventId: "222", value: 2_000 }]);
    mocked.saveAwardSeason.mockResolvedValue(true);
    await closeFinishedAwardYears(after);
    expect(queueNotification).toHaveBeenCalledTimes(1);
    expect(queueNotification).toHaveBeenCalledWith({ kind: "award", actorId: 4, recipients: [4], refId: 2026, snippet: "Cubing Awards 2026" });

    vi.mocked(queueNotification).mockClear();
    resetClosedAwardYears();
    mocked.saveAwardSeason.mockResolvedValue(false);
    await closeFinishedAwardYears(after);
    expect(queueNotification).not.toHaveBeenCalled();
  });

  it("huy hiệu người bầu chỉ tính mùa đã chốt, bầu trúng phải đúng hạng mục", () => {
    const votes = [{ year: 2026, category: "cuber", name: "An" }, { year: 2026, category: "creator", name: "Bình" }, { year: 2027, category: "cuber", name: "An" }];
    expect(voterBadges(votes, [{ year: 2026, category: "cuber", name: "An" }], new Set([2026]))).toEqual([
      { year: 2026, category: "oracle" },
      { year: 2026, category: "voter" },
    ]);
    expect(voterBadges(votes, [{ year: 2026, category: "moment", name: "An" }], new Set([2026]))).toEqual([{ year: 2026, category: "voter" }]);
    expect(voterBadges(votes, [], new Set())).toEqual([]);
  });
});

describe("awards router", () => {
  it("phải liên kết đăng nhập, WCA hoặc đủ ngày Thử thách ngày mới bỏ phiếu được", async () => {
    mocked.hasLinkedSignIn.mockResolvedValue(false);
    mocked.accountDailyDays.mockResolvedValue(2);
    await expect(caller(1).awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await caller(1).awards.current()).canVote).toBe("unverified");
    expect(mocked.saveAwardVote).not.toHaveBeenCalled();
    mocked.accountDailyDays.mockResolvedValue(3);
    await caller(1).awards.vote({ category: "cuber", nomineeId: 7 });
    mocked.accountDailyDays.mockResolvedValue(0);
    mocked.awardAccount.mockResolvedValue({ ...old, wcaVerifiedAt: new Date("2026-06-01T00:00:00Z") });
    await caller(1).awards.vote({ category: "cuber", nomineeId: 7 });
    expect(mocked.saveAwardVote).toHaveBeenCalledTimes(2);
  });

  it("cho tài khoản WCA đã xác minh bỏ phiếu ngay khi tạo, không cần liên kết khác hay chơi thử thách", async () => {
    mocked.hasLinkedSignIn.mockResolvedValue(false);
    mocked.accountDailyDays.mockResolvedValue(0);
    // The freshly read server row, not the session's account claims, is authoritative.
    mocked.awardAccount.mockResolvedValue({ ...old, createdAt: VOTING, wcaVerifiedAt: VOTING });
    const voter = caller(1);
    expect((await voter.awards.current()).canVote).toBe("yes");
    await expect(voter.awards.vote({ category: "cuber", nomineeId: 7 })).resolves.toEqual({ ok: true });
    expect(mocked.hasLinkedSignIn).not.toHaveBeenCalled();
    expect(mocked.accountDailyDays).not.toHaveBeenCalled();
    expect(mocked.saveAwardVote).toHaveBeenCalledWith({ year: 2026, category: "cuber", voterId: 1, nomineeId: 7 });
    // A subsequent unlink clears verification; the old session cannot exempt the account.
    mocked.awardAccount.mockResolvedValue({ ...old, createdAt: VOTING });
    expect((await voter.awards.current()).canVote).toBe("tooNew");
    await expect(voter.awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.saveAwardVote).toHaveBeenCalledTimes(1);
  });

  it.each(["Google/Facebook", "Daily challenge", "legacy WCA ID"])("giữ giới hạn tuổi tài khoản không xác minh WCA: %s", async provider => {
    mocked.hasLinkedSignIn.mockResolvedValue(provider === "Google/Facebook");
    mocked.accountDailyDays.mockResolvedValue(provider === "Daily challenge" ? 3 : 0);
    const account = { ...old, createdAt: VOTING, wcaId: provider === "legacy WCA ID" ? "2026TEST01" : null };
    mocked.awardAccount.mockResolvedValue(account);
    const voter = caller(1);
    expect((await voter.awards.current()).canVote).toBe("tooNew");
    await expect(voter.awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.saveAwardVote).not.toHaveBeenCalled();
    mocked.awardAccount.mockResolvedValue({ ...account, createdAt: old.createdAt });
    const canVote = provider === "legacy WCA ID" ? "unverified" : "yes";
    expect((await voter.awards.current()).canVote).toBe(canVote);
    if (canVote === "yes") await expect(voter.awards.vote({ category: "cuber", nomineeId: 7 })).resolves.toEqual({ ok: true });
    else await expect(voter.awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("WCA không bỏ qua kiểm duyệt, đề cử hợp lệ hay thời gian bỏ phiếu", async () => {
    mocked.awardAccount.mockResolvedValue({ ...old, createdAt: VOTING, wcaVerifiedAt: VOTING, lockedAt: VOTING });
    const voter = caller(1);
    expect((await voter.awards.current()).canVote).not.toBe("yes");
    await expect(voter.awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.awardAccount.mockResolvedValue({ ...old, createdAt: VOTING, wcaVerifiedAt: VOTING });
    await expect(voter.awards.vote({ category: "creator", nomineeId: 7 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    vi.setSystemTime(new Date("2026-12-31T16:59:59Z"));
    expect((await voter.awards.current()).canVote).toBe("notOpen");
    await expect(voter.awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    vi.setSystemTime(new Date("2027-01-15T17:00:00Z"));
    expect((await voter.awards.current()).canVote).toBe("notOpen");
    await expect(voter.awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.saveAwardVote).not.toHaveBeenCalled();
  });

  it("ghi phiếu cho mùa đang bầu", async () => {
    await caller(1).awards.vote({ category: "cuber", nomineeId: 7 });
    expect(mocked.saveAwardVote).toHaveBeenCalledWith({ year: 2026, category: "cuber", voterId: 1, nomineeId: 7 });
  });

  it("không cho bầu sai hạng mục, khi chưa mở hay khi tài khoản còn mới", async () => {
    await expect(caller(1).awards.vote({ category: "creator", nomineeId: 7 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.awardAccount.mockResolvedValue({ ...old, createdAt: new Date("2027-01-02T00:00:00Z") });
    await expect(caller(1).awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    vi.setSystemTime(new Date("2026-12-26T00:00:00Z"));
    await expect(caller(1).awards.vote({ category: "cuber", nomineeId: 7 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.saveAwardVote).not.toHaveBeenCalled();
  });

  it("chỉ quản trị viên thêm được đề cử", async () => {
    await expect(caller(null).awards.addNominee({ category: "cuber", name: "An" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocked.insertAwardNominee).not.toHaveBeenCalled();
  });

  it("trả đề cử theo hạng mục, không kèm số phiếu", async () => {
    mocked.listAwardNominees.mockResolvedValue([{ id: 7, category: "cuber", name: "An", note: "Vô địch", url: "" }]);
    const result = await caller(null).awards.current();
    expect(result.year).toBe(2026);
    expect(result.canVote).toBe("signin");
    expect(result.votes.find(entry => entry.category === "cuber")).toEqual({
      category: "cuber",
      nominees: [{ id: 7, name: "An", note: "Vô địch", url: "" }],
      mine: null,
    });
    expect(mocked.awardVoteTally).not.toHaveBeenCalled();
  });
});
