import { and, desc, eq, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import {
  cfopAccountSessions,
  cfopAccounts,
  cfopCompetitionMessages,
  cfopDailyComments,
  cfopAlgorithmSubmissions,
  cfopConversations,
  cfopFeedComments,
  cfopFeedPosts,
  cfopGroups,
  cfopMessageImages,
  cfopMessages,
  cfopNotifications,
  cfopSocialReports,
} from "../../drizzle/schema";
import { chatImageUrl } from "../../shared/chat";
import { requireDb } from "./core";
import { sessionAccountCache } from "./account";
import { countersTouchedBy, recountPostComments } from "./counters";
import { socialPersonSelect, type ReportTargetType, type SocialPerson } from "./social";

export const ADMIN_REPORT_PAGE = 50;

export async function findAccountLock(accountId: number) {
  const db = await requireDb();
  return (await db.select({ lockedAt: cfopAccounts.lockedAt, lockReason: cfopAccounts.lockReason })
    .from(cfopAccounts).where(eq(cfopAccounts.id, accountId)).limit(1))[0] ?? null;
}

/** Khoá tài khoản và đăng xuất mọi thiết bị của người đó. */
export async function lockAccount(accountId: number, reason: string, now = new Date()) {
  const db = await requireDb();
  await db.transaction(async tx => {
    // Lock the account first; session issuance takes the same row lock.
    // If session revocation fails, the administrative lock rolls back too.
    await tx.update(cfopAccounts).set({ lockedAt: now, lockReason: reason }).where(eq(cfopAccounts.id, accountId));
    await tx.delete(cfopAccountSessions).where(eq(cfopAccountSessions.accountId, accountId));
  }, { isolationLevel: "read committed" });
  sessionAccountCache.invalidateAccount(accountId);
  // Bình luận của tài khoản bị khoá không hiện nữa nên số bình luận trên các bài đó phải đếm lại.
  await recountPostComments((await countersTouchedBy(accountId)).commentPosts);
}

/** Một tài khoản kể cả khi đã bị khoá, kèm email để không khoá nhầm quản trị viên. */
export async function findSocialAccountForAdmin(accountId: number) {
  const db = await requireDb();
  return (await db.select({ ...socialPersonSelect, email: cfopAccounts.email, lockedAt: cfopAccounts.lockedAt })
    .from(cfopAccounts).where(eq(cfopAccounts.id, accountId)).limit(1))[0] ?? null;
}

export async function unlockAccount(accountId: number) {
  const db = await requireDb();
  await db.update(cfopAccounts).set({ lockedAt: null, lockReason: "" }).where(eq(cfopAccounts.id, accountId));
  sessionAccountCache.invalidateAccount(accountId);
  await recountPostComments((await countersTouchedBy(accountId)).commentPosts);
}

export async function listLockedAccounts(limit = 200) {
  const db = await requireDb();
  return db.select({ ...socialPersonSelect, email: cfopAccounts.email, lockedAt: cfopAccounts.lockedAt, lockReason: cfopAccounts.lockReason })
    .from(cfopAccounts).where(isNotNull(cfopAccounts.lockedAt)).orderBy(desc(cfopAccounts.lockedAt)).limit(limit);
}

export type AdminReportStatus = "open" | "resolved";

export async function listReports(status: AdminReportStatus, limit = ADMIN_REPORT_PAGE) {
  const db = await requireDb();
  return db.select({
    id: cfopSocialReports.id,
    reporterId: cfopSocialReports.reporterId,
    targetType: cfopSocialReports.targetType,
    targetId: cfopSocialReports.targetId,
    reason: cfopSocialReports.reason,
    details: cfopSocialReports.details,
    status: cfopSocialReports.status,
    resolution: cfopSocialReports.resolution,
    autoHidden: cfopSocialReports.autoHidden,
    createdAt: cfopSocialReports.createdAt,
    resolvedAt: cfopSocialReports.resolvedAt,
  }).from(cfopSocialReports)
    .where(status === "open" ? eq(cfopSocialReports.status, "open") : sql`${cfopSocialReports.status} <> 'open'`)
    .orderBy(status === "open" ? cfopSocialReports.createdAt : desc(cfopSocialReports.resolvedAt))
    .limit(limit);
}

export async function countOpenReports() {
  const db = await requireDb();
  const rows = await db.select({ n: sql<number>`count(*)` }).from(cfopSocialReports).where(eq(cfopSocialReports.status, "open"));
  return Number(rows[0]?.n ?? 0);
}

export async function findReport(reportId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopSocialReports).where(eq(cfopSocialReports.id, reportId)).limit(1))[0] ?? null;
}

export type ClosedReport = { id: number; reporterId: number | null; autoHidden: boolean };

/**
 * Đóng mọi báo cáo đang mở về cùng một thứ, ghi lại ai xử lý và đã làm gì.
 * Trả về các báo cáo vừa đóng để báo cho người báo cáo và biết nội dung có đang tự ẩn không.
 */
export async function resolveReportsFor(targetType: ReportTargetType, targetId: number, adminId: number, resolution: "dismiss" | "hide" | "lock", now = new Date()): Promise<ClosedReport[]> {
  const db = await requireDb();
  const open = and(eq(cfopSocialReports.targetType, targetType), eq(cfopSocialReports.targetId, targetId), eq(cfopSocialReports.status, "open"));
  const rows = await db.select({ id: cfopSocialReports.id, reporterId: cfopSocialReports.reporterId, autoHidden: cfopSocialReports.autoHidden })
    .from(cfopSocialReports).where(open);
  if (rows.length === 0) return [];
  await db.update(cfopSocialReports)
    .set({ status: resolution === "dismiss" ? "dismissed" : "actioned", resolution, resolvedBy: adminId, resolvedAt: now })
    .where(inArray(cfopSocialReports.id, rows.map(row => row.id)));
  return rows;
}

/**
 * Số người khác nhau đang có báo cáo chưa xử lý về một thứ. Chỉ tính tài khoản tạo từ trước `createdBefore`
 * và chưa bị khoá, để không ai lập vài tài khoản mới rồi báo cáo cho ẩn bài người khác.
 */
export async function countOpenReporters(targetType: ReportTargetType, targetId: number, createdBefore: Date) {
  const db = await requireDb();
  const rows = await db.select({ n: sql<number>`count(distinct ${cfopSocialReports.reporterId})` })
    .from(cfopSocialReports)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopSocialReports.reporterId))
    .where(and(
      eq(cfopSocialReports.targetType, targetType),
      eq(cfopSocialReports.targetId, targetId),
      eq(cfopSocialReports.status, "open"),
      lte(cfopAccounts.createdAt, createdBefore),
      isNull(cfopAccounts.lockedAt),
    ));
  return Number(rows[0]?.n ?? 0);
}

/** Ghi lên các báo cáo đang mở rằng nội dung đã tự ẩn, để trang quản trị hiện và bỏ qua thì hiện lại. */
export async function markReportsAutoHidden(targetType: ReportTargetType, targetId: number) {
  const db = await requireDb();
  await db.update(cfopSocialReports).set({ autoHidden: true })
    .where(and(eq(cfopSocialReports.targetType, targetType), eq(cfopSocialReports.targetId, targetId), eq(cfopSocialReports.status, "open")));
}

export type HideableTarget = "post" | "comment" | "message" | "algorithm" | "roomMessage" | "dailyComment";

export async function setContentHidden(targetType: HideableTarget, targetId: number, hidden: boolean, now = new Date()) {
  const db = await requireDb();
  const hiddenAt = hidden ? now : null;
  if (targetType === "post") await db.update(cfopFeedPosts).set({ hiddenAt }).where(eq(cfopFeedPosts.id, targetId));
  else if (targetType === "algorithm") await db.update(cfopAlgorithmSubmissions).set({ status: hidden ? "hidden" : "approved" }).where(eq(cfopAlgorithmSubmissions.id, targetId));
  else if (targetType === "roomMessage") await db.update(cfopCompetitionMessages).set({ hiddenAt }).where(eq(cfopCompetitionMessages.id, targetId));
  else if (targetType === "dailyComment") await db.update(cfopDailyComments).set({ hiddenAt }).where(eq(cfopDailyComments.id, targetId));
  else if (targetType === "message") {
    await db.update(cfopMessages).set({ hiddenAt }).where(eq(cfopMessages.id, targetId));
    if (hidden) {
      // Dòng thông báo tin nhắn trong chuông có thể đang giữ đúng câu vừa bị ẩn: xoá đoạn trích của người gửi đó trong cuộc trò chuyện này.
      const [row] = await db.select({ conversationId: cfopMessages.conversationId, accountId: cfopMessages.accountId }).from(cfopMessages).where(eq(cfopMessages.id, targetId)).limit(1);
      if (row) {
        await db.update(cfopNotifications).set({ snippet: "" }).where(and(
          eq(cfopNotifications.kind, "message"),
          eq(cfopNotifications.refId, row.conversationId),
          eq(cfopNotifications.actorId, row.accountId),
        ));
      }
    }
  }
  else {
    await db.update(cfopFeedComments).set({ hiddenAt }).where(eq(cfopFeedComments.id, targetId));
    const [row] = await db.select({ postId: cfopFeedComments.postId }).from(cfopFeedComments).where(eq(cfopFeedComments.id, targetId)).limit(1);
    if (row) await recountPostComments([row.postId]);
  }
}

export type ReportTargetPreview = {
  /** Người đứng sau thứ bị báo cáo (chủ tài khoản, tác giả bài, bình luận hay chủ nhóm). */
  author: (SocialPerson & { lockedAt: Date | null }) | null;
  /** Nội dung để quản trị viên đọc: lời nhắn, bình luận, tên và mô tả nhóm. */
  text: string;
  hiddenAt: Date | null;
  /** Bài chứa bình luận, để mở xem. */
  postId: number | null;
  /** Tin nhắn: nằm trong chat của nhóm nào (tên nhóm), hay chat riêng giữa hai người (null). */
  chatGroup?: string | null;
  /** Tin nhắn: cuộc trò chuyện chứa nó, để xoá thông báo hay báo cho người đang mở chat. */
  conversationId?: number | null;
  /** Tin nhắn: ảnh đính kèm (quản trị viên mở được dù tin đã ẩn hay đã thu hồi lúc đang bị báo cáo). */
  imageUrl?: string | null;
  /** Tin nhắn: lúc người gửi thu hồi, nếu đã thu hồi. */
  recalledAt?: Date | null;
  gone: boolean;
};

/** Nội dung và người đứng sau từng thứ bị báo cáo, đọc một lần cho cả danh sách. */
export async function reportTargetPreviews(targets: readonly { targetType: string; targetId: number }[]) {
  const db = await requireDb();
  const ids = (type: string) => [...new Set(targets.filter(target => target.targetType === type).map(target => target.targetId))];
  const accountIds = ids("account");
  const postIds = ids("post");
  const commentIds = ids("comment");
  const groupIds = ids("group");
  const messageIds = ids("message");
  const algorithmIds = ids("algorithm");
  const roomMessageIds = ids("roomMessage");
  const dailyCommentIds = ids("dailyComment");
  const [algorithms, roomMessages] = await Promise.all([
    algorithmIds.length ? db.select({ id: cfopAlgorithmSubmissions.id, authorId: cfopAlgorithmSubmissions.accountId, caseId: cfopAlgorithmSubmissions.caseId, algorithm: cfopAlgorithmSubmissions.algorithm, status: cfopAlgorithmSubmissions.status, createdAt: cfopAlgorithmSubmissions.createdAt }).from(cfopAlgorithmSubmissions).where(inArray(cfopAlgorithmSubmissions.id, algorithmIds)) : [],
    roomMessageIds.length ? db.select({ id: cfopCompetitionMessages.id, authorId: sql<number>`coalesce(${cfopCompetitionMessages.accountId}, 0)`.mapWith(Number), text: cfopCompetitionMessages.content, hiddenAt: cfopCompetitionMessages.hiddenAt }).from(cfopCompetitionMessages).where(inArray(cfopCompetitionMessages.id, roomMessageIds)) : [],
  ]);
  const dailyComments = dailyCommentIds.length ? await db.select({ id: cfopDailyComments.id, authorId: cfopDailyComments.accountId, text: cfopDailyComments.content, hiddenAt: cfopDailyComments.hiddenAt }).from(cfopDailyComments).where(inArray(cfopDailyComments.id, dailyCommentIds)) : [];
  const [posts, comments, groups, messages] = await Promise.all([
    postIds.length ? db.select({ id: cfopFeedPosts.id, authorId: cfopFeedPosts.accountId, text: cfopFeedPosts.text, kind: cfopFeedPosts.kind, hiddenAt: cfopFeedPosts.hiddenAt }).from(cfopFeedPosts).where(inArray(cfopFeedPosts.id, postIds)) : [],
    commentIds.length ? db.select({ id: cfopFeedComments.id, authorId: cfopFeedComments.accountId, text: cfopFeedComments.content, postId: cfopFeedComments.postId, hiddenAt: cfopFeedComments.hiddenAt }).from(cfopFeedComments).where(inArray(cfopFeedComments.id, commentIds)) : [],
    groupIds.length ? db.select({ id: cfopGroups.id, authorId: cfopGroups.ownerId, name: cfopGroups.name, description: cfopGroups.description }).from(cfopGroups).where(inArray(cfopGroups.id, groupIds)) : [],
    messageIds.length
      ? db.select({
        id: cfopMessages.id,
        authorId: cfopMessages.accountId,
        text: cfopMessages.content,
        hiddenAt: cfopMessages.hiddenAt,
        recalledAt: cfopMessages.recalledAt,
        conversationId: cfopMessages.conversationId,
        groupName: cfopGroups.name,
        imageToken: cfopMessageImages.token,
      })
        .from(cfopMessages)
        .innerJoin(cfopConversations, eq(cfopConversations.id, cfopMessages.conversationId))
        .leftJoin(cfopGroups, eq(cfopGroups.id, cfopConversations.groupId))
        .leftJoin(cfopMessageImages, eq(cfopMessageImages.messageId, cfopMessages.id))
        .where(inArray(cfopMessages.id, messageIds))
      : [],
  ]);
  const authorIds = [...new Set([...accountIds, ...posts, ...comments, ...groups, ...messages, ...roomMessages, ...dailyComments].map(row => typeof row === "number" ? row : row.authorId).concat(algorithms.flatMap(row => row.authorId === null ? [] : [row.authorId])))];
  const people = authorIds.length
    ? await db.select({ ...socialPersonSelect, lockedAt: cfopAccounts.lockedAt }).from(cfopAccounts).where(inArray(cfopAccounts.id, authorIds))
    : [];
  const personById = new Map(people.map(person => [person.id, person]));
  const byKey = new Map<string, ReportTargetPreview>();
  const gone: ReportTargetPreview = { author: null, text: "", hiddenAt: null, postId: null, gone: true };
  for (const id of accountIds) {
    const author = personById.get(id) ?? null;
    byKey.set(`account:${id}`, author ? { author, text: "", hiddenAt: null, postId: null, gone: false } : gone);
  }
  // Người gửi công thức có thể đã xóa tài khoản: công thức vẫn còn, chỉ không còn tác giả.
  for (const row of algorithms) byKey.set(`algorithm:${row.id}`, { author: row.authorId === null ? null : personById.get(row.authorId) ?? null, text: `${row.caseId}: ${row.algorithm}`, hiddenAt: row.status === "hidden" ? row.createdAt : null, postId: null, gone: false });
  for (const row of roomMessages) byKey.set(`roomMessage:${row.id}`, { author: personById.get(row.authorId) ?? null, text: row.text, hiddenAt: row.hiddenAt, postId: null, gone: false });
  for (const row of dailyComments) byKey.set(`dailyComment:${row.id}`, { author: personById.get(row.authorId) ?? null, text: row.text, hiddenAt: row.hiddenAt, postId: null, gone: false });
  for (const row of posts) byKey.set(`post:${row.id}`, { author: personById.get(row.authorId) ?? null, text: row.text, hiddenAt: row.hiddenAt, postId: row.id, gone: false });
  for (const row of comments) byKey.set(`comment:${row.id}`, { author: personById.get(row.authorId) ?? null, text: row.text, hiddenAt: row.hiddenAt, postId: row.postId, gone: false });
  for (const row of messages) {
    byKey.set(`message:${row.id}`, {
      author: personById.get(row.authorId) ?? null,
      text: row.text,
      hiddenAt: row.hiddenAt,
      postId: null,
      chatGroup: row.groupName ?? null,
      conversationId: row.conversationId,
      imageUrl: row.imageToken ? chatImageUrl(row.imageToken) : null,
      recalledAt: row.recalledAt,
      gone: false,
    });
  }
  for (const row of groups) byKey.set(`group:${row.id}`, { author: personById.get(row.authorId) ?? null, text: [row.name, row.description].filter(Boolean).join(" · "), hiddenAt: null, postId: null, gone: false });
  return (targetType: string, targetId: number) => byKey.get(`${targetType}:${targetId}`) ?? gone;
}

export async function reportersById(ids: readonly number[]) {
  if (ids.length === 0) return new Map<number, SocialPerson>();
  const db = await requireDb();
  const rows = await db.select(socialPersonSelect).from(cfopAccounts).where(inArray(cfopAccounts.id, [...ids]));
  return new Map(rows.map(row => [row.id, row]));
}
