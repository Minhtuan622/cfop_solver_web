import { TRPCError } from "@trpc/server";
import type { ReportTargetType } from "../db/social";
import { z } from "zod";
import { PROVINCE_IDS } from "../../shared/provinces";
import {
  NO_RELATION,
  approveFollow,
  areFriends,
  blockAccount,
  countOutgoingFriendRequests,
  countReportsSince,
  createFriendRequest,
  createFriendship,
  createReport,
  deleteFollow,
  deleteFriendRequest,
  deleteFriendship,
  findFollow,
  findFriendRequest,
  findOpenReport,
  findSocialAccount,
  getSocialPrivacy,
  isBlockedEitherWay,
  listBlockedAccounts,
  listFollowers,
  listFollowing,
  listFriends,
  listIncomingFriendRequests,
  listOutgoingFriendRequests,
  listPendingFollowRequests,
  mutualFriendCounts,
  mutualFriendsPreview,
  sharedGroups,
  relationBetween,
  relationsWith,
  saveFollow,
  searchSocialAccounts,
  socialCounts,
  unblockAccount,
  updateSocialPrivacy,
  findFeedComment,
  findAlgorithmSubmissionById,
  findChatMessage,
  findCompetitionMember,
  findCompetitionMessage,
  canViewConversation,
  findGroup,
  findVisibleFeedPost,
  deleteNotificationGroup,
  dismissSuggestion,
} from "../db";
import { friendSuggestions, provinceSuggestions } from "../services/suggestions";
import { clientAddress } from "../infrastructure/rateLimit";
import { proxyTrustEnabled } from "../_core/proxy";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { autoHideIfReported } from "../services/moderation";
import { queueNotification } from "../services/notifications";
import { refreshStaleBests } from "../services/personalBests";
import { notificationGroupKey } from "../../shared/notifications";
import { findDailyResult, findDailyTalk, getStoredBests, listAccountDailyResults } from "../db";
import { LEADERBOARD_EVENTS } from "../../shared/personalBests";
import { dailyDateKey, dailyStreak, longestDailyStreak } from "../../shared/dailyChallenge";
import { cacheKey, TtlCache } from "../infrastructure/cache";

type ProfileStats = {
  bests: { eventId: string; singleMs: number | null; averageMs: number | null }[];
  daily: { streak: number; bestStreak: number; totalDays: number };
};
/** Số liệu thành tích của một hồ sơ, giữ 60 giây vì ai mở trang cá nhân cũng hỏi. Quyền xem kiểm ở mỗi lần gọi. */
const profileStatsCache = new TtlCache<ProfileStats>({ ttlMs: 60_000, maxEntries: 5_000 });

async function loadProfileStats(accountId: number): Promise<ProfileStats> {
  await refreshStaleBests([accountId]);
  const [stored, daily] = await Promise.all([getStoredBests(accountId), listAccountDailyResults(accountId)]);
  // 3x3 lên đầu vì ai cũng tìm nó trước, các nội dung khác theo thứ tự quen thuộc.
  const order = ["333", ...LEADERBOARD_EVENTS.filter(id => id !== "333")] as typeof LEADERBOARD_EVENTS[number][];
  const bests = order.flatMap(eventId => {
    const value = stored.get(eventId);
    if (!value || (!value.single && !value.average)) return [];
    return [{ eventId, singleMs: value.single?.ms ?? null, averageMs: value.average?.ms ?? null }];
  });
  const days = daily.map(row => row.dateKey);
  return { bests, daily: { streak: dailyStreak(days, dailyDateKey()), bestStreak: longestDailyStreak(days), totalDays: new Set(days).size } };
}

/** Lời mời kết bạn đang chờ tối đa của một người, chặn việc gửi lời mời hàng loạt. */
export const MAX_OUTGOING_FRIEND_REQUESTS = 200;
/** Số báo cáo một người gửi được trong 24 giờ. */
export const MAX_REPORTS_PER_DAY = 30;

const accountInput = z.object({ accountId: z.number().int().positive() });
const respondInput = accountInput.extend({ accept: z.boolean() });

export const REPORT_REASONS = ["spam", "harassment", "inappropriate", "impersonation", "other"] as const;

const NOT_FOUND = "Không tìm thấy người dùng này.";
const BLOCKED = "Bạn không thể tương tác với tài khoản này.";
const SELF = "Bạn không thể làm việc này với chính mình.";

const socialAction = rateLimitMiddleware("social", () => "");

async function requireReachable(viewerId: number, targetId: number) {
  if (viewerId === targetId) throw new TRPCError({ code: "BAD_REQUEST", message: SELF });
  const target = await findSocialAccount(targetId);
  if (!target) throw new TRPCError({ code: "NOT_FOUND", message: NOT_FOUND });
  if (await isBlockedEitherWay(viewerId, targetId)) throw new TRPCError({ code: "FORBIDDEN", message: BLOCKED });
  return target;
}

/** Rút lại lời mời hay bỏ theo dõi thì xoá luôn thông báo người kia chưa kịp xem. */
async function clearNotifications(recipientId: number, actorId: number, kinds: readonly ("follow" | "follow_request" | "friend_request")[]) {
  for (const kind of kinds) await deleteNotificationGroup(recipientId, notificationGroupKey(kind, actorId, null));
}

const TARGET_GONE = "Nội dung này không còn nữa.";

/** Người đứng sau thứ bị báo cáo, hoặc null khi nó không còn hay người báo cáo không xem được. */
async function reportTargetAuthor(targetType: ReportTargetType, targetId: number, viewerId: number) {
  if (targetType === "algorithm") {
    const submission = await findAlgorithmSubmissionById(targetId);
    // Người gửi đã xóa tài khoản thì công thức vẫn báo cáo được: 0 không trùng tài khoản nào.
    return submission?.status === "approved" ? submission.accountId ?? 0 : null;
  }
  if (targetType === "roomMessage") {
    // Chỉ người đang ở trong phòng mới đọc được chat của phòng đó.
    const message = await findCompetitionMessage(targetId);
    if (!message || message.hiddenAt) return null;
    const member = await findCompetitionMember(message.roomId, viewerId);
    if (!member || member.removedAt) return null;
    // Khách không có tài khoản: tin vẫn báo cáo được, 0 không trùng tài khoản nào.
    return message.accountId ?? 0;
  }
  if (targetType === "dailyComment") {
    // Chỉ người đã nộp kết quả ngày đó mới đọc được chỗ bàn, nên mới báo cáo được.
    const talk = await findDailyTalk(targetId);
    if (!talk || talk.hiddenAt || !(await findDailyResult(viewerId, talk.dateKey, talk.eventId))) return null;
    return talk.accountId;
  }
  if (targetType === "account") return (await findSocialAccount(targetId)) ? targetId : null;
  if (targetType === "message") {
    // Chỉ báo cáo được tin mình đang đọc được: tin còn hiện, trong cuộc trò chuyện mình ở, của người không chặn nhau với mình.
    const message = await findChatMessage(targetId);
    if (!message || message.hiddenAt) return null;
    if (!(await canViewConversation(message.conversationId, viewerId))) return null;
    if (message.accountId !== viewerId && (await isBlockedEitherWay(viewerId, message.accountId))) return null;
    return message.accountId;
  }
  if (targetType === "group") return (await findGroup(targetId))?.ownerId ?? null;
  if (targetType === "post") return (await findVisibleFeedPost(targetId, viewerId))?.accountId ?? null;
  const comment = await findFeedComment(targetId);
  if (!comment || comment.hiddenAt) return null;
  return (await findVisibleFeedPost(comment.postId, viewerId)) ? comment.accountId : null;
}

/** Bạn chung và nhóm chung giữa người xem và chủ trang cá nhân. */
async function mutualWith(viewerId: number, otherId: number) {
  const [counts, friends, groups] = await Promise.all([
    mutualFriendCounts(viewerId, [otherId]),
    mutualFriendsPreview(viewerId, otherId),
    sharedGroups(viewerId, otherId),
  ]);
  return { friendCount: counts.get(otherId) ?? 0, friends, groupCount: groups.count, groups: groups.groups };
}

export const socialRouter = router({
  /**
   * Hồ sơ một người như người xem thấy. Người chặn mình thì coi như không tồn tại;
   * tài khoản riêng tư chỉ hiện tên và ảnh cho người chưa được duyệt.
   */
  profile: publicProcedure.input(accountInput).query(async ({ ctx, input }) => {
    const account = await findSocialAccount(input.accountId);
    if (!account) throw new TRPCError({ code: "NOT_FOUND", message: NOT_FOUND });
    const viewerId = ctx.cfopAccount?.id ?? null;
    const self = viewerId === account.id;
    const relation = viewerId !== null && !self ? await relationBetween(viewerId, account.id) : NO_RELATION;
    if (relation.blockedByThem) throw new TRPCError({ code: "NOT_FOUND", message: NOT_FOUND });
    const canSeeDetails = self || !account.isPrivate || relation.friend || relation.following;
    const person = { id: account.id, displayName: account.displayName, avatarUrl: account.avatarUrl, isPrivate: account.isPrivate };
    const canMessage = !self && !relation.blockedByMe && (
      account.messagePolicy === "everyone" || (account.messagePolicy === "friends" && relation.friend)
    );
    if (!canSeeDetails) return { ...person, self, limited: true as const, relation, canMessage };
    return {
      ...person,
      self,
      limited: false as const,
      relation,
      canMessage,
      bio: account.bio,
      wcaId: account.wcaId,
      province: account.province,
      createdAt: account.createdAt,
      counts: await socialCounts(account.id),
      mutual: viewerId !== null && !self ? await mutualWith(viewerId, account.id) : null,
    };
  }),

  /**
   * Thành tích trên web (kỷ lục bấm giờ đã đồng bộ, chuỗi Thử thách ngày) của một hồ sơ.
   * Theo cài đặt ai thấy hoạt động (activityVisibility): mọi người, chỉ bạn bè, hoặc chỉ chính mình. Không được xem thì trả null.
   */
  stats: publicProcedure.input(accountInput).query(async ({ ctx, input }) => {
    const account = await findSocialAccount(input.accountId);
    if (!account) throw new TRPCError({ code: "NOT_FOUND", message: NOT_FOUND });
    const viewerId = ctx.cfopAccount?.id ?? null;
    const self = viewerId === account.id;
    if (!self) {
      const relation = viewerId !== null ? await relationBetween(viewerId, account.id) : NO_RELATION;
      if (relation.blockedByThem || relation.blockedByMe) return null;
      const canSeeDetails = !account.isPrivate || relation.friend || relation.following;
      if (!canSeeDetails || account.activityVisibility === "nobody") return null;
      if (account.activityVisibility === "friends" && !relation.friend) return null;
    }
    return profileStatsCache.getOrSet(cacheKey([account.id]), () => loadProfileStats(account.id));
  }),

  search: publicProcedure
    .input(z.object({ query: z.string().trim().min(2, "Từ khoá cần ít nhất 2 ký tự.").max(60, "Từ khoá tối đa 60 ký tự.") }))
    .use(rateLimitMiddleware("socialSearch", () => ""))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.cfopAccount?.id ?? null;
      const people = await searchSocialAccounts(input.query, viewerId);
      if (viewerId === null) return people.map(person => ({ ...person, relation: null }));
      const relations = await relationsWith(viewerId, people.map(person => person.id));
      return people.map(person => ({ ...person, relation: relations.get(person.id) ?? NO_RELATION }));
    }),

  /** Mọi thứ cho tab Bạn bè: bạn bè, đang theo dõi, người theo dõi và các lời mời đang chờ. */
  overview: cfopAccountProcedure.query(async ({ ctx }) => {
    const id = ctx.cfopAccount.id;
    const [friends, following, followers, incomingFriendRequests, outgoingFriendRequests, followRequests] = await Promise.all([
      listFriends(id),
      listFollowing(id),
      listFollowers(id),
      listIncomingFriendRequests(id),
      listOutgoingFriendRequests(id),
      listPendingFollowRequests(id),
    ]);
    const everyone = [friends, following, followers, incomingFriendRequests, outgoingFriendRequests, followRequests]
      .flatMap(list => list.map(person => person.id));
    const [mutual, relations] = await Promise.all([
      mutualFriendCounts(id, incomingFriendRequests.map(person => person.id)),
      relationsWith(id, everyone),
    ]);
    const withRelation = <T extends { id: number }>(list: T[]) =>
      list.map(person => ({ ...person, relation: relations.get(person.id) ?? NO_RELATION }));
    return {
      friends: withRelation(friends),
      following: withRelation(following),
      followers: withRelation(followers),
      incomingFriendRequests: withRelation(incomingFriendRequests).map(person => ({ ...person, mutualFriends: mutual.get(person.id) ?? 0 })),
      outgoingFriendRequests: withRelation(outgoingFriendRequests),
      followRequests: withRelation(followRequests),
    };
  }),

  /** Gợi ý kết bạn: người cùng thi giải WCA, cùng nhóm hay cùng tỉnh mà mình chưa kết nối. */
  suggestions: cfopAccountProcedure.query(async ({ ctx }) =>
    friendSuggestions(ctx.cfopAccount.id, clientAddress(ctx.req, proxyTrustEnabled()))),

  /** Opt-in discovery in the viewer's own province only; no client-supplied location. */
  provinceSuggestions: cfopAccountProcedure.input(z.void())
    .use(rateLimitMiddleware("socialSearch", () => ""))
    .query(({ ctx }) => provinceSuggestions(ctx.cfopAccount.id)),

  dismissSuggestion: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    if (input.accountId === ctx.cfopAccount.id) throw new TRPCError({ code: "BAD_REQUEST", message: SELF });
    if (!(await findSocialAccount(input.accountId))) throw new TRPCError({ code: "NOT_FOUND", message: NOT_FOUND });
    await dismissSuggestion(ctx.cfopAccount.id, input.accountId);
    return { ok: true as const };
  }),

  follow: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    const target = await requireReachable(ctx.cfopAccount.id, input.accountId);
    const me = ctx.cfopAccount.id;
    const pending = target.isPrivate && !(await areFriends(me, target.id));
    const before = await findFollow(me, target.id);
    await saveFollow(me, target.id, pending);
    if (!before) queueNotification({ kind: pending ? "follow_request" : "follow", actorId: me, recipients: [target.id] });
    return relationBetween(me, target.id);
  }),

  /** Bỏ theo dõi, cũng dùng để rút lại yêu cầu theo dõi đang chờ duyệt. */
  unfollow: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    await deleteFollow(ctx.cfopAccount.id, input.accountId);
    await clearNotifications(input.accountId, ctx.cfopAccount.id, ["follow", "follow_request"]);
    return relationBetween(ctx.cfopAccount.id, input.accountId);
  }),

  respondFollowRequest: cfopAccountProcedure.input(respondInput).use(socialAction).mutation(async ({ ctx, input }) => {
    const request = await findFollow(input.accountId, ctx.cfopAccount.id);
    if (!request?.pending) throw new TRPCError({ code: "NOT_FOUND", message: "Yêu cầu này không còn nữa." });
    if (input.accept) {
      await approveFollow(input.accountId, ctx.cfopAccount.id);
      queueNotification({ kind: "follow_accept", actorId: ctx.cfopAccount.id, recipients: [input.accountId] });
    } else {
      await deleteFollow(input.accountId, ctx.cfopAccount.id);
    }
    return { success: true } as const;
  }),

  removeFollower: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    await deleteFollow(input.accountId, ctx.cfopAccount.id);
    return relationBetween(ctx.cfopAccount.id, input.accountId);
  }),

  sendFriendRequest: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    const target = await requireReachable(me, input.accountId);
    if (await areFriends(me, target.id)) return relationBetween(me, target.id);
    // Người kia đã mời mình trước: gửi lại coi như đồng ý.
    if (await findFriendRequest(target.id, me)) {
      await createFriendship(me, target.id);
      queueNotification({ kind: "friend_accept", actorId: me, recipients: [target.id] });
      return relationBetween(me, target.id);
    }
    if (!(await findFriendRequest(me, target.id)) && (await countOutgoingFriendRequests(me)) >= MAX_OUTGOING_FRIEND_REQUESTS)
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đang có quá nhiều lời mời kết bạn chưa được trả lời." });
    const already = await findFriendRequest(me, target.id);
    await createFriendRequest(me, target.id);
    if (!already) queueNotification({ kind: "friend_request", actorId: me, recipients: [target.id] });
    return relationBetween(me, target.id);
  }),

  cancelFriendRequest: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    await deleteFriendRequest(ctx.cfopAccount.id, input.accountId);
    await clearNotifications(input.accountId, ctx.cfopAccount.id, ["friend_request"]);
    return relationBetween(ctx.cfopAccount.id, input.accountId);
  }),

  respondFriendRequest: cfopAccountProcedure.input(respondInput).use(socialAction).mutation(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    if (!(await findFriendRequest(input.accountId, me))) throw new TRPCError({ code: "NOT_FOUND", message: "Yêu cầu này không còn nữa." });
    if (input.accept) {
      await requireReachable(me, input.accountId);
      await createFriendship(me, input.accountId);
      queueNotification({ kind: "friend_accept", actorId: me, recipients: [input.accountId] });
    } else {
      await deleteFriendRequest(input.accountId, me);
    }
    return relationBetween(me, input.accountId);
  }),

  unfriend: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    await deleteFriendship(ctx.cfopAccount.id, input.accountId);
    return relationBetween(ctx.cfopAccount.id, input.accountId);
  }),

  block: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    if (ctx.cfopAccount.id === input.accountId) throw new TRPCError({ code: "BAD_REQUEST", message: SELF });
    if (!(await findSocialAccount(input.accountId))) throw new TRPCError({ code: "NOT_FOUND", message: NOT_FOUND });
    await blockAccount(ctx.cfopAccount.id, input.accountId);
    return relationBetween(ctx.cfopAccount.id, input.accountId);
  }),

  unblock: cfopAccountProcedure.input(accountInput).use(socialAction).mutation(async ({ ctx, input }) => {
    await unblockAccount(ctx.cfopAccount.id, input.accountId);
    return relationBetween(ctx.cfopAccount.id, input.accountId);
  }),

  blocked: cfopAccountProcedure.query(async ({ ctx }) => listBlockedAccounts(ctx.cfopAccount.id)),

  report: cfopAccountProcedure
    .input(z.object({
      targetType: z.enum(["account", "post", "comment", "group", "message", "algorithm", "roomMessage", "dailyComment"]),
      targetId: z.number().int().positive(),
      reason: z.enum(REPORT_REASONS),
      details: z.string().trim().max(500, "Mô tả tối đa 500 ký tự.").default(""),
    }))
    .use(rateLimitMiddleware("socialReport", () => ""))
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const authorId = await reportTargetAuthor(input.targetType, input.targetId, me);
      if (authorId === null) throw new TRPCError({ code: "NOT_FOUND", message: input.targetType === "account" ? NOT_FOUND : TARGET_GONE });
      if (authorId === me) throw new TRPCError({ code: "BAD_REQUEST", message: SELF });
      // Báo lại cùng một người khi báo cáo trước còn chờ xử lý thì không tạo thêm dòng.
      if (await findOpenReport(me, input.targetType, input.targetId)) return { success: true } as const;
      if ((await countReportsSince(me, new Date(Date.now() - 24 * 60 * 60 * 1000))) >= MAX_REPORTS_PER_DAY)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đã gửi quá nhiều báo cáo hôm nay. Hãy thử lại vào ngày mai." });
      await createReport({ reporterId: me, ...input });
      // Đủ nhiều người cùng báo cáo thì ẩn ngay, không đợi quản trị viên. Lỗi ở bước này không làm hỏng báo cáo.
      await autoHideIfReported(input.targetType, input.targetId).catch(error => console.warn("[Moderation] Auto hide failed:", error));
      return { success: true } as const;
    }),

  privacy: cfopAccountProcedure.query(async ({ ctx }) => {
    const privacy = await getSocialPrivacy(ctx.cfopAccount.id);
    if (!privacy) throw new TRPCError({ code: "NOT_FOUND", message: NOT_FOUND });
    return privacy;
  }),

  updatePrivacy: cfopAccountProcedure
    .input(z.object({
      province: z.string().refine(value => value === "" || PROVINCE_IDS.includes(value), "Tỉnh/thành không hợp lệ."),
      isPrivate: z.boolean(),
      messagePolicy: z.enum(["everyone", "friends", "nobody"]),
      activityVisibility: z.enum(["everyone", "friends", "nobody"]),
      autoPostAchievements: z.boolean().optional(),
    }).partial().refine(input => Object.values(input).some(value => value !== undefined)))
    .use(socialAction)
    .mutation(async ({ ctx, input }) => updateSocialPrivacy(ctx.cfopAccount.id, input)),
});
