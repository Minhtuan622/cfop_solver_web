import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { cfopAccountProcedure, publicProcedure, router } from "../_core/trpc";
import {
  findDailyResult,
  findDailyScramble,
  insertDailyResult,
  insertDailyScrambleIfAbsent,
  listAccountDailyResults,
  listDailyResults,
  listDailyResultsBetween,
} from "../db";
import { DAILY_EVENTS, dailyDateKey, dailyStreak, isDateKey, longestDailyStreak, weekStartKey } from "../../shared/dailyChallenge";
import { competitionIntegrityFlags, isBelowHardFloor, serializeIntegrityFlags } from "../services/competitionIntegrity";
import { createCompetitionScramble } from "../services/competition";
import { dailyScramble } from "../services/dailyScramble";

const eventInput = z.enum(DAILY_EVENTS);
const LEADERBOARD_SIZE = 20;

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

const scrambleStore = {
  find: (dateKey: string, eventId: string) => findDailyScramble(dateKey, eventId),
  insertIfAbsent: (dateKey: string, eventId: string, scramble: string) => insertDailyScrambleIfAbsent(dateKey, eventId, scramble),
  generate: (eventId: (typeof DAILY_EVENTS)[number]) => createCompetitionScramble(eventId),
};

export const dailyRouter = router({
  today: publicProcedure.query(async ({ ctx }) => {
    const dateKey = dailyDateKey();
    const events = await Promise.all(
      DAILY_EVENTS.map(async eventId => {
        const mine = ctx.cfopAccount ? await findDailyResult(ctx.cfopAccount.id, dateKey, eventId) : null;
        return { eventId, mine: mine ? { elapsedMs: mine.elapsedMs, penalty: mine.penalty } : null };
      })
    );
    return { dateKey, weekStart: weekStartKey(dateKey), events };
  }),
  scramble: publicProcedure.input(z.object({ eventId: eventInput })).query(async ({ input }) => {
    const dateKey = dailyDateKey();
    return { dateKey, scramble: await dailyScramble(dateKey, input.eventId, scrambleStore) };
  }),
  leaderboard: publicProcedure
    .input(z.object({ eventId: eventInput, period: z.enum(["day", "week"]).default("day"), dateKey: z.string().refine(isDateKey).optional() }))
    .query(async ({ ctx, input }) => {
      const dateKey = input.dateKey ?? dailyDateKey();
      const rows: RankInput[] =
        input.period === "week"
          ? await listDailyResultsBetween(weekStartKey(dateKey), dateKey, input.eventId)
          : await listDailyResults(dateKey, input.eventId);
      const ranked = rankDailyResults(rows);
      const mine = ctx.cfopAccount ? ranked.find(row => row.accountId === ctx.cfopAccount!.id) ?? null : null;
      return {
        dateKey,
        period: input.period,
        total: ranked.length,
        top: ranked.slice(0, LEADERBOARD_SIZE),
        myRank: mine?.rank ?? null,
      };
    }),
  me: cfopAccountProcedure.query(async ({ ctx }) => {
    const rows = await listAccountDailyResults(ctx.cfopAccount.id);
    const days = rows.map(row => row.dateKey);
    return {
      streak: dailyStreak(days, dailyDateKey()),
      bestStreak: longestDailyStreak(days),
      totalDays: new Set(days).size,
      recent: rows.slice(0, 14),
    };
  }),
  submit: cfopAccountProcedure
    .input(z.object({ eventId: eventInput, elapsedMs: z.number().int().min(1).max(3_600_000), penalty: z.enum(["none", "+2", "DNF"]), inspectionMs: z.number().int().min(0).max(60_000).default(0) }))
    .mutation(async ({ ctx, input }) => {
      const dateKey = dailyDateKey();
      if (await findDailyResult(ctx.cfopAccount.id, dateKey, input.eventId))
        throw new TRPCError({ code: "CONFLICT", message: "Bạn đã nộp kết quả hằng ngày cho nội dung này." });
      if (input.penalty !== "DNF" && isBelowHardFloor(input.eventId, input.elapsedMs))
        throw new TRPCError({ code: "BAD_REQUEST", message: "Thời gian giải quá ngắn để có thể thật." });
      const flags = competitionIntegrityFlags({
        eventId: input.eventId,
        elapsedMs: input.elapsedMs,
        inspectionMs: input.inspectionMs,
        roundStartedAt: Date.now() - input.elapsedMs - input.inspectionMs,
        previousElapsedMs: [],
      });
      try {
        await insertDailyResult({ accountId: ctx.cfopAccount.id, dateKey, eventId: input.eventId, elapsedMs: input.elapsedMs, penalty: input.penalty, flags: serializeIntegrityFlags(flags) });
      } catch {
        // Hai lần nộp cùng lúc: chỉ lần đầu qua được ràng buộc duy nhất.
        throw new TRPCError({ code: "CONFLICT", message: "Bạn đã nộp kết quả hằng ngày cho nội dung này." });
      }
      return { dateKey };
    }),
});
