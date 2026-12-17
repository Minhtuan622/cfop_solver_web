import { router } from "./_core/trpc";
import { accountRouter } from "./routers/account";
import { competitionRouter } from "./routers/competition";
import { dailyRouter } from "./routers/daily";
import { pushRouter } from "./routers/push";
import { algorithmsRouter } from "./routers/algorithms";
import { alertsRouter } from "./routers/alerts";
import { telemetryRouter } from "./routers/telemetry";
import { wcaRouter } from "./routers/wca";
import { feedbackRouter } from "./routers/feedback";
import { socialRouter } from "./routers/social";
import { feedRouter } from "./routers/feed";
import { friendsRouter } from "./routers/friends";

export const appRouter = router({
  cfopAccount: accountRouter,
  wca: wcaRouter,
  competition: competitionRouter,
  push: pushRouter,
  alerts: alertsRouter,
  daily: dailyRouter,
  algorithms: algorithmsRouter,
  telemetry: telemetryRouter,
  feedback: feedbackRouter,
  social: socialRouter,
  feed: feedRouter,
  friends: friendsRouter,
});

export type AppRouter = typeof appRouter;
