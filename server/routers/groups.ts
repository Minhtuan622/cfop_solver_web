import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { wholeMs } from "./inputs";
import {
  GROUP_DESCRIPTION_MAX,
  GROUP_INVITES_PER_CALL,
  GROUP_JOIN_POLICIES,
  GROUP_JOINED_LIMIT,
  GROUP_NAME_MAX,
  GROUP_NAME_MIN,
  GROUP_OWNED_LIMIT,
  canInviteToGroup,
  canManageGroup,
  canRemoveGroupMember,
  type GroupRole,
} from "../../shared/groups";
import { LEADERBOARD_EVENTS, LEADERBOARD_TYPES } from "../../shared/personalBests";
import {
  addGroupMember,
  areFriends,
  countJoinedGroups,
  countOwnedGroups,
  createGroup,
  deleteGroup,
  dismissGroupInvite,
  markNotificationsRead,
  findGroup,
  findGroupInvite,
  groupMembersAmong,
  countGroupOhResults,
  findOhWeeklyResult,
  groupOhRankOf,
  insertOhWeeklyResult,
  topGroupOhResults,
  groupRole,
  isBlockedEitherWay,
  listGroupInvites,
  listGroupMembers,
  listMyGroups,
  removeGroupMember,
  saveGroupInvite,
  searchGroups,
  setGroupMemberRole,
  transferGroupOwnership,
  updateGroup,
  type GroupSummary,
  type SocialPerson,
  countUpcomingGroupEvents,
  deleteGroupEvent,
  findGroupEvent,
  insertGroupEvent,
  listGroupEventGoing,
  updateGroupEvent,
  listUpcomingGroupEvents,
  setGroupEventRsvp,
  GROUP_EVENTS_UPCOMING_MAX,
} from "../db";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { queueNotification } from "../services/notifications";
import { GROUP_EVENT_REMIND_AHEAD_MS, queueGroupEventChanged, queueGroupEventCreated } from "../services/groupEvents";
import { notificationGroupKey } from "../../shared/notifications";
import { rankPeople } from "../services/personalBests";
import { TtlCache, cacheKey } from "../infrastructure/cache";
import { isBelowHardFloor } from "../services/competitionIntegrity";
import { ohWeekScrambles } from "../services/ohChallenge";
import {
  OH_CHALLENGE_ATTEMPTS,
  OH_CHALLENGE_EVENT,
  OH_CHALLENGE_MAX_MS,
  OH_DNF_RANK_MS,
  ohAverage,
  ohBest,
  ohWeekEndsAt,
  ohWeekStart,
  type OhAttempt,
} from "../../shared/ohChallenge";

const GROUP_NOT_FOUND = "Không tìm thấy nhóm này.";
const MEMBERS_ONLY = "Nhóm này chỉ thành viên mới xem được.";
const NOT_A_MANAGER = "Chỉ chủ nhóm và quản trị viên làm được việc này.";
const OWNER_ONLY = "Chỉ chủ nhóm làm được việc này.";
const OWNED_LIMIT = "Mỗi người làm chủ tối đa 5 nhóm.";
const JOINED_LIMIT = "Mỗi người ở tối đa 50 nhóm. Hãy rời bớt nhóm trước.";
const INVITE_REQUIRED = "Nhóm này chỉ vào được khi có lời mời.";
const OWNER_CANNOT_LEAVE = "Chủ nhóm cần chuyển quyền chủ nhóm hoặc xoá nhóm trước khi rời nhóm.";
const NOT_IN_GROUP = "Người này không ở trong nhóm.";
const CANNOT_REMOVE = "Bạn không mời được người này ra khỏi nhóm.";
const ONLY_FRIENDS = "Chỉ mời được bạn bè chưa ở trong nhóm.";
const INVITE_GONE = "Lời mời này không còn nữa.";
const JOIN_FOR_CHALLENGE = "Hãy vào nhóm để tham gia thử thách tuần.";
const CHALLENGE_WEEK_CHANGED = "Tuần thử thách đã sang tuần mới, hãy giải lại với scramble mới.";
const CHALLENGE_ALREADY = "Bạn đã nộp kết quả thử thách tuần này rồi.";
const CHALLENGE_TOO_FAST = "Có lượt nhanh bất thường, bạn kiểm tra lại giúp nhé.";
const JOIN_FOR_EVENT = "Hãy vào nhóm để hẹn hoặc tham gia buổi tập.";
const EVENT_GONE = "Buổi tập này không còn nữa.";
const EVENT_TIME = "Hãy chọn giờ bắt đầu trong vòng một năm tới.";
const EVENT_LIMIT = "Nhóm đã có 20 buổi tập sắp tới, hãy đợi bớt rồi hẹn thêm.";
const EVENT_NOT_YOURS = "Chỉ người hẹn, chủ nhóm và quản trị viên xoá được buổi tập.";
const EVENT_EDIT_NOT_YOURS = "Chỉ người hẹn, chủ nhóm và quản trị viên sửa được buổi tập.";

/** Giờ bắt đầu của buổi tập phải trong khoảng này tính từ lúc hẹn. */
export const GROUP_EVENT_MAX_AHEAD_MS = 365 * 24 * 60 * 60 * 1000;

const OH_BOARD_SIZE = 20;
const ohBoardCache = new TtlCache<{ total: number; rows: Awaited<ReturnType<typeof topGroupOhResults>> }>({ ttlMs: 15_000, maxEntries: 2_000 });
const ohAttemptInput = z.object({ elapsedMs: wholeMs(0, OH_CHALLENGE_MAX_MS), penalty: z.enum(["none", "+2", "DNF"]) });

function ohAttempts(value: unknown): OhAttempt[] {
  return Array.isArray(value)
    ? value.flatMap(item => {
        const parsed = ohAttemptInput.safeParse(item);
        return parsed.success ? [parsed.data] : [];
      })
    : [];
}

const rankValue = (ms: number) => (ms >= OH_DNF_RANK_MS ? null : ms);

const groupAction = rateLimitMiddleware("social", () => "");
const groupInput = z.object({ groupId: z.number().int().positive() });
const memberInput = groupInput.extend({ accountId: z.number().int().positive() });
const groupFields = z.object({
  name: z.string().trim().min(GROUP_NAME_MIN, "Tên nhóm cần ít nhất 2 ký tự.").max(GROUP_NAME_MAX, "Tên nhóm tối đa 60 ký tự."),
  description: z.string().trim().max(GROUP_DESCRIPTION_MAX, "Giới thiệu tối đa 300 ký tự.").default(""),
  joinPolicy: z.enum(GROUP_JOIN_POLICIES),
});

async function requireGroup(groupId: number) {
  const group = await findGroup(groupId);
  if (!group) throw new TRPCError({ code: "NOT_FOUND", message: GROUP_NOT_FOUND });
  return group;
}

/**
 * Nhóm như người xem thấy: chủ nhóm chặn mình (hay bị mình chặn) thì coi như không có nhóm;
 * trả về vai trò của người xem để biết có đọc được bài không.
 */
async function viewGroup(groupId: number, viewerId: number | null) {
  const group = await requireGroup(groupId);
  const role = viewerId === null ? null : await groupRole(groupId, viewerId);
  if (viewerId !== null && !role && (await isBlockedEitherWay(viewerId, group.ownerId)))
    throw new TRPCError({ code: "NOT_FOUND", message: GROUP_NOT_FOUND });
  return { group, role, canRead: group.joinPolicy === "open" || role !== null };
}

export async function requireReadable(groupId: number, viewerId: number | null) {
  const view = await viewGroup(groupId, viewerId);
  if (!view.canRead) throw new TRPCError({ code: "FORBIDDEN", message: MEMBERS_ONLY });
  return view;
}

async function requireRole(groupId: number, accountId: number, check: (role: GroupRole | null) => boolean, message: string) {
  const group = await requireGroup(groupId);
  const role = await groupRole(groupId, accountId);
  if (!check(role)) throw new TRPCError({ code: "FORBIDDEN", message });
  return { group, role: role! };
}

function present(group: GroupSummary) {
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    joinPolicy: group.joinPolicy,
    memberCount: group.memberCount,
    createdAt: group.createdAt,
  };
}

/** Creating a group event does not grant permanent control after leaving
 * or being removed from that group. */
function canManageGroupEvent(role: GroupRole | null, isCreator: boolean) {
  return role !== null && (isCreator || canManageGroup(role));
}

export const groupsRouter = router({
  /** Nhóm mình đang ở. */
  mine: cfopAccountProcedure.query(async ({ ctx }) =>
    (await listMyGroups(ctx.cfopAccount.id)).map(group => ({ ...present(group), role: group.role }))
  ),

  /** Tìm nhóm theo tên; để trống thì ra nhóm đông người nhất. */
  search: publicProcedure
    .input(z.object({ query: z.string().trim().max(GROUP_NAME_MAX).default(""), excludeJoined: z.boolean().default(false) }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      return (await searchGroups(input.query, viewerId, undefined, input.excludeJoined && viewerId !== null)).map(present);
    }),

  /** Thông tin một nhóm và vai trò của người xem trong nhóm. */
  get: publicProcedure.input(groupInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount?.id ?? null;
    const { group, role, canRead } = await viewGroup(input.groupId, viewerId);
    const invited = viewerId !== null && !role ? Boolean(await findGroupInvite(group.id, viewerId)) : false;
    return { ...present(group), myRole: role, canRead, invited };
  }),

  members: publicProcedure.input(groupInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount?.id ?? null;
    await requireReadable(input.groupId, viewerId);
    return listGroupMembers(input.groupId, viewerId);
  }),

  /** Bảng xếp hạng thành viên nhóm theo kỷ lục single hoặc ao5 của một nội dung. */
  leaderboard: cfopAccountProcedure
    .input(groupInput.extend({ eventId: z.enum(LEADERBOARD_EVENTS), type: z.enum(LEADERBOARD_TYPES) }))
    .query(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      await requireReadable(input.groupId, me);
      const members = await listGroupMembers(input.groupId, me);
      const people = new Map<number, SocialPerson>(members.map(row => [row.person.id, row.person]));
      const rows = await rankPeople(me, people, input.eventId, input.type);
      return { eventId: input.eventId, type: input.type, memberCount: members.length, rows };
    }),

  /** Thử thách 3x3 OH tuần này của nhóm: 5 scramble chung, kết quả của mình và bảng xếp hạng thành viên. */
  ohWeek: cfopAccountProcedure.input(groupInput).query(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    const view = await requireReadable(input.groupId, me);
    const weekStart = ohWeekStart();
    const [scrambles, mine, board] = await Promise.all([
      ohWeekScrambles(weekStart),
      findOhWeeklyResult(weekStart, me),
      ohBoardCache.getOrSet(cacheKey([input.groupId, weekStart]), async () => {
        const [total, rows] = await Promise.all([countGroupOhResults(input.groupId, weekStart), topGroupOhResults(input.groupId, weekStart, OH_BOARD_SIZE)]);
        return { total, rows };
      }),
    ]);
    const inBoard = board.rows.findIndex(row => row.accountId === me);
    const myRank = !mine || !view.role ? null : inBoard >= 0 ? inBoard + 1 : await groupOhRankOf(input.groupId, weekStart, mine);
    return {
      weekStart,
      endsAt: ohWeekEndsAt(weekStart),
      scrambles,
      member: view.role !== null,
      mine: mine ? { attempts: ohAttempts(mine.attempts), averageMs: rankValue(mine.averageMs), bestMs: rankValue(mine.bestMs), rank: myRank } : null,
      total: board.total,
      rows: board.rows.map((row, index) => ({
        rank: index + 1,
        person: { id: row.accountId, displayName: row.displayName, avatarUrl: row.avatarUrl },
        isMe: row.accountId === me,
        attempts: ohAttempts(row.attempts),
        averageMs: rankValue(row.averageMs),
        bestMs: rankValue(row.bestMs),
      })),
    };
  }),

  /** Buổi tập sắp tới của nhóm, ai đọc được nhóm thì xem được. */
  events: publicProcedure.input(groupInput).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount?.id ?? null;
    const { role } = await requireReadable(input.groupId, viewerId);
    const rows = await listUpcomingGroupEvents(input.groupId, viewerId);
    return rows.map(row => ({
      id: row.id,
      title: row.title,
      place: row.place,
      startsAt: row.startsAt,
      goingCount: row.goingCount,
      going: row.going,
      creator: row.creator,
      canDelete: viewerId !== null && canManageGroupEvent(role, row.creator.id === viewerId),
      // Người hẹn, chủ nhóm và quản trị viên cũng sửa được buổi tập.
      canEdit: viewerId !== null && canManageGroupEvent(role, row.creator.id === viewerId),
    }));
  }),

  /** Ai tham gia một buổi tập, cho người đọc được nhóm. */
  eventGoing: publicProcedure.input(z.object({ eventId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    const viewerId = ctx.cfopAccount?.id ?? null;
    const event = await findGroupEvent(input.eventId);
    if (!event) throw new TRPCError({ code: "NOT_FOUND", message: EVENT_GONE });
    await requireReadable(event.groupId, viewerId);
    return { total: Math.max(0, event.goingCount), people: await listGroupEventGoing(event.id, viewerId) };
  }),

  /** Đổi tên, giờ hay địa điểm; đổi giờ hay địa điểm thì báo cho người đã tham gia. */
  editEvent: cfopAccountProcedure
    .input(z.object({
      eventId: z.number().int().positive(),
      title: z.string().trim().min(2).max(80),
      place: z.string().trim().max(120).default(""),
      startsAt: z.number().int().positive(),
    }))
    .use(groupAction)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const event = await findGroupEvent(input.eventId);
      if (!event) throw new TRPCError({ code: "NOT_FOUND", message: EVENT_GONE });
      if (!canManageGroupEvent(await groupRole(event.groupId, me), event.creatorId === me))
        throw new TRPCError({ code: "FORBIDDEN", message: EVENT_EDIT_NOT_YOURS });
      const now = Date.now();
      const timeChanged = input.startsAt !== event.startsAt.getTime();
      if (timeChanged && (input.startsAt <= now || input.startsAt > now + GROUP_EVENT_MAX_AHEAD_MS))
        throw new TRPCError({ code: "BAD_REQUEST", message: EVENT_TIME });
      // Dời giờ thì nhắc lại theo giờ mới; dời sát giờ thì thông báo đổi giờ đã đủ.
      const remindedAt = timeChanged ? (input.startsAt - now <= GROUP_EVENT_REMIND_AHEAD_MS ? new Date(now) : null) : event.remindedAt;
      const written = await updateGroupEvent(event.id, { groupId: event.groupId, accountId: me }, { title: input.title, place: input.place, startsAt: new Date(input.startsAt), remindedAt });
      if (written === "gone") throw new TRPCError({ code: "NOT_FOUND", message: EVENT_GONE });
      if (written !== "ok") throw new TRPCError({ code: "FORBIDDEN", message: EVENT_EDIT_NOT_YOURS });
      if (timeChanged || input.place !== event.place)
        queueGroupEventChanged({ id: event.id, groupId: event.groupId, creatorId: me, title: input.title, place: input.place });
      return { success: true } as const;
    }),

  /** Thành viên hẹn một buổi tập; người hẹn tự tham gia. */
  createEvent: cfopAccountProcedure
    .input(groupInput.extend({
      title: z.string().trim().min(2).max(80),
      place: z.string().trim().max(120).default(""),
      startsAt: z.number().int().positive(),
    }))
    .use(groupAction)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const { role } = await viewGroup(input.groupId, me);
      if (!role) throw new TRPCError({ code: "FORBIDDEN", message: JOIN_FOR_EVENT });
      const now = Date.now();
      if (input.startsAt <= now || input.startsAt > now + GROUP_EVENT_MAX_AHEAD_MS)
        throw new TRPCError({ code: "BAD_REQUEST", message: EVENT_TIME });
      if ((await countUpcomingGroupEvents(input.groupId)) >= GROUP_EVENTS_UPCOMING_MAX)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: EVENT_LIMIT });
      // Buổi hẹn sát giờ thì thông báo buổi mới đã đủ, không nhắc thêm lần nữa.
      const remindedAt = input.startsAt - now <= GROUP_EVENT_REMIND_AHEAD_MS ? new Date(now) : null;
      const id = await insertGroupEvent({ groupId: input.groupId, creatorId: me, title: input.title, place: input.place, startsAt: new Date(input.startsAt), remindedAt });
      queueGroupEventCreated({ id, groupId: input.groupId, creatorId: me, title: input.title, place: input.place });
      return { id };
    }),

  /** Tham gia hay thôi tham gia một buổi tập của nhóm mình đang ở. */
  rsvp: cfopAccountProcedure
    .input(z.object({ eventId: z.number().int().positive(), going: z.boolean() }))
    .use(groupAction)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const event = await findGroupEvent(input.eventId);
      if (!event) {
        // Cancellation is idempotent even when an event no longer exists.
        if (!input.going) return { going: false, goingCount: null };
        throw new TRPCError({ code: "NOT_FOUND", message: EVENT_GONE });
      }
      // Thôi tham gia thì luôn được, kể cả khi đã rời nhóm.
      if (input.going) {
        const { role } = await viewGroup(event.groupId, me);
        if (!role) throw new TRPCError({ code: "FORBIDDEN", message: JOIN_FOR_EVENT });
      }
      const goingCount = await setGroupEventRsvp(event.id, me, input.going);
      // Cancelling one's own RSVP does not grant read access to a private
      // event. Recheck current visibility after the mutation; null means
      // withheld, not an invented zero attendees.
      try {
        const { canRead } = await viewGroup(event.groupId, me);
        return { going: input.going, goingCount: canRead ? goingCount : null };
      } catch (error) {
        if (error instanceof TRPCError && (error.code === "NOT_FOUND" || error.code === "FORBIDDEN"))
          return { going: input.going, goingCount: null };
        throw error;
      }
    }),

  deleteEvent: cfopAccountProcedure
    .input(z.object({ eventId: z.number().int().positive() }))
    .use(groupAction)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const event = await findGroupEvent(input.eventId);
      if (!event) throw new TRPCError({ code: "NOT_FOUND", message: EVENT_GONE });
      if (!canManageGroupEvent(await groupRole(event.groupId, me), event.creatorId === me))
        throw new TRPCError({ code: "FORBIDDEN", message: EVENT_NOT_YOURS });
      const written = await deleteGroupEvent(event.id, { groupId: event.groupId, accountId: me });
      if (written === "gone") throw new TRPCError({ code: "NOT_FOUND", message: EVENT_GONE });
      if (written !== "ok") throw new TRPCError({ code: "FORBIDDEN", message: EVENT_NOT_YOURS });
      return { success: true } as const;
    }),

  /** Nộp 5 lượt của tuần, mỗi tuần một lần như thi đấu thật. Kết quả hiện ở mọi nhóm mình đang ở. */
  submitOhWeek: cfopAccountProcedure
    .input(groupInput.extend({ weekStart: z.string().length(10), attempts: z.array(ohAttemptInput).length(OH_CHALLENGE_ATTEMPTS) }))
    .use(groupAction)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const { role } = await viewGroup(input.groupId, me);
      if (!role) throw new TRPCError({ code: "FORBIDDEN", message: JOIN_FOR_CHALLENGE });
      const weekStart = ohWeekStart();
      if (input.weekStart !== weekStart) throw new TRPCError({ code: "BAD_REQUEST", message: CHALLENGE_WEEK_CHANGED });
      const attempts = input.attempts.map(attempt => (attempt.penalty === "DNF" ? { elapsedMs: 0, penalty: "DNF" as const } : attempt));
      if (attempts.some(attempt => attempt.penalty !== "DNF" && (attempt.elapsedMs === 0 || isBelowHardFloor(OH_CHALLENGE_EVENT, attempt.elapsedMs))))
        throw new TRPCError({ code: "BAD_REQUEST", message: CHALLENGE_TOO_FAST });
      const averageMs = ohAverage(attempts) ?? OH_DNF_RANK_MS;
      const bestMs = ohBest(attempts) ?? OH_DNF_RANK_MS;
      if (!(await insertOhWeeklyResult({ accountId: me, weekStart, attempts, averageMs, bestMs })))
        throw new TRPCError({ code: "CONFLICT", message: CHALLENGE_ALREADY });
      ohBoardCache.invalidate(cacheKey([input.groupId, weekStart]));
      return { averageMs: rankValue(averageMs), bestMs: rankValue(bestMs) };
    }),

  create: cfopAccountProcedure.input(groupFields).use(groupAction).mutation(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    if ((await countOwnedGroups(me)) >= GROUP_OWNED_LIMIT) throw new TRPCError({ code: "BAD_REQUEST", message: OWNED_LIMIT });
    if ((await countJoinedGroups(me)) >= GROUP_JOINED_LIMIT) throw new TRPCError({ code: "BAD_REQUEST", message: JOINED_LIMIT });
    const id = await createGroup({ ownerId: me, ...input });
    return { id };
  }),

  update: cfopAccountProcedure.input(groupFields.extend({ groupId: z.number().int().positive() })).use(groupAction)
    .mutation(async ({ ctx, input }) => {
      await requireRole(input.groupId, ctx.cfopAccount.id, canManageGroup, NOT_A_MANAGER);
      await updateGroup(input.groupId, { name: input.name, description: input.description, joinPolicy: input.joinPolicy });
      return { success: true } as const;
    }),

  delete: cfopAccountProcedure.input(groupInput).use(groupAction).mutation(async ({ ctx, input }) => {
    await requireRole(input.groupId, ctx.cfopAccount.id, role => role === "owner", OWNER_ONLY);
    await deleteGroup(input.groupId);
    return { success: true } as const;
  }),

  /** Vào nhóm mở, hoặc nhóm cần lời mời khi đang có lời mời. */
  join: cfopAccountProcedure.input(groupInput).use(groupAction).mutation(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    const { group, role } = await viewGroup(input.groupId, me);
    if (role) return { role };
    if (group.joinPolicy === "invite" && !(await findGroupInvite(group.id, me)))
      throw new TRPCError({ code: "FORBIDDEN", message: INVITE_REQUIRED });
    if ((await countJoinedGroups(me)) >= GROUP_JOINED_LIMIT) throw new TRPCError({ code: "BAD_REQUEST", message: JOINED_LIMIT });
    await addGroupMember(group.id, me);
    await markNotificationsRead(me, { groupKey: notificationGroupKey("group_invite", 0, group.id) });
    return { role: "member" as GroupRole };
  }),

  leave: cfopAccountProcedure.input(groupInput).use(groupAction).mutation(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    const role = await groupRole(input.groupId, me);
    if (!role) return { success: true } as const;
    if (role === "owner") throw new TRPCError({ code: "BAD_REQUEST", message: OWNER_CANNOT_LEAVE });
    await removeGroupMember(input.groupId, me);
    return { success: true } as const;
  }),

  /** Mời bạn bè vào nhóm. Ai không phải bạn, đã chặn nhau hoặc đã ở trong nhóm thì bỏ qua. */
  invite: cfopAccountProcedure
    .input(groupInput.extend({ accountIds: z.array(z.number().int().positive()).min(1).max(GROUP_INVITES_PER_CALL) }))
    .use(groupAction)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const group = await requireGroup(input.groupId);
      const role = await groupRole(group.id, me);
      if (!canInviteToGroup(role, group.joinPolicy)) throw new TRPCError({ code: "FORBIDDEN", message: role ? NOT_A_MANAGER : NOT_IN_GROUP });
      const targets = [...new Set(input.accountIds)].filter(id => id !== me);
      const inGroup = await groupMembersAmong(group.id, targets);
      const allowed: number[] = [];
      for (const id of targets) {
        if (inGroup.has(id)) continue;
        if (!(await areFriends(me, id)) || (await isBlockedEitherWay(me, id))) continue;
        allowed.push(id);
      }
      if (allowed.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: ONLY_FRIENDS });
      for (const id of allowed) await saveGroupInvite(group.id, me, id);
      queueNotification({ kind: "group_invite", actorId: me, recipients: allowed, refId: group.id, ref: { groupId: group.id, groupName: group.name } });
      return { sent: allowed.length };
    }),

  /** Lời mời vào nhóm đang chờ mình. */
  invites: cfopAccountProcedure.query(async ({ ctx }) =>
    (await listGroupInvites(ctx.cfopAccount.id)).map(row => ({ id: row.id, createdAt: row.createdAt, group: present(row.group), from: row.from }))
  ),

  dismissInvite: cfopAccountProcedure
    .input(z.object({ inviteId: z.number().int().positive() }))
    .use(groupAction)
    .mutation(async ({ ctx, input }) => {
      if (!(await dismissGroupInvite(input.inviteId, ctx.cfopAccount.id))) throw new TRPCError({ code: "NOT_FOUND", message: INVITE_GONE });
      return { success: true } as const;
    }),

  /** Chủ nhóm đặt hoặc bỏ quyền quản trị viên. */
  setRole: cfopAccountProcedure
    .input(memberInput.extend({ role: z.enum(["admin", "member"]) }))
    .use(groupAction)
    .mutation(async ({ ctx, input }) => {
      await requireRole(input.groupId, ctx.cfopAccount.id, role => role === "owner", OWNER_ONLY);
      const target = await groupRole(input.groupId, input.accountId);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: NOT_IN_GROUP });
      if (target === "owner") throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_REMOVE });
      await setGroupMemberRole(input.groupId, input.accountId, input.role);
      return { success: true } as const;
    }),

  transferOwnership: cfopAccountProcedure.input(memberInput).use(groupAction).mutation(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    await requireRole(input.groupId, me, role => role === "owner", OWNER_ONLY);
    if (input.accountId === me) return { success: true } as const;
    const target = await groupRole(input.groupId, input.accountId);
    if (!target) throw new TRPCError({ code: "NOT_FOUND", message: NOT_IN_GROUP });
    if ((await countOwnedGroups(input.accountId)) >= GROUP_OWNED_LIMIT) throw new TRPCError({ code: "BAD_REQUEST", message: OWNED_LIMIT });
    await transferGroupOwnership(input.groupId, me, input.accountId);
    return { success: true } as const;
  }),

  removeMember: cfopAccountProcedure.input(memberInput).use(groupAction).mutation(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    const { role } = await requireRole(input.groupId, me, canManageGroup, NOT_A_MANAGER);
    const target = await groupRole(input.groupId, input.accountId);
    if (!target) return { success: true } as const;
    if (input.accountId === me || !canRemoveGroupMember(role, target)) throw new TRPCError({ code: "FORBIDDEN", message: CANNOT_REMOVE });
    await removeGroupMember(input.groupId, input.accountId);
    return { success: true } as const;
  }),
});
