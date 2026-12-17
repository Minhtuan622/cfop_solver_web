import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  const notifications = await vi.importActual<typeof import("./db/notifications")>("./db/notifications");
  const suggestions = await vi.importActual<typeof import("./db/suggestions")>("./db/suggestions");
  const mocked = Object.fromEntries(
    Object.entries({ ...notifications, ...suggestions, ...social }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
  return { ...mocked, findCfopAccountWcaById: vi.fn() };
});
vi.mock("./services/notifications", () => ({ queueNotification: vi.fn() }));
vi.mock("./services/wca/myCompetitions", () => ({ getWcaMyCompetitions: vi.fn() }));

import { appRouter } from "./routers";
import * as db from "./db";
import { NO_RELATION } from "./db/social";
import { getWcaMyCompetitions } from "./services/wca/myCompetitions";
import { rememberWcaCompetitions } from "./services/suggestions";
import { WCA_COMPETITION_SYNC_MS, suggestionReasons, suggestionScore } from "../shared/suggestions";
import type { WcaMyCompetitions } from "./services/wca/types";

const mocked = vi.mocked(db);
const NOW = Date.UTC(2026, 11, 17, 5);

function caller(accountId: number) {
  return appRouter.createCaller({
    cfopAccount: { id: accountId },
    req: { headers: {}, socket: { remoteAddress: `10.1.${accountId}.1` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

function person(id: number, province = "ha-noi") {
  return { id, displayName: `Người ${id}`, avatarUrl: "", wcaId: null, isPrivate: false, province };
}

function wcaResult(ids: string[]): WcaMyCompetitions {
  return {
    wcaId: "2019NGUY01",
    upcoming: [],
    past: { total: ids.length, items: ids.map(id => ({ status: "past", competition: { id, name: `Giải ${id}`, startDate: "2026-12-11" }, summary: null })) },
  } as unknown as WcaMyCompetitions;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  mocked.findSocialAccount.mockResolvedValue({ ...person(1), bio: "", messagePolicy: "friends", activityVisibility: "everyone", autoPostAchievements: true, createdAt: new Date() } as never);
  mocked.findCfopAccountWcaById.mockResolvedValue(null as never);
  mocked.findWcaCompetitionSync.mockResolvedValue(null);
  mocked.suggestionExclusions.mockResolvedValue(new Set([1]));
  mocked.sharedCompetitionCandidates.mockResolvedValue(new Map());
  mocked.sharedGroupCandidates.mockResolvedValue(new Map());
  mocked.sameProvinceCandidates.mockResolvedValue([]);
  mocked.suggestionPeople.mockImplementation(async ids => ids.map(id => person(id, id === 4 ? "ha-noi" : "da-nang")));
  mocked.mutualFriendCounts.mockResolvedValue(new Map());
  mocked.relationsWith.mockImplementation(async (_viewer, ids) => new Map(ids.map(id => [id, { ...NO_RELATION }])));
});

describe("suggestion scoring", () => {
  it("weighs a shared competition above a shared province", () => {
    const base = { competitions: [], groups: [], sameProvince: null, mutualFriends: 0 };
    const competition = suggestionScore({ ...base, competitions: [{ competitionId: "MasterCube2026", name: "Master Cube 2026", startDate: "2026-12-11" }] });
    expect(competition).toBeGreaterThan(suggestionScore({ ...base, sameProvince: "ha-noi" }));
    expect(suggestionScore(base)).toBe(0);
  });

  it("explains the strongest reason first", () => {
    const reasons = suggestionReasons({
      competitions: [{ competitionId: "A", name: "Giải A", startDate: "2026-12-11" }, { competitionId: "B", name: "Giải B", startDate: "2026-01-01" }],
      groups: [{ groupId: 3, name: "CLB Rubik Hà Nội" }],
      sameProvince: "ha-noi",
      mutualFriends: 0,
    });
    expect(reasons.map(reason => reason.kind)).toEqual(["competition", "group", "province"]);
    expect(reasons[0]).toMatchObject({ name: "Giải A", count: 2 });
  });
});

describe("social.suggestions", () => {
  it("ranks people from shared competitions, groups and province", async () => {
    mocked.sharedCompetitionCandidates.mockResolvedValue(new Map([[2, [{ competitionId: "A", name: "Giải A", startDate: "2026-12-11" }]]]));
    mocked.sharedGroupCandidates.mockResolvedValue(new Map([[3, [{ groupId: 7, name: "CLB Rubik" }]]]));
    mocked.sameProvinceCandidates.mockResolvedValue([4]);
    const list = await caller(1).social.suggestions();
    expect(list.map(entry => entry.id)).toEqual([2, 3, 4]);
    expect(list[0].reasons[0]).toMatchObject({ kind: "competition", name: "Giải A" });
    expect(list[2].reasons[0]).toMatchObject({ kind: "province", province: "ha-noi" });
    expect(list[0]).not.toHaveProperty("province");
  });

  it("leaves out friends, pending requests, blocks and dismissed people", async () => {
    mocked.suggestionExclusions.mockResolvedValue(new Set([1, 2]));
    mocked.sharedGroupCandidates.mockResolvedValue(new Map([[2, [{ groupId: 7, name: "CLB" }]], [3, [{ groupId: 7, name: "CLB" }]]]));
    const list = await caller(1).social.suggestions();
    expect(list.map(entry => entry.id)).toEqual([3]);
    expect(mocked.suggestionPeople).toHaveBeenCalledWith([3]);
  });

  it("copies the viewer's WCA competitions when they are missing", async () => {
    mocked.findCfopAccountWcaById.mockResolvedValue({ wcaId: "2019NGUY01" } as never);
    vi.mocked(getWcaMyCompetitions).mockResolvedValue(wcaResult(["MasterCube2026"]));
    await caller(1).social.suggestions();
    expect(mocked.saveWcaCompetitionLinks).toHaveBeenCalledWith(1, "2019NGUY01", [{ competitionId: "MasterCube2026", name: "Giải MasterCube2026", startDate: "2026-12-11" }], NOW);
  });

  it("does not call WCA again while the copy is fresh", async () => {
    mocked.findCfopAccountWcaById.mockResolvedValue({ wcaId: "2019NGUY01" } as never);
    mocked.findWcaCompetitionSync.mockResolvedValue({ accountId: 1, wcaId: "2019NGUY01", syncedAt: NOW - 1000 });
    await caller(1).social.suggestions();
    expect(getWcaMyCompetitions).not.toHaveBeenCalled();
  });

  it("still suggests by group when WCA is down", async () => {
    mocked.findCfopAccountWcaById.mockResolvedValue({ wcaId: "2019NGUY01" } as never);
    vi.mocked(getWcaMyCompetitions).mockRejectedValue(new Error("timeout"));
    mocked.sharedGroupCandidates.mockResolvedValue(new Map([[3, [{ groupId: 7, name: "CLB" }]]]));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await caller(1).social.suggestions()).map(entry => entry.id)).toEqual([3]);
  });
});

describe("rememberWcaCompetitions", () => {
  it("saves the list after the WCA page loads, at most every few hours", async () => {
    await rememberWcaCompetitions(1, wcaResult(["A", "B"]), NOW);
    expect(mocked.saveWcaCompetitionLinks).toHaveBeenCalledTimes(1);
    mocked.findWcaCompetitionSync.mockResolvedValue({ accountId: 1, wcaId: "2019NGUY01", syncedAt: NOW });
    await rememberWcaCompetitions(1, wcaResult(["A", "B"]), NOW + WCA_COMPETITION_SYNC_MS / 4);
    expect(mocked.saveWcaCompetitionLinks).toHaveBeenCalledTimes(1);
  });
});

describe("social.dismissSuggestion", () => {
  it("hides a person from suggestions", async () => {
    await expect(caller(1).social.dismissSuggestion({ accountId: 5 })).resolves.toEqual({ ok: true });
    expect(mocked.dismissSuggestion).toHaveBeenCalledWith(1, 5);
  });

  it("refuses to dismiss yourself", async () => {
    await expect(caller(1).social.dismissSuggestion({ accountId: 1 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
