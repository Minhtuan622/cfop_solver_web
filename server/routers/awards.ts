import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  DATA_AWARDS,
  MIN_VOTER_AGE_DAYS,
  NEWCOMER_MAX_DAYS,
  VOTE_AWARDS,
  accountAgeDays,
  awardMonth,
  monthEndsAt,
  type DataAward,
} from "../../shared/awards";
import {
  accountAwardVotes,
  accountAwards,
  awardAccount,
  awardPeople,
  awardVoteTally,
  deleteAwardVote,
  isBlockedEitherWay,
  listAwardWinners,
  saveAwardVote,
  type AwardScore,
} from "../db";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { TtlCache } from "../infrastructure/cache";
import { closeFinishedAwardMonths, dataAwardLeaders } from "../services/awards";

const categoryInput = z.enum(VOTE_AWARDS);
/** Số người được đề cử hiện ở mỗi hạng mục. */
const NOMINEE_LIMIT = 12;
/** Bảng vinh danh hiện các tháng trong khoảng này. */
const HALL_MONTHS = 12;

/** Số người đứng đầu tính từ nhiều bảng lớn nên giữ 5 phút cho mọi người cùng dùng. */
const leaderCache = new TtlCache<Record<DataAward, AwardScore[]>>({ ttlMs: 5 * 60_000, maxEntries: 4 });

const NOT_FOUND = "Không tìm thấy người dùng này.";
const BLOCKED = "Bạn không thể tương tác với tài khoản này.";
const SELF = "Bạn không thể làm việc này với chính mình.";
const TOO_NEW = "Tài khoản cần tạo được vài ngày mới bỏ phiếu được.";
const NOT_NEWCOMER = "Giải này chỉ dành cho thành viên mới.";

const voteAction = rateLimitMiddleware("social", () => "");

export const awardsRouter = router({
  /** Mùa giải đang diễn ra: người đang dẫn đầu, người được đề cử và phiếu của mình. Số phiếu giữ kín tới hết tháng. */
  current: publicProcedure.query(async ({ ctx }) => {
    await closeFinishedAwardMonths();
    const month = awardMonth();
    const viewerId = ctx.cfopAccount?.id ?? null;
    const [leaders, tally, mine, viewer] = await Promise.all([
      leaderCache.getOrSet(month, () => dataAwardLeaders(month)),
      awardVoteTally(month),
      viewerId === null ? Promise.resolve([]) : accountAwardVotes(month, viewerId),
      viewerId === null ? Promise.resolve(null) : awardAccount(viewerId),
    ]);
    const nominated = VOTE_AWARDS.map(category => ({
      category,
      ids: tally.filter(row => row.category === category).slice(0, NOMINEE_LIMIT).map(row => row.accountId),
      mine: mine.find(row => row.category === category)?.nomineeId ?? null,
    }));
    const people = await awardPeople([
      ...Object.values(leaders).flat().map(row => row.accountId),
      ...nominated.flatMap(entry => (entry.mine === null ? entry.ids : [...entry.ids, entry.mine])),
    ]);
    const person = (accountId: number) => {
      const found = people.get(accountId);
      return found ? { accountId, ...found } : null;
    };
    const canVote = !viewer ? ("signin" as const) : accountAgeDays(viewer.createdAt, Date.now()) < MIN_VOTER_AGE_DAYS ? ("tooNew" as const) : ("yes" as const);
    return {
      month,
      endsAt: monthEndsAt(month),
      canVote,
      data: DATA_AWARDS.map(category => ({
        category,
        leaders: leaders[category].flatMap(row => {
          const found = person(row.accountId);
          return found ? [{ ...found, value: row.value, postId: row.postId ?? null }] : [];
        }),
      })),
      votes: nominated.map(entry => ({
        category: entry.category,
        // Xếp theo tên để thứ tự không lộ ai đang nhiều phiếu.
        nominees: entry.ids
          .flatMap(id => person(id) ?? [])
          .sort((left, right) => left.displayName.localeCompare(right.displayName, "vi")),
        mine: entry.mine === null ? null : person(entry.mine),
      })),
    };
  }),

  /** Người nhận giải của các tháng đã chốt, tháng mới trước. */
  hall: publicProcedure.query(async () => {
    await closeFinishedAwardMonths();
    const [year, index] = awardMonth().split("-").map(Number);
    const fromMonth = new Date(Date.UTC(year, index - 1 - HALL_MONTHS, 1)).toISOString().slice(0, 7);
    const rows = await listAwardWinners(fromMonth);
    const months = new Map<string, typeof rows>();
    for (const row of rows) months.set(row.month, [...(months.get(row.month) ?? []), row]);
    return [...months].map(([month, winners]) => ({ month, winners }));
  }),

  /** Danh hiệu của một người, cho trang cá nhân. Đây là thông tin đã công bố ở bảng vinh danh. */
  forAccount: publicProcedure.input(z.object({ accountId: z.number().int().positive() })).query(async ({ input }) => {
    await closeFinishedAwardMonths();
    return accountAwards(input.accountId);
  }),

  vote: cfopAccountProcedure
    .input(z.object({ category: categoryInput, nomineeId: z.number().int().positive() }))
    .use(voteAction)
    .mutation(async ({ ctx, input }) => {
      const voterId = ctx.cfopAccount.id;
      if (input.nomineeId === voterId) throw new TRPCError({ code: "BAD_REQUEST", message: SELF });
      const [voter, nominee] = await Promise.all([awardAccount(voterId), awardAccount(input.nomineeId)]);
      if (!nominee || nominee.lockedAt || nominee.activityVisibility === "nobody") throw new TRPCError({ code: "NOT_FOUND", message: NOT_FOUND });
      if (await isBlockedEitherWay(voterId, input.nomineeId)) throw new TRPCError({ code: "FORBIDDEN", message: BLOCKED });
      if (!voter || accountAgeDays(voter.createdAt, Date.now()) < MIN_VOTER_AGE_DAYS) throw new TRPCError({ code: "FORBIDDEN", message: TOO_NEW });
      const month = awardMonth();
      if (input.category === "newcomer" && accountAgeDays(nominee.createdAt, monthEndsAt(month)) > NEWCOMER_MAX_DAYS)
        throw new TRPCError({ code: "BAD_REQUEST", message: NOT_NEWCOMER });
      await saveAwardVote({ month, category: input.category, voterId, nomineeId: input.nomineeId });
      return { ok: true };
    }),

  unvote: cfopAccountProcedure
    .input(z.object({ category: categoryInput }))
    .use(voteAction)
    .mutation(async ({ ctx, input }) => {
      await deleteAwardVote(awardMonth(), input.category, ctx.cfopAccount.id);
      return { ok: true };
    }),
});
