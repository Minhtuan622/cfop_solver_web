import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db/social")>("./db/social");
  const notifications = await vi.importActual<typeof import("./db/notifications")>("./db/notifications");
  const chat = await vi.importActual<typeof import("./db/chat")>("./db/chat");
  const admin = await vi.importActual<typeof import("./db/admin")>("./db/admin");
  const feed = await vi.importActual<typeof import("./db/feed")>("./db/feed");
  const groups = await vi.importActual<typeof import("./db/groups")>("./db/groups");
  const algorithms = await vi.importActual<typeof import("./db/algorithms")>("./db/algorithms");
  const competition = await vi.importActual<typeof import("./db/competition")>("./db/competition");
  const daily = await vi.importActual<typeof import("./db/daily")>("./db/daily");
  const dailyTalk = await vi.importActual<typeof import("./db/dailyTalk")>("./db/dailyTalk");
  const mocked = Object.fromEntries(
    Object.entries({ ...daily, ...dailyTalk, ...algorithms, ...competition, ...groups, ...feed, ...admin, ...chat, ...notifications, ...actual }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
  return mocked;
});
vi.mock("./services/notifications", () => ({ queueNotification: vi.fn() }));

import { appRouter } from "./routers";
import * as db from "./db";
import { NO_RELATION } from "./db/social";
import { queueNotification } from "./services/notifications";

const mocked = vi.mocked(db);

function caller(accountId: number | null) {
  return appRouter.createCaller({
    cfopAccount: accountId === null ? null : { id: accountId },
    req: { headers: {}, socket: { remoteAddress: `10.0.${accountId ?? 0}.1` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

function account(id: number, extra: Partial<Awaited<ReturnType<typeof db.findSocialAccount>>> = {}) {
  return {
    id,
    displayName: `Người ${id}`,
    avatarUrl: "",
    wcaId: null,
    isPrivate: false,
    bio: "Giải 3x3",
    province: "ha-noi",
    messagePolicy: "friends" as const,
    activityVisibility: "everyone" as const,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.relationBetween.mockResolvedValue(NO_RELATION);
  mocked.isBlockedEitherWay.mockResolvedValue(false);
  mocked.areFriends.mockResolvedValue(false);
  mocked.findFriendRequest.mockResolvedValue(null);
  mocked.socialCounts.mockResolvedValue({ followers: 3, following: 2, friends: 1 });
  mocked.mutualFriendCounts.mockResolvedValue(new Map());
  mocked.mutualFriendsPreview.mockResolvedValue([]);
  mocked.sharedGroups.mockResolvedValue({ count: 0, groups: [] });
});

describe("social profile", () => {
  it("shows a public profile with counts to anyone", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    const profile = await caller(null).social.profile({ accountId: 5 });
    expect(profile.limited).toBe(false);
    expect(profile).toMatchObject({ bio: "Giải 3x3", counts: { followers: 3 } });
  });

  it("shows friends and groups shared with the viewer", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.mutualFriendCounts.mockResolvedValue(new Map([[5, 4]]));
    mocked.mutualFriendsPreview.mockResolvedValue([{ id: 7, displayName: "Lan", avatarUrl: "", wcaId: null, isPrivate: false }]);
    mocked.sharedGroups.mockResolvedValue({ count: 2, groups: [{ id: 10, name: "CLB Sài Gòn" }] });
    const profile = await caller(9).social.profile({ accountId: 5 });
    expect(profile).toMatchObject({ mutual: { friendCount: 4, friends: [{ id: 7 }], groupCount: 2, groups: [{ id: 10, name: "CLB Sài Gòn" }] } });
    expect(mocked.mutualFriendsPreview).toHaveBeenCalledWith(9, 5);
    expect(await caller(null).social.profile({ accountId: 5 })).toMatchObject({ mutual: null });
  });

  it("only shows name and avatar of a private account to strangers", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5, { isPrivate: true }));
    const profile = await caller(9).social.profile({ accountId: 5 });
    expect(profile.limited).toBe(true);
    expect(profile).not.toHaveProperty("bio");
    expect(profile).not.toHaveProperty("counts");
  });

  it("opens a private account to an approved follower", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5, { isPrivate: true }));
    mocked.relationBetween.mockResolvedValue({ ...NO_RELATION, following: true });
    expect((await caller(9).social.profile({ accountId: 5 })).limited).toBe(false);
  });

  it("hides the profile from someone the owner blocked", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.relationBetween.mockResolvedValue({ ...NO_RELATION, blockedByThem: true });
    await expect(caller(9).social.profile({ accountId: 5 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lets friends message when the policy is friends only", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    expect((await caller(9).social.profile({ accountId: 5 })).canMessage).toBe(false);
    mocked.relationBetween.mockResolvedValue({ ...NO_RELATION, friend: true });
    expect((await caller(9).social.profile({ accountId: 5 })).canMessage).toBe(true);
  });
});

describe("follow and friends", () => {
  it("needs a signed-in account", async () => {
    await expect(caller(null).social.follow({ accountId: 5 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("follows a public account straight away and a private one as a request", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    await caller(9).social.follow({ accountId: 5 });
    expect(mocked.saveFollow).toHaveBeenLastCalledWith(9, 5, false);
    expect(queueNotification).toHaveBeenLastCalledWith({ kind: "follow", actorId: 9, recipients: [5] });

    mocked.findSocialAccount.mockResolvedValue(account(5, { isPrivate: true }));
    await caller(9).social.follow({ accountId: 5 });
    expect(mocked.saveFollow).toHaveBeenLastCalledWith(9, 5, true);
    expect(queueNotification).toHaveBeenLastCalledWith({ kind: "follow_request", actorId: 9, recipients: [5] });
  });

  it("does not notify again when following someone already followed", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.findFollow.mockResolvedValue({ followerId: 9, followeeId: 5, pending: false, createdAt: new Date() } as never);
    await caller(9).social.follow({ accountId: 5 });
    expect(queueNotification).not.toHaveBeenCalled();
  });

  it("clears the follow notification after an unfollow", async () => {
    await caller(9).social.unfollow({ accountId: 5 });
    expect(mocked.deleteNotificationGroup).toHaveBeenCalled();
  });

  it("lets a friend follow a private account without waiting", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5, { isPrivate: true }));
    mocked.areFriends.mockResolvedValue(true);
    await caller(9).social.follow({ accountId: 5 });
    expect(mocked.saveFollow).toHaveBeenLastCalledWith(9, 5, false);
  });

  it("refuses to follow yourself or someone in a block", async () => {
    await expect(caller(5).social.follow({ accountId: 5 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.isBlockedEitherWay.mockResolvedValue(true);
    await expect(caller(9).social.follow({ accountId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.saveFollow).not.toHaveBeenCalled();
  });

  it("turns a request into a friendship when the other side already asked", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.findFriendRequest.mockImplementation(async (from, to) => (from === 5 && to === 9 ? { fromId: 5, toId: 9, createdAt: new Date() } : null));
    await caller(9).social.sendFriendRequest({ accountId: 5 });
    expect(mocked.createFriendship).toHaveBeenCalledWith(9, 5);
    expect(mocked.createFriendRequest).not.toHaveBeenCalled();
    expect(queueNotification).toHaveBeenCalledWith({ kind: "friend_accept", actorId: 9, recipients: [5] });
  });

  it("caps open outgoing friend requests", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.countOutgoingFriendRequests.mockResolvedValue(200);
    await expect(caller(9).social.sendFriendRequest({ accountId: 5 })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("accepts only a request that exists", async () => {
    await expect(caller(9).social.respondFriendRequest({ accountId: 5, accept: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.findFriendRequest.mockResolvedValue({ fromId: 5, toId: 9, createdAt: new Date() });
    mocked.findSocialAccount.mockResolvedValue(account(5));
    await caller(9).social.respondFriendRequest({ accountId: 5, accept: true });
    expect(mocked.createFriendship).toHaveBeenCalledWith(9, 5);
    await caller(9).social.respondFriendRequest({ accountId: 5, accept: false });
    expect(mocked.deleteFriendRequest).toHaveBeenCalledWith(5, 9);
  });

  it("approves or declines a pending follow request", async () => {
    mocked.findFollow.mockResolvedValue({ followerId: 5, followeeId: 9, pending: true, createdAt: new Date() });
    await caller(9).social.respondFollowRequest({ accountId: 5, accept: true });
    expect(mocked.approveFollow).toHaveBeenCalledWith(5, 9);
    await caller(9).social.respondFollowRequest({ accountId: 5, accept: false });
    expect(mocked.deleteFollow).toHaveBeenCalledWith(5, 9);
  });
});

describe("block and report", () => {
  it("blocks an existing account", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    await caller(9).social.block({ accountId: 5 });
    expect(mocked.blockAccount).toHaveBeenCalledWith(9, 5);
  });

  it("does not add a second open report on the same person", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.findOpenReport.mockResolvedValue({ id: 1 });
    await caller(9).social.report({ targetType: "account", targetId: 5, reason: "spam", details: "" });
    expect(mocked.createReport).not.toHaveBeenCalled();

    mocked.findOpenReport.mockResolvedValue(null);
    mocked.countReportsSince.mockResolvedValue(0);
    await caller(9).social.report({ targetType: "account", targetId: 5, reason: "harassment", details: "nói tục" });
    expect(mocked.createReport).toHaveBeenCalledWith({ reporterId: 9, targetType: "account", targetId: 5, reason: "harassment", details: "nói tục" });
  });

  it("reports a chat message only while the reporter can read it", async () => {
    const message = { id: 77, conversationId: 12, accountId: 5, content: "mua acc không", createdAt: new Date(), hiddenAt: null };
    mocked.findChatMessage.mockResolvedValue(message);
    mocked.canViewConversation.mockResolvedValue(true);
    mocked.isBlockedEitherWay.mockResolvedValue(false);
    mocked.findOpenReport.mockResolvedValue(null);
    mocked.countReportsSince.mockResolvedValue(0);
    await caller(9).social.report({ targetType: "message", targetId: 77, reason: "spam", details: "" });
    expect(mocked.canViewConversation).toHaveBeenCalledWith(12, 9);
    expect(mocked.createReport).toHaveBeenCalledWith({ reporterId: 9, targetType: "message", targetId: 77, reason: "spam", details: "" });

    mocked.createReport.mockClear();
    mocked.canViewConversation.mockResolvedValue(false);
    await expect(caller(9).social.report({ targetType: "message", targetId: 77, reason: "spam", details: "" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.canViewConversation.mockResolvedValue(true);
    mocked.findChatMessage.mockResolvedValue({ ...message, hiddenAt: new Date() });
    await expect(caller(9).social.report({ targetType: "message", targetId: 77, reason: "spam", details: "" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.findChatMessage.mockResolvedValue({ ...message, accountId: 9 });
    await expect(caller(9).social.report({ targetType: "message", targetId: 77, reason: "spam", details: "" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.createReport).not.toHaveBeenCalled();
  });

  it("reports a shared algorithm, even after its author deleted the account, but not a hidden one", async () => {
    mocked.findAlgorithmSubmissionById.mockResolvedValue({ id: 3, status: "approved", accountId: null } as never);
    await caller(9).social.report({ targetType: "algorithm", targetId: 3, reason: "spam", details: "" });
    expect(mocked.createReport).toHaveBeenCalledWith({ reporterId: 9, targetType: "algorithm", targetId: 3, reason: "spam", details: "" });
    mocked.findAlgorithmSubmissionById.mockResolvedValue({ id: 3, status: "hidden", accountId: 5 } as never);
    await expect(caller(9).social.report({ targetType: "algorithm", targetId: 3, reason: "spam", details: "" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("reports a room chat line only for someone who is in that room", async () => {
    mocked.findCompetitionMessage.mockResolvedValue({ id: 8, roomId: 2, accountId: 5, hiddenAt: null } as never);
    mocked.findCompetitionMember.mockResolvedValue(undefined as never);
    await expect(caller(9).social.report({ targetType: "roomMessage", targetId: 8, reason: "spam", details: "" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.findCompetitionMember.mockResolvedValue({ role: "spectator", removedAt: new Date() } as never);
    await expect(caller(9).social.report({ targetType: "roomMessage", targetId: 8, reason: "spam", details: "" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.findCompetitionMember.mockResolvedValue({ role: "player", removedAt: null } as never);
    await caller(9).social.report({ targetType: "roomMessage", targetId: 8, reason: "spam", details: "" });
    expect(mocked.createReport).toHaveBeenCalledWith({ reporterId: 9, targetType: "roomMessage", targetId: 8, reason: "spam", details: "" });
  });

  it("reports a daily discussion line only for someone who submitted that day", async () => {
    mocked.findDailyTalk.mockResolvedValue({ id: 4, accountId: 5, dateKey: "2027-01-01", eventId: "333", hiddenAt: null } as never);
    mocked.findDailyResult.mockResolvedValue(null);
    await expect(caller(9).social.report({ targetType: "dailyComment", targetId: 4, reason: "spam", details: "" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.findDailyResult.mockResolvedValue({ id: 1 } as never);
    await caller(9).social.report({ targetType: "dailyComment", targetId: 4, reason: "spam", details: "" });
    expect(mocked.createReport).toHaveBeenCalledWith({ reporterId: 9, targetType: "dailyComment", targetId: 4, reason: "spam", details: "" });
  });

  it("auto-hides a comment once enough different people report it", async () => {
    const comment = { id: 40, postId: 5, accountId: 6, content: "mua hàng đi", hiddenAt: null };
    mocked.findFeedComment.mockResolvedValue(comment as never);
    mocked.findVisibleFeedPost.mockResolvedValue({ id: 5, accountId: 6 } as never);
    mocked.findOpenReport.mockResolvedValue(null);
    mocked.countReportsSince.mockResolvedValue(0);
    mocked.reportTargetPreviews.mockResolvedValue(() => ({ author: account(6), text: "mua hàng đi", hiddenAt: null, postId: 5, gone: false }) as never);
    mocked.findSocialAccountForAdmin.mockResolvedValue({ ...account(6), email: "six@example.com", lockedAt: null } as never);

    mocked.countOpenReporters.mockResolvedValue(2);
    await caller(7).social.report({ targetType: "comment", targetId: 40, reason: "spam", details: "" });
    expect(mocked.setContentHidden).not.toHaveBeenCalled();

    mocked.countOpenReporters.mockResolvedValue(3);
    await caller(8).social.report({ targetType: "comment", targetId: 40, reason: "spam", details: "" });
    expect(mocked.setContentHidden).toHaveBeenCalledWith("comment", 40, true);
    expect(mocked.markReportsAutoHidden).toHaveBeenCalledWith("comment", 40);
    // Chỉ tính người có tài khoản tạo từ ít nhất một ngày trước.
    const cutoff = mocked.countOpenReporters.mock.calls.at(-1)?.[2] as Date;
    expect(Date.now() - cutoff.getTime()).toBeGreaterThanOrEqual(24 * 60 * 60 * 1000 - 1000);
  });

  it("never auto-hides accounts or groups, and a failed auto-hide still keeps the report", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.findOpenReport.mockResolvedValue(null);
    mocked.countReportsSince.mockResolvedValue(0);
    mocked.countOpenReporters.mockResolvedValue(10);
    await caller(6).social.report({ targetType: "account", targetId: 5, reason: "spam", details: "" });
    expect(mocked.countOpenReporters).not.toHaveBeenCalled();

    const comment = { id: 41, postId: 5, accountId: 6, content: "x", hiddenAt: null };
    mocked.findFeedComment.mockResolvedValue(comment as never);
    mocked.findVisibleFeedPost.mockResolvedValue({ id: 5, accountId: 6 } as never);
    mocked.countOpenReporters.mockRejectedValue(new Error("db down"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(caller(4).social.report({ targetType: "comment", targetId: 41, reason: "spam", details: "" })).resolves.toEqual({ success: true });
    expect(mocked.createReport).toHaveBeenCalledWith(expect.objectContaining({ targetType: "comment", targetId: 41 }));
    warn.mockRestore();
  });

  it("limits reports per day", async () => {
    mocked.findSocialAccount.mockResolvedValue(account(5));
    mocked.findOpenReport.mockResolvedValue(null);
    mocked.countReportsSince.mockResolvedValue(30);
    await expect(caller(9).social.report({ targetType: "account", targetId: 5, reason: "spam", details: "" })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });
});

describe("privacy settings", () => {
  it("accepts a known province and rejects others", async () => {
    mocked.updateSocialPrivacy.mockImplementation(async (_id, patch) => ({ province: "", isPrivate: false, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true, ...patch }));
    const input = { province: "ho-chi-minh", isPrivate: true, messagePolicy: "friends" as const, activityVisibility: "everyone" as const };
    expect(await caller(9).social.updatePrivacy(input)).toEqual({ ...input, autoPostAchievements: true });
    await expect(caller(9).social.updatePrivacy({ ...input, province: "atlantis" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
  it("changes only requested privacy fields while keeping a later withdrawal in another caller",async()=>{
    let current: db.SocialPrivacy = { province:"ha-noi", isPrivate:false, messagePolicy:"everyone", activityVisibility:"everyone", autoPostAchievements:false };
    mocked.updateSocialPrivacy.mockImplementation(async(_account,patch)=>{
      current={...current,...patch};
      return current;
    });
    const first=caller(9), second=caller(9);
    expect(await first.social.updatePrivacy({province:""})).toMatchObject({province:"",messagePolicy:"everyone"});
    expect(await second.social.updatePrivacy({messagePolicy:"friends"})).toMatchObject({province:"",messagePolicy:"friends",autoPostAchievements:false});
    expect(mocked.updateSocialPrivacy).toHaveBeenNthCalledWith(1,9,{province:""});
    expect(mocked.updateSocialPrivacy).toHaveBeenNthCalledWith(2,9,{messagePolicy:"friends"});
  });
  it("keeps validation and authentication for partial privacy edits",async()=>{
    const current={province:"",isPrivate:true,messagePolicy:"friends" as const,activityVisibility:"everyone" as const,autoPostAchievements:false};
    mocked.updateSocialPrivacy.mockResolvedValue(current);
    await expect(caller(9).social.updatePrivacy({})).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(caller(9).social.updatePrivacy({province:undefined})).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(caller(9).social.updatePrivacy({unknown:true} as never)).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(caller(9).social.updatePrivacy({province:"atlantis"})).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(caller(9).social.updatePrivacy({isPrivate:null} as never)).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(caller(null).social.updatePrivacy({messagePolicy:"friends"})).rejects.toMatchObject({code:"UNAUTHORIZED"});
    expect(mocked.updateSocialPrivacy).not.toHaveBeenCalled();
    expect(await caller(9).social.updatePrivacy({autoPostAchievements:false})).toEqual(current);
    expect(mocked.updateSocialPrivacy).toHaveBeenCalledWith(9,{autoPostAchievements:false});
  });

});

describe("lists carry the viewer's relation", () => {
  const person = (id: number) => ({ id, displayName: `Người ${id}`, avatarUrl: null, wcaId: null, isPrivate: false });

  it("adds a relation to each search result for signed-in viewers only", async () => {
    mocked.searchSocialAccounts.mockResolvedValue([person(5), person(6)]);
    mocked.relationsWith.mockResolvedValue(new Map([[5, { ...NO_RELATION, friend: true }]]));
    const results = await caller(9).social.search({ query: "Người" });
    expect(results[0]?.relation).toMatchObject({ friend: true });
    expect(results[1]?.relation).toEqual(NO_RELATION);
    const guest = await caller(null).social.search({ query: "Người" });
    expect(guest.every(row => row.relation === null)).toBe(true);
  });

  it("adds relations and mutual friends to the overview", async () => {
    mocked.listFriends.mockResolvedValue([person(5)]);
    mocked.listFollowing.mockResolvedValue([person(5)]);
    mocked.listFollowers.mockResolvedValue([]);
    mocked.listIncomingFriendRequests.mockResolvedValue([person(7)]);
    mocked.listOutgoingFriendRequests.mockResolvedValue([]);
    mocked.listPendingFollowRequests.mockResolvedValue([]);
    mocked.mutualFriendCounts.mockResolvedValue(new Map([[7, 2]]));
    mocked.relationsWith.mockResolvedValue(new Map([
      [5, { ...NO_RELATION, friend: true, following: true }],
      [7, { ...NO_RELATION, requestReceived: true }],
    ]));
    const overview = await caller(9).social.overview();
    expect(overview.friends[0]?.relation).toMatchObject({ friend: true, following: true });
    expect(overview.incomingFriendRequests[0]).toMatchObject({ mutualFriends: 2, relation: { requestReceived: true } });
  });
});
