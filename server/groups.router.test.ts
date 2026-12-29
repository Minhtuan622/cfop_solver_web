import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { canInviteToGroup, canManageGroup, canRemoveGroupMember, type GroupRole } from "../shared/groups";

vi.mock("./db", async () => {
  const social = await vi.importActual<typeof import("./db/social")>("./db/social");
  const bests = await vi.importActual<typeof import("./db/personalBests")>("./db/personalBests");
  const groups = await vi.importActual<typeof import("./db/groups")>("./db/groups");
  const notifications = await vi.importActual<typeof import("./db/notifications")>("./db/notifications");
  const oh = await vi.importActual<typeof import("./db/ohChallenge")>("./db/ohChallenge");
  return Object.fromEntries(
    Object.entries({ ...notifications, ...social, ...bests, ...groups, ...oh }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
});
vi.mock("./services/notifications", () => ({ queueNotification: vi.fn() }));
vi.mock("./services/groupEvents", () => ({ GROUP_EVENT_REMIND_AHEAD_MS: 3_600_000, queueGroupEventCreated: vi.fn(), queueGroupEventChanged: vi.fn() }));
vi.mock("./services/ohChallenge", () => ({ ohWeekScrambles: vi.fn(async () => ["R U", "F2", "L'", "B", "D2"]) }));

import { appRouter } from "./routers";
import * as db from "./db";
import { queueGroupEventChanged, queueGroupEventCreated } from "./services/groupEvents";

const mocked = vi.mocked(db);

function caller(accountId: number | null) {
  return appRouter.createCaller({
    cfopAccount: accountId === null ? null : { id: accountId },
    req: { headers: {}, socket: { remoteAddress: `10.3.${accountId ?? 0}.1` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

const person = (id: number) => ({ id, displayName: `Người ${id}`, avatarUrl: "", wcaId: null, isPrivate: false });
const group = (overrides: Partial<db.GroupSummary> = {}): db.GroupSummary => ({
  id: 5,
  name: "CLB Rubik Sài Gòn",
  description: "",
  joinPolicy: "open",
  ownerId: 1,
  memberCount: 3,
  createdAt: new Date(0),
  ...overrides,
});
let roles: Record<number, GroupRole>;

beforeEach(() => {
  vi.clearAllMocks();
  roles = { 1: "owner", 2: "admin", 3: "member" };
  mocked.findGroup.mockResolvedValue(group());
  mocked.groupRole.mockImplementation(async (_groupId, accountId) => roles[accountId] ?? null);
  mocked.isBlockedEitherWay.mockResolvedValue(false);
  mocked.areFriends.mockResolvedValue(true);
  mocked.findGroupInvite.mockResolvedValue(null);
  mocked.countOwnedGroups.mockResolvedValue(0);
  mocked.countJoinedGroups.mockResolvedValue(0);
  mocked.groupMembersAmong.mockResolvedValue(new Set());
  mocked.updateGroupEvent.mockResolvedValue("ok");
  mocked.deleteGroupEvent.mockResolvedValue("ok");
  mocked.accountsWithStaleBests.mockResolvedValue([]);
});

describe("group role rules", () => {
  it("lets owners and admins manage, and only owners remove admins", () => {
    expect(canManageGroup("owner")).toBe(true);
    expect(canManageGroup("admin")).toBe(true);
    expect(canManageGroup("member")).toBe(false);
    expect(canManageGroup(null)).toBe(false);
    expect(canRemoveGroupMember("owner", "admin")).toBe(true);
    expect(canRemoveGroupMember("owner", "owner")).toBe(false);
    expect(canRemoveGroupMember("admin", "member")).toBe(true);
    expect(canRemoveGroupMember("admin", "admin")).toBe(false);
    expect(canRemoveGroupMember("member", "member")).toBe(false);
  });

  it("lets any member invite to an open group but only managers to an invite group", () => {
    expect(canInviteToGroup("member", "open")).toBe(true);
    expect(canInviteToGroup("member", "invite")).toBe(false);
    expect(canInviteToGroup("admin", "invite")).toBe(true);
    expect(canInviteToGroup(null, "open")).toBe(false);
  });
});

describe("groups.create", () => {
  it("creates a group owned by me", async () => {
    mocked.createGroup.mockResolvedValue(9);
    await expect(caller(4).groups.create({ name: "  Nhóm OH  ", description: "", joinPolicy: "invite" })).resolves.toEqual({ id: 9 });
    expect(mocked.createGroup).toHaveBeenCalledWith({ ownerId: 4, name: "Nhóm OH", description: "", joinPolicy: "invite" });
  });

  it("stops at five owned groups", async () => {
    mocked.countOwnedGroups.mockResolvedValue(5);
    await expect(caller(4).groups.create({ name: "Nhóm 6", joinPolicy: "open" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.createGroup).not.toHaveBeenCalled();
  });

  it("needs an account", async () => {
    await expect(caller(null).groups.create({ name: "Nhóm", joinPolicy: "open" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("groups.search discovery", () => {
  it("uses only the authenticated caller for opt-in membership exclusion, and preserves old and guest behavior", async () => {
    mocked.searchGroups.mockResolvedValue([group()]);
    await expect(caller(7).groups.search({ query: "  Club  ", excludeJoined: true })).resolves.toMatchObject([{ id: 5 }]);
    expect(mocked.searchGroups).toHaveBeenLastCalledWith("Club", 7, undefined, true);
    await caller(7).groups.search({ query: "Club" });
    expect(mocked.searchGroups).toHaveBeenLastCalledWith("Club", 7, undefined, false);
    await caller(null).groups.search({ query: "Club", excludeJoined: true });
    expect(mocked.searchGroups).toHaveBeenLastCalledWith("Club", null, undefined, false);
    await caller(null).groups.search({ query: "" });
    expect(mocked.searchGroups).toHaveBeenLastCalledWith("", null, undefined, false);
    // A caller cannot select someone else's account to filter.
    await caller(7).groups.search({ query: "Club", excludeJoined: true, viewerId: 42 } as never);
    expect(mocked.searchGroups).toHaveBeenLastCalledWith("Club", 7, undefined, true);
  });
});

describe("groups.get", () => {
  it("shows an open group to anyone, read only", async () => {
    await expect(caller(null).groups.get({ groupId: 5 })).resolves.toMatchObject({ id: 5, myRole: null, canRead: true, invited: false });
  });

  it("hides posts of an invite group from people outside it but tells them about their invite", async () => {
    mocked.findGroup.mockResolvedValue(group({ joinPolicy: "invite" }));
    mocked.findGroupInvite.mockResolvedValue({ id: 1 } as Awaited<ReturnType<typeof db.findGroupInvite>>);
    await expect(caller(7).groups.get({ groupId: 5 })).resolves.toMatchObject({ canRead: false, invited: true });
    await expect(caller(7).groups.members({ groupId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("treats the group as missing when its owner and I block each other", async () => {
    mocked.isBlockedEitherWay.mockResolvedValue(true);
    await expect(caller(7).groups.get({ groupId: 5 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("joining and leaving", () => {
  it("joins an open group", async () => {
    await expect(caller(7).groups.join({ groupId: 5 })).resolves.toEqual({ role: "member" });
    expect(mocked.addGroupMember).toHaveBeenCalledWith(5, 7);
  });

  it("needs an invite for an invite group", async () => {
    mocked.findGroup.mockResolvedValue(group({ joinPolicy: "invite" }));
    await expect(caller(7).groups.join({ groupId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.findGroupInvite.mockResolvedValue({ id: 1 } as Awaited<ReturnType<typeof db.findGroupInvite>>);
    await expect(caller(7).groups.join({ groupId: 5 })).resolves.toEqual({ role: "member" });
  });

  it("stops at fifty joined groups", async () => {
    mocked.countJoinedGroups.mockResolvedValue(50);
    await expect(caller(7).groups.join({ groupId: 5 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.addGroupMember).not.toHaveBeenCalled();
  });

  it("keeps the owner in until they hand the group over", async () => {
    await expect(caller(1).groups.leave({ groupId: 5 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(3).groups.leave({ groupId: 5 })).resolves.toEqual({ success: true });
    expect(mocked.removeGroupMember).toHaveBeenCalledWith(5, 3);
  });
});

describe("managing a group", () => {
  it("lets admins edit but only the owner delete", async () => {
    await expect(caller(2).groups.update({ groupId: 5, name: "Tên mới", description: "Chào", joinPolicy: "open" })).resolves.toEqual({ success: true });
    await expect(caller(3).groups.update({ groupId: 5, name: "Tên mới", joinPolicy: "open" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(2).groups.delete({ groupId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(1).groups.delete({ groupId: 5 })).resolves.toEqual({ success: true });
    expect(mocked.deleteGroup).toHaveBeenCalledWith(5);
  });

  it("lets admins remove members but not other admins or the owner", async () => {
    await expect(caller(2).groups.removeMember({ groupId: 5, accountId: 3 })).resolves.toEqual({ success: true });
    roles[4] = "admin";
    await expect(caller(2).groups.removeMember({ groupId: 5, accountId: 4 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(2).groups.removeMember({ groupId: 5, accountId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(1).groups.removeMember({ groupId: 5, accountId: 4 })).resolves.toEqual({ success: true });
  });

  it("lets only the owner change roles and hand over the group", async () => {
    await expect(caller(2).groups.setRole({ groupId: 5, accountId: 3, role: "admin" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(1).groups.setRole({ groupId: 5, accountId: 3, role: "admin" })).resolves.toEqual({ success: true });
    expect(mocked.setGroupMemberRole).toHaveBeenCalledWith(5, 3, "admin");
    await expect(caller(1).groups.transferOwnership({ groupId: 5, accountId: 3 })).resolves.toEqual({ success: true });
    expect(mocked.transferGroupOwnership).toHaveBeenCalledWith(5, 1, 3);
  });

  it("won't hand a group to someone who already owns five", async () => {
    mocked.countOwnedGroups.mockResolvedValue(5);
    await expect(caller(1).groups.transferOwnership({ groupId: 5, accountId: 3 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocked.transferGroupOwnership).not.toHaveBeenCalled();
  });
});

describe("groups.invite", () => {
  it("invites only friends who are not in the group and not blocked", async () => {
    mocked.groupMembersAmong.mockResolvedValue(new Set([8]));
    mocked.areFriends.mockImplementation(async (_me, other) => other !== 9);
    mocked.isBlockedEitherWay.mockImplementation(async (_me, other) => other === 10);
    await expect(caller(3).groups.invite({ groupId: 5, accountIds: [7, 8, 9, 10, 3] })).resolves.toEqual({ sent: 1 });
    expect(mocked.saveGroupInvite).toHaveBeenCalledTimes(1);
    expect(mocked.saveGroupInvite).toHaveBeenCalledWith(5, 3, 7);
  });

  it("lets only managers invite to an invite group", async () => {
    mocked.findGroup.mockResolvedValue(group({ joinPolicy: "invite" }));
    await expect(caller(3).groups.invite({ groupId: 5, accountIds: [7] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(2).groups.invite({ groupId: 5, accountIds: [7] })).resolves.toEqual({ sent: 1 });
  });

  it("refuses when nobody can be invited", async () => {
    mocked.areFriends.mockResolvedValue(false);
    await expect(caller(3).groups.invite({ groupId: 5, accountIds: [7] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("groups.leaderboard", () => {
  it("ranks the members I can see", async () => {
    mocked.listGroupMembers.mockResolvedValue([
      { person: person(1), role: "owner", joinedAt: new Date(0) },
      { person: person(3), role: "member", joinedAt: new Date(0) },
    ]);
    mocked.listBestsFor.mockResolvedValue([
      { accountId: 1, singleMs: 12000, averageMs: null },
      { accountId: 3, singleMs: 9000, averageMs: null },
    ]);
    const board = await caller(3).groups.leaderboard({ groupId: 5, eventId: "333", type: "single" });
    expect(board.memberCount).toBe(2);
    expect(board.rows.map(row => [row.rank, row.person.id, row.isMe])).toEqual([[1, 3, true], [2, 1, false]]);
  });
});

describe("weekly 3x3 OH challenge", () => {
  const attempts = [12000, 13000, 11000, 15000, 14000].map(elapsedMs => ({ elapsedMs, penalty: "none" as const }));

  beforeEach(() => {
    mocked.findOhWeeklyResult.mockResolvedValue(null);
    mocked.countGroupOhResults.mockResolvedValue(0);
    mocked.topGroupOhResults.mockResolvedValue([]);
  });

  it("lets a member submit once with the Ao5 worked out on the server", async () => {
    const { ohWeekStart } = await import("../shared/ohChallenge");
    mocked.insertOhWeeklyResult.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const result = await caller(3).groups.submitOhWeek({ groupId: 7, weekStart: ohWeekStart(), attempts });
    expect(result).toEqual({ averageMs: 13000, bestMs: 11000 });
    expect(mocked.insertOhWeeklyResult).toHaveBeenCalledWith(expect.objectContaining({ accountId: 3, averageMs: 13000, bestMs: 11000 }));
    await expect(caller(3).groups.submitOhWeek({ groupId: 7, weekStart: ohWeekStart(), attempts })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("refuses outsiders, stale weeks and impossible times", async () => {
    const { ohWeekStart } = await import("../shared/ohChallenge");
    await expect(caller(9).groups.submitOhWeek({ groupId: 7, weekStart: ohWeekStart(), attempts })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).groups.submitOhWeek({ groupId: 7, weekStart: "2020-01-06", attempts })).rejects.toThrow("Tuần thử thách đã sang tuần mới");
    const fast = attempts.map((attempt, index) => (index ? attempt : { elapsedMs: 900, penalty: "none" as const }));
    await expect(caller(3).groups.submitOhWeek({ groupId: 7, weekStart: ohWeekStart(), attempts: fast })).rejects.toThrow("nhanh bất thường");
    expect(mocked.insertOhWeeklyResult).not.toHaveBeenCalled();
  });

  it("stores DNF averages so they sort last and shows them as DNF", async () => {
    const { ohWeekStart, OH_DNF_RANK_MS } = await import("../shared/ohChallenge");
    mocked.insertOhWeeklyResult.mockResolvedValue(true);
    const dnfs = attempts.map((attempt, index) => (index < 2 ? { elapsedMs: 0, penalty: "DNF" as const } : attempt));
    const result = await caller(2).groups.submitOhWeek({ groupId: 7, weekStart: ohWeekStart(), attempts: dnfs });
    expect(result.averageMs).toBeNull();
    expect(mocked.insertOhWeeklyResult).toHaveBeenCalledWith(expect.objectContaining({ averageMs: OH_DNF_RANK_MS }));
  });

  it("returns scrambles, my result with rank and the group board", async () => {
    mocked.findOhWeeklyResult.mockResolvedValue({ id: 1, accountId: 3, weekStart: "x", attempts, averageMs: 13000, bestMs: 11000, submittedAt: new Date() });
    mocked.countGroupOhResults.mockResolvedValue(30);
    mocked.topGroupOhResults.mockResolvedValue([{ accountId: 2, displayName: "B", avatarUrl: null, attempts, averageMs: 12000, bestMs: 11000 }]);
    mocked.groupOhRankOf.mockResolvedValue(25);
    const week = await caller(3).groups.ohWeek({ groupId: 77 });
    expect(week.scrambles).toHaveLength(5);
    expect(week.mine).toMatchObject({ averageMs: 13000, rank: 25 });
    expect(week.rows[0]).toMatchObject({ rank: 1, isMe: false, averageMs: 12000 });
    expect(week.total).toBe(30);
  });
});

describe("group training sessions", () => {
  const event = (extra: Record<string, unknown> = {}) =>
    ({ id: 40, groupId: 10, creatorId: 3, title: "Tập OH", place: "", startsAt: new Date(Date.now() + 86_400_000), goingCount: 1, createdAt: new Date(), ...extra }) as never;

  it("lets members plan a session in the future and joins its organizer", async () => {
    mocked.countUpcomingGroupEvents.mockResolvedValue(0);
    mocked.insertGroupEvent.mockResolvedValue(40);
    const startsAt = Date.now() + 86_400_000;
    await expect(caller(3).groups.createEvent({ groupId: 10, title: "  Tập OH  ", place: "Quận 3", startsAt })).resolves.toEqual({ id: 40 });
    expect(mocked.insertGroupEvent).toHaveBeenCalledWith({ groupId: 10, creatorId: 3, title: "Tập OH", place: "Quận 3", startsAt: new Date(startsAt), remindedAt: null });
    expect(queueGroupEventCreated).toHaveBeenCalledWith({ id: 40, groupId: 10, creatorId: 3, title: "Tập OH", place: "Quận 3" });
    // Hẹn sát giờ thì coi như đã nhắc, để người tham gia không nhận hai thông báo liền nhau.
    const soon = Date.now() + 20 * 60_000;
    await caller(3).groups.createEvent({ groupId: 10, title: "Tập OH", startsAt: soon });
    expect(mocked.insertGroupEvent).toHaveBeenLastCalledWith(expect.objectContaining({ remindedAt: expect.any(Date) }));
    await expect(caller(9).groups.createEvent({ groupId: 10, title: "Tập OH", startsAt })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).groups.createEvent({ groupId: 10, title: "Tập OH", startsAt: Date.now() - 1000 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocked.countUpcomingGroupEvents.mockResolvedValue(20);
    await expect(caller(3).groups.createEvent({ groupId: 10, title: "Tập OH", startsAt })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("lets the organizer move a session and tells people going", async () => {
    mocked.findGroupEvent.mockResolvedValue(event({ remindedAt: null }));
    const later = Date.now() + 2 * 86_400_000;
    await caller(3).groups.editEvent({ eventId: 40, title: "Tập OH tối Chủ nhật", place: "Quận 1", startsAt: later });
    expect(mocked.updateGroupEvent).toHaveBeenCalledWith(40, { groupId: 10, accountId: 3 }, { title: "Tập OH tối Chủ nhật", place: "Quận 1", startsAt: new Date(later), remindedAt: null });
    expect(queueGroupEventChanged).toHaveBeenCalledWith({ id: 40, groupId: 10, creatorId: 3, title: "Tập OH tối Chủ nhật", place: "Quận 1" });
    await expect(caller(9).groups.editEvent({ eventId: 40, title: "Đổi", startsAt: later })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("revokes a former organizer's management rights after leaving or removal", async () => {
    mocked.findGroup.mockResolvedValue(group({ joinPolicy: "invite" }));
    mocked.findGroupEvent.mockResolvedValue(event({ remindedAt: null }));
    const later = Date.now() + 2 * 86_400_000;
    const patch = { eventId: 40, title: "Moved", place: "New location", startsAt: later };
    delete roles[3];
    await expect(caller(3).groups.events({ groupId: 10 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).groups.eventGoing({ eventId: 40 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).groups.editEvent(patch)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(3).groups.deleteEvent({ eventId: 40 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.listUpcomingGroupEvents).not.toHaveBeenCalled();
    expect(mocked.listGroupEventGoing).not.toHaveBeenCalled();
    expect(mocked.updateGroupEvent).not.toHaveBeenCalled();
    expect(mocked.deleteGroupEvent).not.toHaveBeenCalled();
    expect(queueGroupEventChanged).not.toHaveBeenCalled();

    // Public visibility does not restore management; current admins and owner
    // still can manage even when the original organizer has left.
    mocked.findGroup.mockResolvedValue(group({ joinPolicy: "open" }));
    mocked.listUpcomingGroupEvents.mockResolvedValue([
      { id: 40, groupId: 10, title: "Tập OH", place: "", startsAt: new Date(), goingCount: 1, creator: { id: 3, displayName: "C" }, going: true },
    ]);
    expect((await caller(3).groups.events({ groupId: 10 }))[0]).toMatchObject({ canEdit: false, canDelete: false });
    await expect(caller(3).groups.editEvent(patch)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(2).groups.editEvent(patch)).resolves.toEqual({ success: true });
    await expect(caller(1).groups.deleteEvent({ eventId: 40 })).resolves.toEqual({ success: true });
  });

  it("fails closed when the atomic write sees membership revoked after the router check", async () => {
    mocked.findGroupEvent.mockResolvedValue(event({ remindedAt: null }));
    const patch = { eventId: 40, title: "Moved", place: "New location", startsAt: Date.now() + 2 * 86_400_000 };
    mocked.updateGroupEvent.mockResolvedValueOnce("forbidden");
    await expect(caller(3).groups.editEvent(patch)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.updateGroupEvent).toHaveBeenCalledWith(40, { groupId: 10, accountId: 3 }, expect.anything());
    expect(queueGroupEventChanged).not.toHaveBeenCalled();
    mocked.deleteGroupEvent.mockResolvedValueOnce("forbidden");
    await expect(caller(3).groups.deleteEvent({ eventId: 40 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.updateGroupEvent.mockResolvedValueOnce("gone");
    await expect(caller(3).groups.editEvent(patch)).rejects.toMatchObject({ code: "NOT_FOUND" });
    mocked.deleteGroupEvent.mockResolvedValueOnce("gone");
    await expect(caller(3).groups.deleteEvent({ eventId: 40 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(queueGroupEventChanged).not.toHaveBeenCalled();
  });

  it("does not notify when only the name changes", async () => {
    const startsAt = new Date(Date.now() + 86_400_000);
    mocked.findGroupEvent.mockResolvedValue(event({ startsAt, remindedAt: null }));
    await caller(3).groups.editEvent({ eventId: 40, title: "Tập OH vui", startsAt: startsAt.getTime() });
    expect(queueGroupEventChanged).not.toHaveBeenCalled();
  });

  it("lists who is going for people who can read the group", async () => {
    mocked.findGroupEvent.mockResolvedValue(event({ goingCount: 2 }));
    mocked.listGroupEventGoing.mockResolvedValue([{ id: 3, displayName: "Tuấn", avatarUrl: "", wcaId: null, isPrivate: false }]);
    await expect(caller(2).groups.eventGoing({ eventId: 40 })).resolves.toMatchObject({ total: 2, people: [{ id: 3 }] });
  });

  it("lets members join and anyone leave a session", async () => {
    mocked.findGroupEvent.mockResolvedValue(event());
    mocked.setGroupEventRsvp.mockResolvedValue(2);
    await expect(caller(2).groups.rsvp({ eventId: 40, going: true })).resolves.toEqual({ going: true, goingCount: 2 });
    await expect(caller(9).groups.rsvp({ eventId: 40, going: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
    mocked.setGroupEventRsvp.mockResolvedValue(1);
    await expect(caller(9).groups.rsvp({ eventId: 40, going: false })).resolves.toEqual({ going: false, goingCount: 1 });
  });

  it("cancels a former member's RSVP without granting private attendee counts", async () => {
    mocked.findGroup.mockResolvedValue(group({ joinPolicy: "invite" }));
    mocked.findGroupEvent.mockResolvedValue(event({ goingCount: 41 }));
    mocked.setGroupEventRsvp.mockResolvedValue(40);
    delete roles[3];
    await expect(caller(3).groups.rsvp({ eventId: 40, going: false })).resolves.toEqual({ going: false, goingCount: null });
    expect(mocked.setGroupEventRsvp).toHaveBeenCalledWith(40, 3, false);
    // An unrelated signed-in user cannot probe the aggregate, either.
    await expect(caller(9).groups.rsvp({ eventId: 40, going: false })).resolves.toEqual({ going: false, goingCount: null });
    // A member retains the genuine count.
    await expect(caller(2).groups.rsvp({ eventId: 40, going: false })).resolves.toEqual({ going: false, goingCount: 40 });
    // Even a former participant blocked by the owner may cancel; no group
    // data is returned. A missing event has the same private cancellation response.
    mocked.isBlockedEitherWay.mockResolvedValue(true);
    await expect(caller(3).groups.rsvp({ eventId: 40, going: false })).resolves.toEqual({ going: false, goingCount: null });
    mocked.findGroupEvent.mockResolvedValue(null);
    await expect(caller(3).groups.rsvp({ eventId: 40, going: false })).resolves.toEqual({ going: false, goingCount: null });
    await expect(caller(3).groups.rsvp({ eventId: 40, going: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocked.setGroupEventRsvp).toHaveBeenCalledTimes(4);
  });

  it("lists upcoming sessions and who may delete them", async () => {
    mocked.listUpcomingGroupEvents.mockResolvedValue([
      { id: 40, groupId: 10, title: "Tập OH", place: "", startsAt: new Date(), goingCount: 3, creator: { id: 3, displayName: "C" }, going: true },
    ]);
    expect((await caller(3).groups.events({ groupId: 10 }))[0]).toMatchObject({ id: 40, going: true, canDelete: true });
    expect((await caller(2).groups.events({ groupId: 10 }))[0]).toMatchObject({ canDelete: true });
    expect((await caller(null).groups.events({ groupId: 10 }))[0]).toMatchObject({ canDelete: false });
    mocked.findGroupEvent.mockResolvedValue(event());
    await expect(caller(9).groups.deleteEvent({ eventId: 40 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(2).groups.deleteEvent({ eventId: 40 })).resolves.toEqual({ success: true });
    expect(mocked.deleteGroupEvent).toHaveBeenCalledWith(40, { groupId: 10, accountId: 2 });
  });
});
