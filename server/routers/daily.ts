import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import {
  findDailyResult,
  findDailyScramble,
  insertDailyResult,
  insertDailyScrambleIfAbsent,
  listAccountDailyResults,
  listAccountDailyResultsForDay,
  topDailyResults,
  countDailyResults,
  dailyRankOf,
  dailyRankHistogram,
  topWeeklyResults,
  countWeeklyResults,
  weeklyRankOf,
  weeklyRankHistogram,
  type RankHistogram,
  listFriendIds,
  groupRole,
  groupMemberIds,
  countDailyTalk,
  listDailyTalk,
  insertDailyTalk,
  deleteDailyTalk,
} from "../db";
import { wholeMs } from "./inputs";
import { cacheKey, TtlCache } from "../infrastructure/cache";
import { DAILY_EVENTS, dailyDateKey, dailySubmitDay, dailyStreak, isDateKey, longestDailyStreak, pastDateKeys, weekStartKey } from "../../shared/dailyChallenge";
import { competitionIntegrityFlags, isBelowHardFloor, serializeIntegrityFlags } from "../services/competitionIntegrity";
import { createCompetitionScramble } from "../services/competition";
import { dailyScramble } from "../services/dailyScramble";
import { postDailyStreak } from "../services/feedAchievements";
import { notifyFriendsBeaten } from "../services/dailyBeaten";

const eventInput = z.enum(DAILY_EVENTS);
export const DAILY_TALK_MAX = 500;
const talkWrite = rateLimitMiddleware("feedWrite", () => "");
const TALK_LOCKED = "Nộp kết quả hôm nay trước rồi mới bàn được.";
const LEADERBOARD_SIZE = 20;
/** Bảng bạn bè hiện đủ mọi người có kết quả, tối đa chừng này dòng. */
const FRIENDS_BOARD_SIZE = 100;

type Penalty = "none" | "+2" | "DNF";
type Row = { elapsedMs: number; penalty: Penalty };
export function dailyEffectiveMs(row: Row) {
  return row.penalty === "DNF" ? Number.POSITIVE_INFINITY : row.elapsedMs + (row.penalty === "+2" ? 2_000 : 0);
}

type RankInput = Row & { accountId: number; displayName: string; avatarUrl: string | null };

/** Mỗi tài khoản giữ kết quả tốt nhất (DNF xếp cuối), đếm số lượt đã nộp, rồi đánh hạng từ 1. */
export function rankDailyResults<T extends RankInput>(rows: readonly T[]) {
  const best = new Map<number, { row: T; count: number }>();
  for (const row of rows) {
    const current = best.get(row.accountId);
    if (!current) best.set(row.accountId, { row, count: 1 });
    else {
      current.count += 1;
      if (dailyEffectiveMs(row) < dailyEffectiveMs(current.row)) current.row = row;
    }
  }
  return Array.from(best.values())
    .sort((left, right) => dailyEffectiveMs(left.row) - dailyEffectiveMs(right.row) || left.row.accountId - right.row.accountId)
    .map(({ row, count }, index) => ({
      accountId: row.accountId,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      elapsedMs: row.elapsedMs,
      penalty: row.penalty,
      days: count,
      rank: index + 1,
    }));
}

type BoardTop = { total: number; top: ReturnType<typeof rankDailyResults> };

/**
 * Bảng xếp hạng được nhiều người xem cùng lúc nên top và tổng số người chơi được giữ 15 giây
 * (trùng staleTime phía client). Hạng của từng người giữ 30 giây theo tài khoản.
 */
const boardCache = new TtlCache<BoardTop>({ ttlMs: 15_000, maxEntries: 256 });
const rankCache = new TtlCache<number | null>({ ttlMs: 30_000, maxEntries: 50_000 });
// Phân bố thời gian của cả bảng, dùng chung cho mọi người để tính hạng mà không đếm lại cả bảng.
const friendsBoardCache = new TtlCache<BoardTop>({ ttlMs: 15_000, maxEntries: 20_000 });
/** Bảng của nhóm dùng chung cho mọi thành viên; giữ 15 giây như bảng chung. */
const groupBoardCache = new TtlCache<BoardTop>({ ttlMs: 15_000, maxEntries: 5_000 });
const histogramCache = new TtlCache<RankHistogram>({ ttlMs: 15_000, maxEntries: 256 });
/** Scramble ngày cũ không đổi nữa nên giữ lâu; mỗi ngày mỗi event một dòng. */
const pastScrambleCache = new TtlCache<string | null>({ ttlMs: 10 * 60_000, maxEntries: 512 });

async function loadBoardTop(period: "day" | "week", dateKey: string, eventId: string): Promise<BoardTop> {
  if (period === "week") {
    const weekStart = weekStartKey(dateKey);
    const [rows, total] = await Promise.all([topWeeklyResults(weekStart, dateKey, eventId, LEADERBOARD_SIZE), countWeeklyResults(weekStart, eventId)]);
    return { total, top: rows.map((row, index) => ({ ...row, rank: index + 1 })) };
  }
  const [rows, total] = await Promise.all([topDailyResults(dateKey, eventId, LEADERBOARD_SIZE), countDailyResults(dateKey, eventId)]);
  return { total, top: rows.map((row, index) => ({ ...row, rank: index + 1 })) };
}

/** Xoá cache của một người sau khi họ nộp, để họ thấy hạng mới ngay. */
function forgetAccountRank(accountId: number, dateKey: string, eventId: string) {
  friendsBoardCache.invalidate(cacheKey(["day", dateKey, eventId, accountId]));
  friendsBoardCache.invalidate(cacheKey(["week", dateKey, eventId, accountId]));
  rankCache.invalidate(cacheKey(["day", dateKey, eventId, accountId]));
  rankCache.invalidate(cacheKey(["week", weekStartKey(dateKey), eventId, accountId]));
  // Bảng chung cũng phải tính lại để người vừa nộp thấy ngay mình trong đó.
  boardCache.invalidate(cacheKey(["day", dateKey, eventId]));
  boardCache.invalidate(cacheKey(["week", dateKey, eventId]));
}

const scrambleStore = {
  find: (dateKey: string, eventId: string) => findDailyScramble(dateKey, eventId),
  insertIfAbsent: (dateKey: string, eventId: string, scramble: string) => insertDailyScrambleIfAbsent(dateKey, eventId, scramble),
  generate: (eventId: (typeof DAILY_EVENTS)[number]) => createCompetitionScramble(eventId),
};

export const dailyRouter = router({
  today: publicProcedure.query(async ({ ctx }) => {
    const dateKey = dailyDateKey();
    const mine = ctx.cfopAccount ? await listAccountDailyResultsForDay(ctx.cfopAccount.id, dateKey) : [];
    const byEvent = new Map(mine.map(row => [row.eventId, row]));
    const events = DAILY_EVENTS.map(eventId => {
      const row = byEvent.get(eventId);
      return { eventId, mine: row ? { elapsedMs: row.elapsedMs, penalty: row.penalty } : null };
    });
    return { dateKey, weekStart: weekStartKey(dateKey), events };
  }),
  scramble: publicProcedure.input(z.object({ eventId: eventInput })).query(async ({ input }) => {
    const dateKey = dailyDateKey();
    return { dateKey, scramble: await dailyScramble(dateKey, input.eventId, scrambleStore) };
  }),
  /** Scramble của một ngày đã qua (trong 7 ngày gần nhất), để xem lại và luyện, không tạo mới. */
  pastScramble: publicProcedure
    .input(z.object({ eventId: eventInput, dateKey: z.string().refine(isDateKey) }))
    .query(async ({ input }) => {
      if (!pastDateKeys(dailyDateKey()).includes(input.dateKey)) return { dateKey: input.dateKey, scramble: null };
      const scramble = await pastScrambleCache.getOrSet(cacheKey([input.dateKey, input.eventId]), () => findDailyScramble(input.dateKey, input.eventId));
      return { dateKey: input.dateKey, scramble };
    }),
  leaderboard: publicProcedure
    .input(z.object({ eventId: eventInput, period: z.enum(["day", "week"]).default("day"), dateKey: z.string().refine(isDateKey).optional(), scope: z.enum(["all", "friends", "group"]).default("all"), groupId: z.number().int().positive().optional() }))
    .query(async ({ ctx, input }) => {
      const dateKey = input.dateKey ?? dailyDateKey();
      const viewerId = ctx.cfopAccount?.id;
      if (input.scope === "group") {
        // Bảng của một nhóm: chỉ thành viên nhóm xem được, xếp hạng giữa các thành viên.
        if (viewerId === undefined || !input.groupId || !(await groupRole(input.groupId, viewerId)))
          return { dateKey, period: input.period, total: 0, top: [], myRank: null, scope: input.scope };
        const groupId = input.groupId;
        const board = await groupBoardCache.getOrSet(cacheKey([input.period, dateKey, input.eventId, groupId]), async () => {
          const ids = await groupMemberIds(groupId);
          const rows = input.period === "week"
            ? await topWeeklyResults(weekStartKey(dateKey), dateKey, input.eventId, FRIENDS_BOARD_SIZE, ids)
            : await topDailyResults(dateKey, input.eventId, FRIENDS_BOARD_SIZE, ids);
          return { total: rows.length, top: rows.map((row, index) => ({ ...row, rank: index + 1 })) };
        });
        const mine = board.top.find(row => row.accountId === viewerId);
        return { dateKey, period: input.period, total: board.total, top: board.top, myRank: mine?.rank ?? null, scope: input.scope };
      }
      if (input.scope === "friends") {
        // Bảng bạn bè: mình và bạn bè, xếp hạng trong nhóm đó. Giữ theo người xem vì mỗi người một danh sách bạn.
        if (viewerId === undefined) return { dateKey, period: input.period, total: 0, top: [], myRank: null, scope: input.scope };
        const board = await friendsBoardCache.getOrSet(cacheKey([input.period, dateKey, input.eventId, viewerId]), async () => {
          const ids = [viewerId, ...(await listFriendIds(viewerId))];
          const rows = input.period === "week"
            ? await topWeeklyResults(weekStartKey(dateKey), dateKey, input.eventId, FRIENDS_BOARD_SIZE, ids)
            : await topDailyResults(dateKey, input.eventId, FRIENDS_BOARD_SIZE, ids);
          return { total: rows.length, top: rows.map((row, index) => ({ ...row, rank: index + 1 })) };
        });
        const mine = board.top.find(row => row.accountId === viewerId);
        return { dateKey, period: input.period, total: board.total, top: board.top, myRank: mine?.rank ?? null, scope: input.scope };
      }
      const { total, top } = await boardCache.getOrSet(cacheKey([input.period, dateKey, input.eventId]), () =>
        loadBoardTop(input.period, dateKey, input.eventId)
      );
      let myRank: number | null = null;
      const accountId = ctx.cfopAccount?.id;
      if (accountId !== undefined) {
        const inTop = top.find(row => row.accountId === accountId);
        if (inTop) myRank = inTop.rank;
        else if (input.period === "week") {
          const weekStart = weekStartKey(dateKey);
          myRank = await rankCache.getOrSet(cacheKey(["week", weekStart, input.eventId, accountId]), async () => {
            const histogram = await histogramCache.getOrSet(cacheKey(["week", weekStart, input.eventId]), () => weeklyRankHistogram(weekStart, input.eventId));
            return weeklyRankOf(accountId, weekStart, input.eventId, histogram);
          });
        } else {
          myRank = await rankCache.getOrSet(cacheKey(["day", dateKey, input.eventId, accountId]), async () => {
            const histogram = await histogramCache.getOrSet(cacheKey(["day", dateKey, input.eventId]), () => dailyRankHistogram(dateKey, input.eventId));
            return dailyRankOf(accountId, dateKey, input.eventId, histogram);
          });
        }
      }
      return { dateKey, period: input.period, total, top, myRank, scope: input.scope };
    }),
  me: cfopAccountProcedure.query(async ({ ctx }) => {
    const rows = await listAccountDailyResults(ctx.cfopAccount.id);
    const days = rows.map(row => row.dateKey);
    return {
      streak: dailyStreak(days, dailyDateKey()),
      bestStreak: longestDailyStreak(days),
      totalDays: new Set(days).size,
      recent: rows.slice(0, 14),
      /** Đủ để trang vẽ 14 ngày gần nhất của từng nội dung mà không phải hỏi lại server. */
      history: rows.slice(0, 200),
    };
  }),
  submit: cfopAccountProcedure
    .input(z.object({ eventId: eventInput, elapsedMs: wholeMs(1, 3_600_000), penalty: z.enum(["none", "+2", "DNF"]), inspectionMs: wholeMs(0, 60_000).default(0), dateKey: z.string().refine(isDateKey).optional() }))
    .mutation(async ({ ctx, input }) => {
      const dateKey = dailySubmitDay(input.dateKey);
      // Lượt giải trên scramble của ngày cũ không được tính sang ngày mới.
      if (!dateKey)
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Đã sang ngày mới theo giờ Việt Nam nên lượt của ngày trước không còn nộp được." });
      if (await findDailyResult(ctx.cfopAccount.id, dateKey, input.eventId))
        throw new TRPCError({ code: "CONFLICT", message: "Bạn đã nộp kết quả hằng ngày cho nội dung này." });
      if (input.penalty !== "DNF" && isBelowHardFloor(input.eventId, input.elapsedMs))
        throw new TRPCError({ code: "BAD_REQUEST", message: "Thời gian giải quá ngắn để có thể thật. Nếu lỡ tay bấm dừng, chọn DNF rồi nộp." });
      const flags = competitionIntegrityFlags({
        eventId: input.eventId,
        elapsedMs: input.elapsedMs,
        inspectionMs: input.inspectionMs,
        roundStartedAt: Date.now() - input.elapsedMs - input.inspectionMs,
        previousElapsedMs: [],
      });
      try {
        await insertDailyResult({ accountId: ctx.cfopAccount.id, dateKey, weekStart: weekStartKey(dateKey), eventId: input.eventId, elapsedMs: input.elapsedMs, penalty: input.penalty, flags: serializeIntegrityFlags(flags) });
      } catch (error) {
        // Hai lần nộp cùng lúc: chỉ lần đầu qua được ràng buộc duy nhất. Lỗi khác (mất kết nối
        // cơ sở dữ liệu…) phải giữ nguyên, kẻo người giải tưởng đã nộp rồi và bỏ lượt.
        if (!(await findDailyResult(ctx.cfopAccount.id, dateKey, input.eventId))) throw error;
        throw new TRPCError({ code: "CONFLICT", message: "Bạn đã nộp kết quả hằng ngày cho nội dung này." });
      }
      forgetAccountRank(ctx.cfopAccount.id, dateKey, input.eventId);
      void postDailyStreak(ctx.cfopAccount.id);
      void notifyFriendsBeaten({ accountId: ctx.cfopAccount.id, dateKey, eventId: input.eventId, elapsedMs: input.elapsedMs, penalty: input.penalty })
        .catch(error => console.warn("[Daily] Friend notify failed:", error));
      return { dateKey };
    }),
  /** Bàn luận về scramble hôm nay: chưa nộp thì chỉ biết có bao nhiêu câu, khỏi lộ lời giải. */
  talk: cfopAccountProcedure
    .input(z.object({ eventId: eventInput }))
    .query(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const dateKey = dailyDateKey();
      if (!(await findDailyResult(me, dateKey, input.eventId)))
        return { dateKey, locked: true, total: await countDailyTalk(me, dateKey, input.eventId), comments: [] };
      const [rows, total] = await Promise.all([listDailyTalk(me, dateKey, input.eventId), countDailyTalk(me, dateKey, input.eventId)]);
      return { dateKey, locked: false, total, comments: rows.map(row => ({ ...row, mine: row.accountId === me })) };
    }),
  talkSend: cfopAccountProcedure
    .input(z.object({ eventId: eventInput, content: z.string().trim().min(1).max(DAILY_TALK_MAX) }))
    .use(talkWrite)
    .mutation(async ({ ctx, input }) => {
      const dateKey = dailyDateKey();
      if (!(await findDailyResult(ctx.cfopAccount.id, dateKey, input.eventId)))
        throw new TRPCError({ code: "FORBIDDEN", message: TALK_LOCKED });
      await insertDailyTalk({ accountId: ctx.cfopAccount.id, dateKey, eventId: input.eventId, content: input.content });
      return { success: true } as const;
    }),
  talkRemove: cfopAccountProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .use(talkWrite)
    .mutation(async ({ ctx, input }) => {
      await deleteDailyTalk(ctx.cfopAccount.id, input.id);
      return { success: true } as const;
    }),
});
