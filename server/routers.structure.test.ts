import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { accountRouter } from "./routers/account";
import { competitionRouter } from "./routers/competition";
import { wcaRouter } from "./routers/wca";

function procedureKeys(router: typeof appRouter) {
  return Object.keys(router._def.procedures).sort();
}

describe("domain router composition", () => {
  it("exports focused Account, Competition and WCA routers", () => {
    expect(Object.keys(accountRouter._def.procedures).sort()).toEqual([
      "avatar.remove",
      "avatar.save",
      "background.get",
      "background.remove",
      "background.save",
      "changePassword",
      "cloudState.get",
      "cloudState.save",
      "deleteAccount",
      "facebookConfigured",
      "facebookLogin",
      "googleConfigured",
      "googleLogin",
      "identities",
      "linkIdentity",
      "login",
      "logout",
      "me",
      "profile",
      "register",
      "requestPasswordReset",
      "resetPassword",
      "sessions.list",
      "sessions.revoke",
      "sessions.revokeOthers",
      "unlinkIdentity",
      "updateProfile",
      "wca.competitionAgenda",
      "wca.competitionDetail",
      "wca.loginStatus",
      "wca.myCompetitions",
      "wca.oauthStatus",
      "wca.profile",
      "wca.startLogin",
      "wca.startOAuth",
      "wca.unlink",
    ]);
    expect(Object.keys(competitionRouter._def.procedures).sort()).toHaveLength(19);
    expect(Object.keys(wcaRouter._def.procedures).sort()).toEqual(["community", "compare", "competitionInfo", "competitionResults", "competitionRounds", "competitionSchedule", "competitionScrambles", "competitions", "countries", "exportMeta", "exportRanking", "exportVnStats", "exportWrHistory", "liveCompetition", "liveCompetitions", "liveRound", "nearby", "person", "psychSheet", "recentRecords", "recordDetail", "records", "regulations", "scrambleProgram", "search"]);
  });

  it("preserves the public tRPC namespace consumed by the frontend", () => {
    expect(Object.keys(appRouter._def.record).sort()).toEqual(["admin", "alerts", "algorithms", "awards", "cfopAccount", "chat", "competition", "daily", "features", "feed", "feedback", "friends", "groupComps", "groups", "notifications", "podium", "push", "social", "telemetry", "wca"]);
    expect(procedureKeys(appRouter as typeof appRouter)).toEqual(expect.arrayContaining([
      "alerts.feed",
      "alerts.subscribe",
      "alerts.updatePrefs",
      "algorithms.adopt",
      "algorithms.list",
      "algorithms.submit",
      "cfopAccount.login",
      "cfopAccount.wca.profile",
      "competition.leaderboard",
      "competition.playerHistory",
      "push.config",
      "push.subscribe",
      "push.sync",
      "push.unsubscribe",
      "wca.competitions",
      "wca.countries",
    ]));
  });
});
