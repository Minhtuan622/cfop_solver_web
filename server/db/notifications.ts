import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import {
  cfopAccounts,
  cfopCompetitionRooms,
  cfopConversations,
  cfopFeedPosts,
  cfopGroupEvents,
  cfopGroups,
  cfopNotifications,
  cfopNotificationSettings,
  cfopSocialBlocks,
  cfopSocialReports,
} from "../../drizzle/schema";
import {
  isNotificationKind,
  isReportResolution,
  NOTIFICATION_LIST_LIMIT,
  parseDisabledToggles,
  type NotificationItem,
  type NotificationKind,
  type NotificationToggle,
} from "../../shared/notifications";
import { requireDb } from "./core";
import { blockedEitherWay } from "./feed";
import { socialPersonSelect } from "./social";

export async function getNotificationSettings(accountId: number): Promise<NotificationToggle[]> {
  const db = await requireDb();
  const row = (await db.select({ disabled: cfopNotificationSettings.disabled }).from(cfopNotificationSettings).where(eq(cfopNotificationSettings.accountId, accountId)).limit(1))[0];
  return parseDisabledToggles(row?.disabled ?? "");
}

export async function saveNotificationSettings(accountId: number, disabled: readonly NotificationToggle[]) {
  const db = await requireDb();
  const value = parseDisabledToggles([...disabled]).join(",");
  await db.insert(cfopNotificationSettings).values({ accountId, disabled: value }).onDuplicateKeyUpdate({ set: { disabled: value } });
}

/** Loại đã tắt của nhiều người cùng lúc; ai chưa có dòng cài đặt thì không có trong Map (bật hết). */
export async function disabledTogglesFor(accountIds: readonly number[]) {
  const result = new Map<number, NotificationToggle[]>();
  if (accountIds.length === 0) return result;
  const db = await requireDb();
  const rows = await db
    .select({ accountId: cfopNotificationSettings.accountId, disabled: cfopNotificationSettings.disabled })
    .from(cfopNotificationSettings)
    .where(inArray(cfopNotificationSettings.accountId, [...accountIds]));
  for (const row of rows) result.set(row.accountId, parseDisabledToggles(row.disabled));
  return result;
}

/** Những người trong danh sách đã chặn actor hoặc bị actor chặn. */
export async function blockedAmong(actorId: number, accountIds: readonly number[]) {
  const result = new Set<number>();
  if (accountIds.length === 0) return result;
  const db = await requireDb();
  const ids = [...accountIds];
  const rows = await db
    .select({ blockerId: cfopSocialBlocks.blockerId, blockedId: cfopSocialBlocks.blockedId })
    .from(cfopSocialBlocks)
    .where(or(
      and(eq(cfopSocialBlocks.blockerId, actorId), inArray(cfopSocialBlocks.blockedId, ids)),
      and(eq(cfopSocialBlocks.blockedId, actorId), inArray(cfopSocialBlocks.blockerId, ids)),
    ));
  for (const row of rows) result.add(row.blockerId === actorId ? row.blockedId : row.blockerId);
  return result;
}

export type ExistingNotification = { accountId: number; actorId: number; readAt: number | null };

/** Dòng đang có của một khoá gộp ở những người nhận này, để biết ai đang có thông báo chưa đọc. */
export async function existingNotifications(groupKey: string, accountIds: readonly number[]) {
  const result = new Map<number, ExistingNotification>();
  if (accountIds.length === 0) return result;
  const db = await requireDb();
  const rows = await db
    .select({ accountId: cfopNotifications.accountId, actorId: cfopNotifications.actorId, readAt: cfopNotifications.readAt })
    .from(cfopNotifications)
    .where(and(eq(cfopNotifications.groupKey, groupKey), inArray(cfopNotifications.accountId, [...accountIds])));
  for (const row of rows) result.set(row.accountId, row);
  return result;
}

export type NotificationWrite = { kind: NotificationKind; groupKey: string; actorId: number; refId: number | null; snippet: string };

/**
 * Ghi thông báo cho nhiều người nhận một lần. Trùng khoá gộp thì cộng dồn count khi dòng còn chưa đọc,
 * đọc rồi thì bắt đầu lại từ 1. Thứ tự cột trong bảng (count trước readAt) bảo đảm count đọc readAt cũ.
 */
export async function upsertNotifications(write: NotificationWrite, accountIds: readonly number[], now = Date.now()) {
  if (accountIds.length === 0) return;
  const db = await requireDb();
  await db
    .insert(cfopNotifications)
    .values(accountIds.map(accountId => ({ accountId, ...write, count: 1, readAt: null, updatedAt: now })))
    .onDuplicateKeyUpdate({
      set: {
        kind: write.kind,
        actorId: write.actorId,
        refId: write.refId,
        count: sql`if(${cfopNotifications.readAt} is null, ${cfopNotifications.count} + 1, 1)`,
        snippet: write.snippet,
        readAt: null,
        updatedAt: now,
      },
    });
}

export async function deleteNotificationGroup(accountId: number, groupKey: string) {
  const db = await requireDb();
  await db.delete(cfopNotifications).where(and(eq(cfopNotifications.accountId, accountId), eq(cfopNotifications.groupKey, groupKey)));
}

/** Đánh dấu đã đọc: cả chuông, vài dòng theo id hoặc một khoá gộp (vd khi đã mở cuộc trò chuyện). */
export async function markNotificationsRead(accountId: number, scope: { ids?: readonly number[]; groupKey?: string } = {}, now = Date.now()) {
  const db = await requireDb();
  const conditions = [eq(cfopNotifications.accountId, accountId), isNull(cfopNotifications.readAt)];
  if (scope.ids) {
    if (scope.ids.length === 0) return;
    conditions.push(inArray(cfopNotifications.id, [...scope.ids]));
  }
  if (scope.groupKey) conditions.push(eq(cfopNotifications.groupKey, scope.groupKey));
  await db.update(cfopNotifications).set({ readAt: now }).where(and(...conditions));
}

export async function countUnreadNotifications(accountId: number) {
  const db = await requireDb();
  const rows = await db
    .select({ n: sql<number>`count(*)` })
    .from(cfopNotifications)
    .where(and(eq(cfopNotifications.accountId, accountId), isNull(cfopNotifications.readAt), sql`not ${blockedEitherWay(accountId, cfopNotifications.actorId)}`));
  return Number(rows[0]?.n ?? 0);
}

/**
 * Thông báo mới nhất trước. Bỏ dòng của người chặn hoặc bị chặn, và dòng mà thứ được nhắc tới đã không còn
 * (bài bị xoá hay bị ẩn, nhóm bị xoá, phòng bị xoá, cuộc trò chuyện không còn).
 */
/** Thông báo về một bài viết, và về một buổi tập của nhóm. */
const POST_KINDS = ["like", "comment", "reply", "mention", "post_mention", "share"] as const;
const EVENT_KINDS = ["group_event", "event_reminder", "event_update"] as const;

export async function listNotifications(accountId: number, limit = NOTIFICATION_LIST_LIMIT): Promise<NotificationItem[]> {
  const db = await requireDb();
  const n = cfopNotifications;
  const rows = await db
    .select({
      id: n.id,
      kind: n.kind,
      count: n.count,
      snippet: n.snippet,
      updatedAt: n.updatedAt,
      readAt: n.readAt,
      refId: n.refId,
      actor: { id: socialPersonSelect.id, displayName: socialPersonSelect.displayName, avatarUrl: socialPersonSelect.avatarUrl },
      postId: cfopFeedPosts.id,
      postGroupId: cfopFeedPosts.groupId,
      postAuthorId: cfopFeedPosts.accountId,
      postHidden: cfopFeedPosts.hiddenAt,
      conversationId: cfopConversations.id,
      groupId: cfopGroups.id,
      eventId: cfopGroupEvents.id,
      groupName: cfopGroups.name,
      roomCode: cfopCompetitionRooms.code,
      reportTargetType: cfopSocialReports.targetType,
      reportResolution: cfopSocialReports.resolution,
    })
    .from(n)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, n.actorId))
    .leftJoin(cfopFeedPosts, and(inArray(n.kind, POST_KINDS), eq(cfopFeedPosts.id, n.refId)))
    .leftJoin(cfopConversations, and(inArray(n.kind, ["message", "chat_mention"]), eq(cfopConversations.id, n.refId)))
    .leftJoin(cfopGroupEvents, and(inArray(n.kind, EVENT_KINDS), eq(cfopGroupEvents.id, n.refId)))
    .leftJoin(cfopGroups, or(
      and(eq(n.kind, "group_invite"), eq(cfopGroups.id, n.refId)),
      and(inArray(n.kind, EVENT_KINDS), eq(cfopGroups.id, cfopGroupEvents.groupId)),
      and(inArray(n.kind, ["message", "chat_mention"]), eq(cfopGroups.id, cfopConversations.groupId)),
    ))
    .leftJoin(cfopCompetitionRooms, and(eq(n.kind, "room_invite"), eq(cfopCompetitionRooms.id, n.refId)))
    .leftJoin(cfopSocialReports, and(eq(n.kind, "report_done"), eq(cfopSocialReports.id, n.refId)))
    .where(and(eq(n.accountId, accountId), sql`not ${blockedEitherWay(accountId, n.actorId)}`))
    .orderBy(desc(n.updatedAt), desc(n.id))
    .limit(limit);
  const items: NotificationItem[] = [];
  for (const row of rows) {
    if (!isNotificationKind(row.kind)) continue;
    if ((POST_KINDS as readonly string[]).includes(row.kind) && (row.postId === null || row.postHidden !== null)) continue;
    // Buổi tập đã bị xoá thì bỏ thông báo về nó.
    if ((EVENT_KINDS as readonly string[]).includes(row.kind) && row.groupId === null) continue;
    if ((row.kind === "message" || row.kind === "chat_mention") && row.conversationId === null) continue;
    if (row.kind === "group_invite" && row.groupId === null) continue;
    if (row.kind === "room_invite" && row.roomCode === null) continue;
    const report = row.kind === "report_done" && row.reportTargetType && row.reportResolution && isReportResolution(row.reportResolution)
      ? { targetType: row.reportTargetType, resolution: row.reportResolution }
      : null;
    if (row.kind === "report_done" && !report) continue;
    items.push({
      id: row.id,
      kind: row.kind,
      count: row.count,
      snippet: row.snippet,
      updatedAt: row.updatedAt,
      read: row.readAt !== null,
      actor: row.actor,
      ref: {
        postId: row.postId ?? null,
        postGroupId: row.postGroupId ?? null,
        postAuthorId: row.postAuthorId ?? null,
        groupId: row.groupId ?? null,
        ...(typeof row.eventId === "number" ? { eventId: row.eventId } : {}),
        groupName: row.groupName ?? null,
        roomCode: row.roomCode ?? null,
        conversationId: row.conversationId ?? null,
        report,
      },
    });
  }
  return items;
}
