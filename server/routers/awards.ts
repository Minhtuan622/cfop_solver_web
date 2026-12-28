import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  ACTIVITY_AWARDS,
  FASTEST_AWARDS,
  FIRST_AWARD_YEAR,
  MAX_NOMINEES,
  MIN_VOTER_DAILY_DAYS,
  MIN_VOTER_AGE_DAYS,
  VOTE_AWARDS,
  accountAgeDays,
  currentAwardYear,
  votingClosesAt,
  votingOpen,
  votingOpensAt,
  type DataAward,
} from "../../shared/awards";
import {
  accountAwardVotes,
  accountAwards,
  accountDailyDays,
  accountVoteHistory,
  awardAccount,
  awardPeople,
  closedAwardSeasons,
  deleteAwardNominee,
  deleteAwardVote,
  findAwardNominee,
  hasLinkedSignIn,
  insertAwardNominee,
  listAwardNominees,
  listAwardWinners,
  saveAwardVote,
  type AwardScore,
} from "../db";
import { readWcaExportSnapshot } from "../db/wcaExport";
import { exportKeys, type ExportAwards } from "../../shared/wcaExport";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { TtlCache } from "../infrastructure/cache";
import { closeFinishedAwardYears, dataAwardLeaders, voterBadges } from "../services/awards";
import { adminProcedure } from "./admin";

const categoryInput = z.enum(VOTE_AWARDS);
/** Bảng vinh danh hiện từng này năm gần nhất. */
const HALL_YEARS = 5;

/** Số người đứng đầu tính từ nhiều bảng lớn nên giữ 5 phút cho mọi người cùng dùng. */
const leaderCache = new TtlCache<Record<DataAward, AwardScore[]>>({ ttlMs: 5 * 60_000, maxEntries: 4 });

const TOO_NEW = "Tài khoản cần tạo được vài ngày mới bỏ phiếu được.";
const NOT_OPEN = "Chưa tới đợt bầu chọn.";
const NO_NOMINEE = "Đề cử này không còn nữa.";
const TOO_MANY = "Mỗi hạng mục tối đa 20 đề cử.";

const UNVERIFIED = "Liên kết Google, Facebook, xác minh WCA hoặc chơi Thử thách ngày đủ 3 ngày để bỏ phiếu.";

/** WCA OAuth verification is authoritative; a legacy, self-entered WCA ID is not.
 * For other accounts, retain both the minimum age and existing anti-abuse check. */
async function voterEligibility(accountId: number, account: NonNullable<Awaited<ReturnType<typeof awardAccount>>>) {
  if (account.lockedAt) return "signin" as const;
  if (account.wcaVerifiedAt) return "yes" as const;
  if (accountAgeDays(account.createdAt, Date.now()) < MIN_VOTER_AGE_DAYS) return "tooNew" as const;
  if (await hasLinkedSignIn(accountId)) return "yes" as const;
  return (await accountDailyDays(accountId)) >= MIN_VOTER_DAILY_DAYS ? "yes" as const : "unverified" as const;
}

const voteAction = rateLimitMiddleware("social", () => "");

function requireVoting(year: number) {
  if (!votingOpen(year)) throw new TRPCError({ code: "BAD_REQUEST", message: NOT_OPEN });
}

export const awardsRouter = router({
  /** Mùa giải đang hiện: người dẫn đầu giải web trao, danh sách đề cử và phiếu của mình. Số phiếu giữ kín. */
  current: publicProcedure.query(async ({ ctx }) => {
    await closeFinishedAwardYears();
    const year = currentAwardYear();
    const viewerId = ctx.cfopAccount?.id ?? null;
    const [leaders, nominees, mine, viewer] = await Promise.all([
      leaderCache.getOrSet(String(year), () => dataAwardLeaders(year)),
      listAwardNominees(year),
      viewerId === null ? Promise.resolve([]) : accountAwardVotes(year, viewerId),
      viewerId === null ? Promise.resolve(null) : awardAccount(viewerId),
    ]);
    const people = await awardPeople(Object.values(leaders).flat().map(row => row.accountId));
    const canVote = !votingOpen(year)
      ? ("notOpen" as const)
      : !viewer
        ? ("signin" as const)
        : await voterEligibility(viewerId!, viewer);
    return {
      year,
      opensAt: votingOpensAt(year),
      closesAt: votingClosesAt(year),
      canVote,
      data: [...FASTEST_AWARDS, ...ACTIVITY_AWARDS].map(category => ({
        category,
        leaders: leaders[category].flatMap(row => {
          const found = people.get(row.accountId);
          return found ? [{ accountId: row.accountId, ...found, value: row.value, postId: row.postId ?? null }] : [];
        }),
      })),
      votes: VOTE_AWARDS.map(category => ({
        category,
        nominees: nominees.filter(row => row.category === category).map(({ id, name, note, url }) => ({ id, name, note, url })),
        mine: mine.find(row => row.category === category)?.nomineeId ?? null,
      })),
    };
  }),

  /** Giải theo kết quả thi WCA trong năm. Chưa nhập được bản export nào thì `data` là null. */
  wca: publicProcedure.input(z.object({ year: z.number().int().optional() })).query(async ({ input }) => {
    const latest = currentAwardYear();
    const year = input.year && input.year >= FIRST_AWARD_YEAR && input.year <= latest ? input.year : latest;
    const years = Array.from({ length: latest - FIRST_AWARD_YEAR + 1 }, (_, index) => latest - index);
    return { year, years, data: await readWcaExportSnapshot<ExportAwards>(exportKeys.awards(year)) };
  }),

  /** Kết quả các năm đã chốt, năm mới trước. */
  hall: publicProcedure.query(async () => {
    await closeFinishedAwardYears();
    const rows = await listAwardWinners(currentAwardYear() - HALL_YEARS);
    const years = new Map<number, typeof rows>();
    for (const row of rows) years.set(row.year, [...(years.get(row.year) ?? []), row]);
    return [...years].map(([year, winners]) => ({ year, winners }));
  }),

  /** Danh hiệu của một người, cho trang cá nhân. Đây là thông tin đã công bố ở bảng vinh danh. */
  forAccount: publicProcedure.input(z.object({ accountId: z.number().int().positive() })).query(async ({ input }) => {
    await closeFinishedAwardYears();
    const [won, votes] = await Promise.all([accountAwards(input.accountId), accountVoteHistory(input.accountId)]);
    // Người bị khoá hay đã ẩn hoạt động thì không hiện huy hiệu nào.
    if (!votes.length || !(await awardPeople([input.accountId])).has(input.accountId)) return won;
    const [closed, winners] = await Promise.all([closedAwardSeasons(), listAwardWinners(Math.min(...votes.map(vote => vote.year)))]);
    return [...won, ...voterBadges(votes, winners, closed)];
  }),

  vote: cfopAccountProcedure
    .input(z.object({ category: categoryInput, nomineeId: z.number().int().positive() }))
    .use(voteAction)
    .mutation(async ({ ctx, input }) => {
      const year = currentAwardYear();
      requireVoting(year);
      const [voter, nominee] = await Promise.all([awardAccount(ctx.cfopAccount.id), findAwardNominee(input.nomineeId)]);
      if (!nominee || nominee.year !== year || nominee.category !== input.category) throw new TRPCError({ code: "NOT_FOUND", message: NO_NOMINEE });
      if (!voter) throw new TRPCError({ code: "FORBIDDEN", message: TOO_NEW });
      const eligibility = await voterEligibility(ctx.cfopAccount.id, voter);
      if (eligibility === "signin") throw new TRPCError({ code: "FORBIDDEN", message: "Tài khoản này đã bị khóa vì vi phạm quy định cộng đồng." });
      if (eligibility === "tooNew") throw new TRPCError({ code: "FORBIDDEN", message: TOO_NEW });
      if (eligibility === "unverified") throw new TRPCError({ code: "FORBIDDEN", message: UNVERIFIED });
      await saveAwardVote({ year, category: input.category, voterId: ctx.cfopAccount.id, nomineeId: input.nomineeId });
      return { ok: true };
    }),

  unvote: cfopAccountProcedure
    .input(z.object({ category: categoryInput }))
    .use(voteAction)
    .mutation(async ({ ctx, input }) => {
      const year = currentAwardYear();
      requireVoting(year);
      await deleteAwardVote(year, input.category, ctx.cfopAccount.id);
      return { ok: true };
    }),

  addNominee: adminProcedure
    .input(
      z.object({
        category: categoryInput,
        name: z.string().trim().min(1).max(80),
        note: z.string().trim().max(200).default(""),
        url: z.union([z.literal(""), z.string().trim().max(300).url().startsWith("https://")]).default(""),
      })
    )
    .mutation(async ({ input }) => {
      const year = currentAwardYear();
      const existing = await listAwardNominees(year);
      if (existing.filter(row => row.category === input.category).length >= MAX_NOMINEES) throw new TRPCError({ code: "BAD_REQUEST", message: TOO_MANY });
      await insertAwardNominee({ year, ...input });
      return { ok: true };
    }),

  removeNominee: adminProcedure.input(z.object({ nomineeId: z.number().int().positive() })).mutation(async ({ input }) => {
    const nominee = await findAwardNominee(input.nomineeId);
    // Mùa đã chốt thì giữ nguyên đề cử.
    if (!nominee || nominee.year !== currentAwardYear()) throw new TRPCError({ code: "NOT_FOUND", message: NO_NOMINEE });
    await deleteAwardNominee(input.nomineeId);
    return { ok: true };
  }),
});
