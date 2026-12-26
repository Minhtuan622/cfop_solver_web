import { z } from "zod";
import { PODIUM_COUNTRY, PODIUM_SIZE, podiumBadges } from "../../shared/podium";
import {
  accountPodiumPicks,
  accountPodiumTotals,
  findPodiumContest,
  podiumLeaderboard,
  podiumPickCounts,
  podiumResults,
  recentPodiumContests,
} from "../db";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { proxyTrustEnabled } from "../_core/proxy";
import { clientAddress } from "../infrastructure/rateLimit";
import { loadPodiumCompetition, submitPodiumPick } from "../services/podium";
import { getWcaCompetitions } from "../services/wcaApi";
import { wcaCompetitionIdInput } from "./inputs";
import { wcaError } from "./wca";

/** Giải sắp tới trong khoảng này được liệt kê để đoán. */
const AHEAD_DAYS = 180;
const BOARD_SIZE = 50;

const callerKey = (req: Parameters<typeof clientAddress>[0]) => clientAddress(req, proxyTrustEnabled());
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const pickInput = z.object({ name: z.string().trim().min(1).max(120), wcaId: z.string().trim().max(10).nullable() });

export const podiumRouter = router({
  /** Giải ở Việt Nam chưa bắt đầu (hoặc đang đoán dở) và những giải gần đây đã có người đoán. */
  competitions: publicProcedure.query(async ({ ctx }) => {
    const now = Date.now();
    try {
      const [listed, recent] = await Promise.all([
        getWcaCompetitions(
          { start: isoDay(now), end: isoDay(now + AHEAD_DAYS * 24 * 60 * 60 * 1000), countryIso2: PODIUM_COUNTRY },
          callerKey(ctx.req)
        ),
        recentPodiumContests(now),
      ]);
      const locked = new Set(recent.map(contest => contest.competitionId));
      return {
        upcoming: listed
          .filter(competition => !locked.has(competition.id))
          .map(({ id, name, startDate, endDate, cityName }) => ({ id, name, startDate, endDate, city: cityName })),
        recent: recent.map(({ competitionId, name, startDate, endDate, settledAt }) => ({
          id: competitionId,
          name,
          startDate,
          endDate,
          settled: settledAt !== null,
        })),
      };
    } catch (error) {
      return wcaError(error);
    }
  }),

  /** Một giải: giờ khoá, dự đoán của mình, số người đã đoán và podium thật (nếu có). */
  competition: publicProcedure.input(wcaCompetitionIdInput).query(async ({ ctx, input }) => {
    try {
      const saved = await findPodiumContest(input.id);
      const viewerId = ctx.cfopAccount?.id ?? null;
      const [fresh, mine, counts, results] = await Promise.all([
        // Đã khoá thì không cần hỏi lại WCA; giải bị huỷ sau đó vẫn xem lại được.
        saved && Date.now() >= saved.lockAt ? null : loadPodiumCompetition(input.id, callerKey(ctx.req)),
        saved && viewerId !== null ? accountPodiumPicks(saved.id, viewerId) : [],
        saved ? podiumPickCounts(saved.id) : {},
        saved ? podiumResults([saved.id]) : [],
      ]);
      const lockAt = fresh?.lockAt ?? saved!.lockAt;
      return {
        id: input.id,
        name: fresh?.info.name ?? saved!.name,
        eventIds: fresh?.info.eventIds ?? [...new Set([...results.map(row => row.eventId), ...mine.map(row => row.eventId)])],
        lockAt,
        locked: Date.now() >= lockAt,
        settled: Boolean(saved?.settledAt),
        mine,
        counts: counts as Record<string, number>,
        results: results.map(({ eventId, podium }) => ({ eventId, podium })),
      };
    } catch (error) {
      return wcaError(error);
    }
  }),

  save: cfopAccountProcedure
    .input(wcaCompetitionIdInput.extend({ eventId: z.string().trim().regex(/^[a-z0-9]{3,8}$/), picks: z.array(pickInput).length(PODIUM_SIZE) }))
    .use(rateLimitMiddleware("social", () => ""))
    .mutation(async ({ ctx, input }) => {
      try {
        return await submitPodiumPick(
          { accountId: ctx.cfopAccount.id, competitionId: input.id, eventId: input.eventId, picks: input.picks },
          callerKey(ctx.req)
        );
      } catch (error) {
        return wcaError(error);
      }
    }),

  /** Bảng xếp hạng chung, hoặc của một giải khi truyền `id`. */
  leaderboard: publicProcedure
    .input(z.object({ id: wcaCompetitionIdInput.shape.id.optional() }))
    .query(async ({ input }) => {
      if (!input.id) return podiumLeaderboard(null, BOARD_SIZE);
      const contest = await findPodiumContest(input.id);
      return contest ? podiumLeaderboard(contest.id, BOARD_SIZE) : [];
    }),

  /** Danh hiệu đoán podium của một người, cho trang cá nhân. */
  badges: publicProcedure
    .input(z.object({ accountId: z.number().int().positive() }))
    .query(async ({ input }) => podiumBadges(await accountPodiumTotals(input.accountId))),
});
