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

  it.each([
    { province: "ha-noi", isPrivate: true },
    { province: "abroad", isPrivate: false },
    { province: "unknown", isPrivate: false },
    { province: "", isPrivate: false },
  ])("does not use an unpublished or invalid province in general suggestions: %j", async settings => {
    mocked.findSocialAccount.mockResolvedValue({ ...person(1), ...settings } as never);
    mocked.sameProvinceCandidates.mockResolvedValue([4]);
    mocked.sharedGroupCandidates.mockResolvedValue(new Map([[3, [{ groupId: 7, name: "CLB" }]]]));
    mocked.suggestionPeople.mockResolvedValue([person(3, settings.province)]);
    const list = await caller(1).social.suggestions();
    expect(mocked.sameProvinceCandidates).not.toHaveBeenCalled();
    expect(list.map(row => row.id)).toEqual([3]);
    expect(list[0].reasons).toEqual([{ kind: "group", groupId: 7, name: "CLB", count: 1 }]);
  });

  it("drops stale/private province candidates but preserves an independent group reason", async () => {
    mocked.sameProvinceCandidates.mockResolvedValue([2, 3, 4]);
    mocked.sharedGroupCandidates.mockResolvedValue(new Map([[4, [{ groupId: 7, name: "CLB" }]]]));
    mocked.suggestionPeople.mockResolvedValue([person(2, "da-nang"), { ...person(3), isPrivate: true }, person(4, "da-nang")]);
    mocked.mutualFriendCounts.mockResolvedValue(new Map([[2, 5], [3, 9]]));
    const list = await caller(1).social.suggestions();
    expect(list.map(row => row.id)).toEqual([4]);
    expect(list[0].reasons.map(reason => reason.kind)).toEqual(["group"]);
  });

  it("drops province-only candidates when publication is revoked during a general request", async () => {
    mocked.findSocialAccount.mockResolvedValueOnce(person(1) as never)
      .mockResolvedValueOnce({ ...person(1), isPrivate: true } as never);
    mocked.sameProvinceCandidates.mockResolvedValue([4]);
    mocked.sharedGroupCandidates.mockResolvedValue(new Map([[3, [{ groupId: 7, name: "CLB" }]]]));
    mocked.suggestionPeople.mockResolvedValue([person(3), person(4)]);
    mocked.mutualFriendCounts.mockResolvedValue(new Map([[4, 5]]));
    const list = await caller(1).social.suggestions();
    expect(list.map(row => row.id)).toEqual([3]);
    expect(list[0].reasons.map(reason => reason.kind)).toEqual(["group"]);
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

describe("social.provinceSuggestions", () => {
  it("requires sign-in and rejects caller-selected province or account filters", async () => {
    const guest = appRouter.createCaller({ cfopAccount: null, req: { headers: {} }, res: { setHeader: vi.fn() } } as unknown as TrpcContext);
    await expect(guest.social.provinceSuggestions()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller(1).social.provinceSuggestions({ province: "da-nang" } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.sameProvinceCandidates).not.toHaveBeenCalled();
  });

  it.each([
    { province: "", isPrivate: false },
    { province: "abroad", isPrivate: false },
    { province: "unknown", isPrivate: false },
    { province: "ha-noi", isPrivate: true },
  ])("requires an actual Vietnam province and public viewer opt-in: %j", async settings => {
    mocked.findSocialAccount.mockResolvedValue({ ...person(1), ...settings } as never);
    expect(await caller(1).social.provinceSuggestions()).toEqual({ viewerId: 1, status: "unavailable", people: [] });
    expect(mocked.sameProvinceCandidates).not.toHaveBeenCalled();
    expect(mocked.suggestionPeople).not.toHaveBeenCalled();
  });

  it("returns only current public same-province candidates, excluding stale/blocked/connected/hidden records", async () => {
    mocked.suggestionExclusions.mockResolvedValue(new Set([1, 2]));
    mocked.sameProvinceCandidates.mockResolvedValue([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    mocked.suggestionPeople.mockResolvedValue([
      person(2), person(3, "da-nang"), { ...person(4), isPrivate: true },
      person(5), person(6), person(7), person(8), { ...person(9), email: "private@example.test" } as never,
    ]);
    mocked.relationsWith.mockResolvedValue(new Map([
      [5, { ...NO_RELATION, blockedByThem: true }],
      [6, { ...NO_RELATION, followPending: true }],
      [7, { ...NO_RELATION }],
      [9, { ...NO_RELATION }],
    ]));
    mocked.mutualFriendCounts.mockResolvedValue(new Map([[7, 2], [9, 5]]));
    const result = await caller(1).social.provinceSuggestions();
    expect(result.status).toBe("ready");
    expect(result.viewerId).toBe(1);
    expect(result.people.map(row => row.id)).toEqual([9, 7]);
    expect(result.people[0].reasons).toEqual([{ kind: "province", province: "ha-noi" }]);
    expect(result.people[0]).not.toHaveProperty("province");
    expect(result.people[0]).not.toHaveProperty("email");
    expect(mocked.sameProvinceCandidates).toHaveBeenCalledWith(1, "ha-noi", new Set([1, 2]));
    expect(mocked.suggestionPeople).toHaveBeenCalledWith([3, 4, 5, 6, 7, 8, 9]);
    expect(getWcaMyCompetitions).not.toHaveBeenCalled();
    expect(mocked.sharedCompetitionCandidates).not.toHaveBeenCalled();
    expect(mocked.sharedGroupCandidates).not.toHaveBeenCalled();
  });

  it("rate-limits province discovery using the existing social search read budget", async () => {
    mocked.findSocialAccount.mockResolvedValue({ ...person(88), isPrivate: true } as never);
    const requesting = caller(88);
    for (let i = 0; i < 120; i++) await requesting.social.provinceSuggestions();
    await expect(requesting.social.provinceSuggestions()).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(mocked.sameProvinceCandidates).not.toHaveBeenCalled();
  });

  it.each([
    { province: "ha-noi", isPrivate: true },
    { province: "da-nang", isPrivate: false },
    { province: "", isPrivate: false },
  ])("does not return a stale location list after the viewer changes publication: %j", async settings => {
    mocked.findSocialAccount.mockResolvedValueOnce(person(1) as never)
      .mockResolvedValueOnce({ ...person(1), ...settings } as never);
    mocked.sameProvinceCandidates.mockResolvedValue([4]);
    mocked.suggestionPeople.mockResolvedValue([person(4)]);
    expect(await caller(1).social.provinceSuggestions()).toEqual({ viewerId: 1, status: "unavailable", people: [] });
  });

  it("caps suggestions before returning and never fetches WCA data for province discovery", async () => {
    const ids = Array.from({ length: 14 }, (_, i) => i + 2);
    mocked.sameProvinceCandidates.mockResolvedValue(ids);
    mocked.suggestionPeople.mockResolvedValue(ids.map(id => person(id)));
    mocked.mutualFriendCounts.mockResolvedValue(new Map([[15, 5]]));
    const result = await caller(1).social.provinceSuggestions();
    expect(result.people).toHaveLength(12);
    expect(result.people[0].id).toBe(15);
    expect(getWcaMyCompetitions).not.toHaveBeenCalled();
    expect(mocked.saveWcaCompetitionLinks).not.toHaveBeenCalled();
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
