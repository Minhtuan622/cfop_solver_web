import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { cfopAccountProcedure, publicProcedure, router } from "../_core/trpc";
import { findDailyResult, insertDailyResult, listAccountDailyResults, listDailyResults } from "../db";
import { DAILY_EVENTS, dailyDateKey, dailyStreak, isDateKey, longestDailyStreak } from "../../shared/dailyChallenge";
import { competitionIntegrityFlags, isBelowHardFloor, serializeIntegrityFlags } from "../services/competitionIntegrity";
import { dailyScramble } from "../services/dailyScramble";

const eventInput = z.enum(DAILY_EVENTS);
const LEADERBOARD_SIZE = 20;

type Row = { elapsedMs: number; penalty: "none" | "+2" | "DNF" };
export function dailyEffectiveMs(row: Row) {
  return row.penalty === "DNF" ? Number.POSITIVE_INFINITY : row.elapsedMs + (row.penalty === "+2" ? 2_000 : 0);
}

export const dailyRouter = router({
  today: publicProcedure.query(async ({ ctx }) => {
    const dateKey = dailyDateKey();
    const events = await Promise.all(
      DAILY_EVENTS.map(async eventId => {
        const mine = ctx.cfopAccount ? await findDailyResult(ctx.cfopAccount.id, dateKey, eventId) : null;
        return {
          eventId,
          scramble: dailyScramble(dateKey, eventId),
          mine: mine ? { elapsedMs: mine.elapsedMs, penalty: mine.penalty } : null,
        };
      })
    );
    return { dateKey, events };
  }),
  leaderboard: publicProcedure
    .input(z.object({ eventId: eventInput, dateKey: z.string().refine(isDateKey).optional() }))
    .query(async ({ ctx, input }) => {
      const dateKey = input.dateKey ?? dailyDateKey();
      const rows = (await listDailyResults(dateKey, input.eventId))
        .map(row => ({ ...row, effectiveMs: dailyEffectiveMs(row) }))
        .sort((left, right) => left.effectiveMs - right.effectiveMs);
      const ranked = rows.map((row, index) => ({ ...row, rank: index + 1 }));
      const mine = ctx.cfopAccount ? ranked.find(row => row.accountId === ctx.cfopAccount!.id) ?? null : null;
      return {
        dateKey,
        total: ranked.length,
        top: ranked.slice(0, LEADERBOARD_SIZE).map(({ accountId, displayName, avatarUrl, elapsedMs, penalty, rank }) => ({ accountId, displayName, avatarUrl, elapsedMs, penalty, rank })),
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
