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
import { groupsRouter } from "./routers/groups";
import { groupCompsRouter } from "./routers/groupComps";
import { chatRouter } from "./routers/chat";
import { notificationsRouter } from "./routers/notifications";
import { adminRouter } from "./routers/admin";
import { awardsRouter } from "./routers/awards";
import { podiumRouter } from "./routers/podium";
import { featuresRouter } from "./routers/features";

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
  groups: groupsRouter,
  groupComps: groupCompsRouter,
  chat: chatRouter,
  notifications: notificationsRouter,
  admin: adminRouter,
  awards: awardsRouter,
  podium: podiumRouter,
  features: featuresRouter,
});

export type AppRouter = typeof appRouter;
