import { TRPCError } from "@trpc/server";
import { z } from "zod";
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
} from "../db";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { queueNotification } from "../services/notifications";
import { notificationGroupKey } from "../../shared/notifications";
import { rankPeople } from "../services/personalBests";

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

async function requireReadable(groupId: number, viewerId: number | null) {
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

export const groupsRouter = router({
  /** Nhóm mình đang ở. */
  mine: cfopAccountProcedure.query(async ({ ctx }) =>
    (await listMyGroups(ctx.cfopAccount.id)).map(group => ({ ...present(group), role: group.role }))
  ),

  /** Tìm nhóm theo tên; để trống thì ra nhóm đông người nhất. */
  search: publicProcedure
    .input(z.object({ query: z.string().trim().max(GROUP_NAME_MAX).default("") }))
    .query(async ({ ctx, input }) => (await searchGroups(input.query, ctx.cfopAccount?.id ?? null)).map(present)),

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
