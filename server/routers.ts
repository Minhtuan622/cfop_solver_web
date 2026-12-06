import { router } from "./_core/trpc";
import { accountRouter } from "./routers/account";
import { competitionRouter } from "./routers/competition";
import { dailyRouter } from "./routers/daily";
import { pushRouter } from "./routers/push";
import { alertsRouter } from "./routers/alerts";
import { telemetryRouter } from "./routers/telemetry";
import { wcaRouter } from "./routers/wca";

export const appRouter = router({
  cfopAccount: accountRouter,
  wca: wcaRouter,
  competition: competitionRouter,
  push: pushRouter,
  alerts: alertsRouter,
  daily: dailyRouter,
  telemetry: telemetryRouter,
});

export type AppRouter = typeof appRouter;
