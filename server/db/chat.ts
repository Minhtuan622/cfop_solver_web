import { and, desc, eq, gt, inArray, isNotNull, isNull, like, lt, or, sql } from "drizzle-orm";
import {
  cfopAccounts,
  cfopConversationMutes,
  cfopConversationReads,
  cfopConversations,
  cfopGroupMembers,
  cfopGroups,
  cfopMessageImages,
  cfopMessagePins,
  cfopMessageReactions,
  cfopMessages,
  cfopNotifications,
  cfopSocialBlocks,
  cfopSocialReports,
} from "../../drizzle/schema";
import { asChatKind, CHAT_LIST_LIMIT, CHAT_PAGE_SIZE, CHAT_PINS_MAX, CHAT_SEARCH_LIMIT, CHAT_SEEN_LIST_LIMIT, directPair, type ChatKind } from "../../shared/chat";
import { emptyReactionCounts, isFeedReaction, parseFeedMentions, type FeedMention, type FeedReaction, type FeedReactionCounts } from "../../shared/feed";
import { effectiveAvatarUrl } from "./accountSelectors";
import { requireDb } from "./core";
import { blockedEitherWay } from "./feed";
import { likePattern, socialPersonSelect, type SocialPerson } from "./social";

export type ConversationRow = {
  id: number;
  kind: ChatKind;
  accountA: number | null;
  accountB: number | null;
  groupId: number | null;
};

export type ChatImageRef = { token: string; width: number; height: number };

export type ChatMessageRow = {
  id: number;
  conversationId: number;
  author: SocialPerson;
  /** Tin quản trị viên đã ẩn hay người gửi đã thu hồi: content để trống, máy chủ không gửi nội dung cũ đi đâu nữa. */
  content: string;
  hidden: boolean;
  recalled: boolean;
  image: ChatImageRef | null;
  createdAt: Date;
  replyToId: number | null;
  /** Người được nhắc tên trong tin; rỗng khi tin đã bị ẩn hay thu hồi. */
  mentions: FeedMention[];
  /** Tin được chuyển tiếp từ cuộc trò chuyện khác. */
  forwarded: boolean;
  /** Người gửi đã sửa chữ trong tin. */
  edited: boolean;
};

/** Phần tin gốc hiện trên tin trả lời. unavailable: tin gốc đã bị ẩn, thu hồi, xoá hay của người đã chặn nhau. */
export type ChatReplyPreview =
  | { id: number; unavailable: false; author: { id: number; displayName: string }; content: string; hasImage: boolean }
  | { id: number; unavailable: true };

export type ConversationListRow = {
  id: number;
  kind: ChatKind;
  groupId: number | null;
  groupName: string | null;
  other: SocialPerson | null;
  lastMessage: { id: number; authorId: number; content: string; hidden: boolean; recalled: boolean; hasImage: boolean; createdAt: Date } | null;
  unread: number;
  /** Mình đang tắt thông báo cuộc trò chuyện này; mutedUntil rỗng là tắt tới khi tự bật lại. */
  muted: boolean;
  mutedUntil: Date | null;
};

const conversationSelect = {
  id: cfopConversations.id,
  kind: cfopConversations.kind,
  accountA: cfopConversations.accountA,
  accountB: cfopConversations.accountB,
  groupId: cfopConversations.groupId,
};

function toConversation(row: { id: number; kind: string; accountA: number | null; accountB: number | null; groupId: number | null }): ConversationRow {
  return { ...row, kind: asChatKind(row.kind) };
}

export async function findConversation(id: number): Promise<ConversationRow | null> {
  const db = await requireDb();
  const row = (await db.select(conversationSelect).from(cfopConversations).where(eq(cfopConversations.id, id)).limit(1))[0];
  return row ? toConversation(row) : null;
}

/** Cuộc trò chuyện giữa hai người, tạo mới khi chưa có. */
export async function ensureDirectConversation(a: number, b: number): Promise<number> {
  const db = await requireDb();
  const [accountA, accountB] = directPair(a, b);
  const where = and(eq(cfopConversations.accountA, accountA), eq(cfopConversations.accountB, accountB));
  const existing = (await db.select({ id: cfopConversations.id }).from(cfopConversations).where(where).limit(1))[0];
  if (existing) return existing.id;
  await db.insert(cfopConversations).values({ kind: "direct", accountA, accountB }).onDuplicateKeyUpdate({ set: { accountA } });
  const row = (await db.select({ id: cfopConversations.id }).from(cfopConversations).where(where).limit(1))[0];
  return row!.id;
}

/** Cuộc trò chuyện của nhóm, tạo mới khi chưa có. */
export async function ensureGroupConversation(groupId: number): Promise<number> {
  const db = await requireDb();
  const where = eq(cfopConversations.groupId, groupId);
  const existing = (await db.select({ id: cfopConversations.id }).from(cfopConversations).where(where).limit(1))[0];
  if (existing) return existing.id;
  await db.insert(cfopConversations).values({ kind: "group", groupId }).onDuplicateKeyUpdate({ set: { groupId } });
  const row = (await db.select({ id: cfopConversations.id }).from(cfopConversations).where(where).limit(1))[0];
  return row!.id;
}

/** Ghi tin mới (kèm ảnh nếu có), đánh dấu người gửi đã xem tới tin đó. */
export async function insertChatMessage(
  conversationId: number,
  accountId: number,
  content: string,
  image: (ChatImageRef & { image: string }) | null = null,
  replyToId: number | null = null,
  mentions: readonly FeedMention[] = [],
  forwarded = false,
) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const [result] = await tx.insert(cfopMessages).values({ conversationId, accountId, content, replyToId, mentions: mentions.length ? mentions : null, forwarded });
    const id = Number(result.insertId);
    if (image) await tx.insert(cfopMessageImages).values({ messageId: id, ...image });
    const now = new Date();
    await tx.update(cfopConversations).set({ lastMessageAt: now }).where(eq(cfopConversations.id, conversationId));
    await tx.insert(cfopConversationReads).values({ conversationId, accountId, lastReadMessageId: id })
      .onDuplicateKeyUpdate({ set: { lastReadMessageId: sql`greatest(${cfopConversationReads.lastReadMessageId}, ${id})` } });
    return { id, createdAt: now };
  });
}

/**
 * Một trang tin, mới nhất trước. Tin của người chặn mình hoặc bị mình chặn không hiện
 * (chỉ có ý nghĩa trong chat nhóm, vì chat hai người đã bị ẩn khi chặn nhau).
 */
export async function listChatMessages(conversationId: number, viewerId: number, cursor: number | null, limit = CHAT_PAGE_SIZE): Promise<ChatMessageRow[]> {
  const db = await requireDb();
  const rows = await db
    .select({
      id: cfopMessages.id,
      conversationId: cfopMessages.conversationId,
      content: cfopMessages.content,
      hiddenAt: cfopMessages.hiddenAt,
      recalledAt: cfopMessages.recalledAt,
      createdAt: cfopMessages.createdAt,
      replyToId: cfopMessages.replyToId,
      mentions: cfopMessages.mentions,
      forwarded: cfopMessages.forwarded,
      editedAt: cfopMessages.editedAt,
      author: socialPersonSelect,
      imageToken: cfopMessageImages.token,
      imageWidth: cfopMessageImages.width,
      imageHeight: cfopMessageImages.height,
    })
    .from(cfopMessages)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopMessages.accountId))
    .leftJoin(cfopMessageImages, eq(cfopMessageImages.messageId, cfopMessages.id))
    .where(and(
      eq(cfopMessages.conversationId, conversationId),
      cursor ? lt(cfopMessages.id, cursor) : undefined,
      sql`not ${blockedEitherWay(viewerId, cfopMessages.accountId)}`,
    ))
    .orderBy(desc(cfopMessages.id))
    .limit(limit);
  return rows.map(({ hiddenAt, recalledAt, imageToken, imageWidth, imageHeight, mentions, editedAt, ...row }) => {
    const gone = hiddenAt != null || recalledAt != null;
    return {
      ...row,
      content: gone ? "" : row.content,
      mentions: gone ? [] : parseFeedMentions(mentions),
      forwarded: Boolean(row.forwarded),
      edited: !gone && editedAt != null,
      hidden: hiddenAt != null,
      recalled: hiddenAt == null && recalledAt != null,
      image: !gone && imageToken ? { token: imageToken, width: imageWidth ?? 0, height: imageHeight ?? 0 } : null,
      author: { ...row.author, isPrivate: Boolean(row.author.isPrivate) },
    };
  });
}

/** Tin gốc của các tin trả lời trong một trang, trong đúng cuộc trò chuyện đó. */
export async function listReplyPreviews(conversationId: number, ids: readonly number[], viewerId: number): Promise<Map<number, ChatReplyPreview>> {
  const previews = new Map<number, ChatReplyPreview>();
  const unique = [...new Set(ids)];
  if (!unique.length) return previews;
  const db = await requireDb();
  const rows = await db.select({
    id: cfopMessages.id,
    content: cfopMessages.content,
    hiddenAt: cfopMessages.hiddenAt,
    recalledAt: cfopMessages.recalledAt,
    authorId: cfopAccounts.id,
    authorName: cfopAccounts.displayName,
    imageId: cfopMessageImages.id,
  })
    .from(cfopMessages)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopMessages.accountId))
    .leftJoin(cfopMessageImages, eq(cfopMessageImages.messageId, cfopMessages.id))
    .where(and(
      inArray(cfopMessages.id, unique),
      eq(cfopMessages.conversationId, conversationId),
      sql`not ${blockedEitherWay(viewerId, cfopMessages.accountId)}`,
    ));
  for (const row of rows) {
    previews.set(row.id, row.hiddenAt != null || row.recalledAt != null
      ? { id: row.id, unavailable: true }
      : { id: row.id, unavailable: false, author: { id: row.authorId, displayName: row.authorName }, content: row.content, hasImage: row.imageId != null });
  }
  for (const id of unique) if (!previews.has(id)) previews.set(id, { id, unavailable: true });
  return previews;
}

export type MessageReactionSummary = { reactions: FeedReactionCounts; myReaction: FeedReaction | null };

/** Cảm xúc của một trang tin: đếm theo từng loại và cảm xúc người xem đã thả. Hai truy vấn theo khoá chính. */
export async function listMessageReactions(messageIds: readonly number[], viewerId: number): Promise<Map<number, MessageReactionSummary>> {
  const summaries = new Map<number, MessageReactionSummary>();
  if (!messageIds.length) return summaries;
  const db = await requireDb();
  const ids = Array.from(new Set(messageIds));
  const [counts, mine] = await Promise.all([
    db.select({ messageId: cfopMessageReactions.messageId, reaction: cfopMessageReactions.reaction, count: sql<number>`count(*)` })
      .from(cfopMessageReactions)
      .where(inArray(cfopMessageReactions.messageId, ids))
      .groupBy(cfopMessageReactions.messageId, cfopMessageReactions.reaction),
    db.select({ messageId: cfopMessageReactions.messageId, reaction: cfopMessageReactions.reaction })
      .from(cfopMessageReactions)
      .where(and(inArray(cfopMessageReactions.messageId, ids), eq(cfopMessageReactions.accountId, viewerId))),
  ]);
  const summary = (messageId: number) => {
    let current = summaries.get(messageId);
    if (!current) {
      current = { reactions: emptyReactionCounts(), myReaction: null };
      summaries.set(messageId, current);
    }
    return current;
  };
  for (const row of counts) if (isFeedReaction(row.reaction)) summary(row.messageId).reactions[row.reaction] += Number(row.count);
  for (const row of mine) if (isFeedReaction(row.reaction)) summary(row.messageId).myReaction = row.reaction;
  return summaries;
}

/** Thả, đổi hoặc bỏ (reaction null) cảm xúc của một người với một tin. */
export async function setMessageReaction(messageId: number, accountId: number, reaction: FeedReaction | null) {
  const db = await requireDb();
  const where = and(eq(cfopMessageReactions.messageId, messageId), eq(cfopMessageReactions.accountId, accountId));
  if (reaction === null) await db.delete(cfopMessageReactions).where(where);
  else await db.insert(cfopMessageReactions).values({ messageId, accountId, reaction }).onDuplicateKeyUpdate({ set: { reaction } });
}

export type ChatPinRow = {
  id: number;
  author: { id: number; displayName: string };
  content: string;
  hasImage: boolean;
  pinnedAt: Date;
};

/** Tin đang ghim, mới ghim trước; bỏ tin đã ẩn, đã thu hồi và tin của người đã chặn nhau với người xem. */
export async function listConversationPins(conversationId: number, viewerId: number): Promise<ChatPinRow[]> {
  const db = await requireDb();
  const rows = await db.select({
    id: cfopMessages.id,
    content: cfopMessages.content,
    authorId: cfopAccounts.id,
    authorName: cfopAccounts.displayName,
    imageId: cfopMessageImages.id,
    pinnedAt: cfopMessagePins.pinnedAt,
  })
    .from(cfopMessagePins)
    .innerJoin(cfopMessages, eq(cfopMessages.id, cfopMessagePins.messageId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopMessages.accountId))
    .leftJoin(cfopMessageImages, eq(cfopMessageImages.messageId, cfopMessages.id))
    .where(and(
      eq(cfopMessagePins.conversationId, conversationId),
      isNull(cfopMessages.hiddenAt),
      isNull(cfopMessages.recalledAt),
      sql`not ${blockedEitherWay(viewerId, cfopMessages.accountId)}`,
    ))
    .orderBy(desc(cfopMessagePins.pinnedAt), desc(cfopMessagePins.messageId))
    .limit(CHAT_PINS_MAX);
  return rows.map(row => ({
    id: row.id,
    author: { id: row.authorId, displayName: row.authorName },
    content: row.content,
    hasImage: row.imageId != null,
    pinnedAt: row.pinnedAt,
  }));
}

export type ChatSearchRow = { id: number; author: { id: number; displayName: string }; content: string; createdAt: Date };

/**
 * Tin có chứa chữ cần tìm trong một cuộc trò chuyện, mới nhất trước. Đi lùi theo index (conversationId, id)
 * và dừng khi đủ kết quả, nên không quét cả bảng tin. Bỏ tin đã ẩn, đã thu hồi và của người chặn nhau với người xem.
 */
export async function searchConversation(conversationId: number, viewerId: number, query: string, limit = CHAT_SEARCH_LIMIT): Promise<ChatSearchRow[]> {
  const db = await requireDb();
  const rows = await db.select({
    id: cfopMessages.id,
    content: cfopMessages.content,
    createdAt: cfopMessages.createdAt,
    authorId: cfopAccounts.id,
    authorName: cfopAccounts.displayName,
  })
    .from(cfopMessages)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopMessages.accountId))
    .where(and(
      eq(cfopMessages.conversationId, conversationId),
      isNull(cfopMessages.hiddenAt),
      isNull(cfopMessages.recalledAt),
      like(cfopMessages.content, likePattern(query)),
      sql`not ${blockedEitherWay(viewerId, cfopMessages.accountId)}`,
    ))
    .orderBy(desc(cfopMessages.id))
    .limit(limit);
  return rows.map(row => ({ id: row.id, author: { id: row.authorId, displayName: row.authorName }, content: row.content, createdAt: row.createdAt }));
}

/**
 * Ghim một tin. Dọn ghim của tin đã ẩn hay thu hồi, rồi bỏ những tin ghim cũ nhất
 * để cuộc trò chuyện giữ tối đa CHAT_PINS_MAX tin. Ghim lại tin đã ghim thì đưa nó lên đầu.
 */
export async function pinChatMessage(message: { id: number; conversationId: number }, pinnedBy: number, now = new Date()) {
  const db = await requireDb();
  await db.transaction(async tx => {
    const current = await tx.select({
      messageId: cfopMessagePins.messageId,
      hiddenAt: cfopMessages.hiddenAt,
      recalledAt: cfopMessages.recalledAt,
    })
      .from(cfopMessagePins)
      .innerJoin(cfopMessages, eq(cfopMessages.id, cfopMessagePins.messageId))
      .where(eq(cfopMessagePins.conversationId, message.conversationId))
      .orderBy(desc(cfopMessagePins.pinnedAt), desc(cfopMessagePins.messageId));
    const kept = current.filter(pin => pin.hiddenAt == null && pin.recalledAt == null && pin.messageId !== message.id);
    const drop = [
      ...current.filter(pin => pin.hiddenAt != null || pin.recalledAt != null).map(pin => pin.messageId),
      ...kept.slice(CHAT_PINS_MAX - 1).map(pin => pin.messageId),
    ];
    if (drop.length) await tx.delete(cfopMessagePins).where(inArray(cfopMessagePins.messageId, drop));
    await tx.insert(cfopMessagePins)
      .values({ messageId: message.id, conversationId: message.conversationId, pinnedBy, pinnedAt: now })
      .onDuplicateKeyUpdate({ set: { pinnedBy, pinnedAt: now } });
  });
}

export async function unpinChatMessage(messageId: number) {
  const db = await requireDb();
  await db.delete(cfopMessagePins).where(eq(cfopMessagePins.messageId, messageId));
}

/**
 * Người gửi thu hồi tin. Nội dung và ảnh bị xoá hẳn, trừ khi tin đang có báo cáo chờ xử lý
 * (giữ lại để quản trị viên còn xem được; người trong cuộc trò chuyện vẫn chỉ thấy dòng đã thu hồi).
 * Đoạn trích tin đó trong chuông thông báo của người khác cũng bị xoá.
 */
export async function recallChatMessage(message: { id: number; conversationId: number; accountId: number }, now = new Date()) {
  const db = await requireDb();
  const reported = (await db.select({ id: cfopSocialReports.id }).from(cfopSocialReports).where(and(
    eq(cfopSocialReports.targetType, "message"),
    eq(cfopSocialReports.targetId, message.id),
    eq(cfopSocialReports.status, "open"),
  )).limit(1)).length > 0;
  await db.transaction(async tx => {
    await tx.update(cfopMessages).set(reported ? { recalledAt: now } : { recalledAt: now, content: "" }).where(eq(cfopMessages.id, message.id));
    if (!reported) await tx.delete(cfopMessageImages).where(eq(cfopMessageImages.messageId, message.id));
    await tx.update(cfopNotifications).set({ snippet: "" }).where(and(
      eq(cfopNotifications.kind, "message"),
      eq(cfopNotifications.refId, message.conversationId),
      eq(cfopNotifications.actorId, message.accountId),
    ));
  });
  return { keptForReview: reported };
}

/** Tin đang có báo cáo chờ xử lý: giữ nguyên nội dung cho quản trị viên xem. */
export async function hasOpenMessageReport(messageId: number) {
  const db = await requireDb();
  return (await db.select({ id: cfopSocialReports.id }).from(cfopSocialReports).where(and(
    eq(cfopSocialReports.targetType, "message"),
    eq(cfopSocialReports.targetId, messageId),
    eq(cfopSocialReports.status, "open"),
  )).limit(1)).length > 0;
}

/** Người gửi sửa chữ trong tin của mình; tên được nhắc tính lại theo chữ mới. */
export async function editChatMessage(messageId: number, content: string, mentions: readonly FeedMention[], now = new Date()) {
  const db = await requireDb();
  await db.update(cfopMessages)
    .set({ content, mentions: mentions.length ? mentions : null, editedAt: now })
    .where(and(eq(cfopMessages.id, messageId), isNull(cfopMessages.recalledAt), isNull(cfopMessages.hiddenAt)));
}

/** Xoá hẳn nội dung và ảnh của tin đã thu hồi khi không còn báo cáo nào đang chờ xét. */
export async function purgeRecalledMessage(messageId: number) {
  const db = await requireDb();
  const open = await db.select({ id: cfopSocialReports.id }).from(cfopSocialReports).where(and(
    eq(cfopSocialReports.targetType, "message"),
    eq(cfopSocialReports.targetId, messageId),
    eq(cfopSocialReports.status, "open"),
  )).limit(1);
  if (open.length) return;
  await db.transaction(async tx => {
    await tx.update(cfopMessages).set({ content: "" }).where(and(eq(cfopMessages.id, messageId), isNotNull(cfopMessages.recalledAt)));
    await tx.delete(cfopMessageImages).where(eq(cfopMessageImages.messageId, messageId));
  });
}

/** Ảnh trong tin nhắn kèm cuộc trò chuyện và người gửi, để kiểm quyền trước khi trả ảnh. */
export async function findChatImageForServing(token: string) {
  const db = await requireDb();
  return (await db.select({
    image: cfopMessageImages.image,
    messageId: cfopMessages.id,
    conversationId: cfopMessages.conversationId,
    authorId: cfopMessages.accountId,
    hiddenAt: cfopMessages.hiddenAt,
    recalledAt: cfopMessages.recalledAt,
  }).from(cfopMessageImages)
    .innerJoin(cfopMessages, eq(cfopMessages.id, cfopMessageImages.messageId))
    .where(eq(cfopMessageImages.token, token)).limit(1))[0] ?? null;
}

/** Ảnh của một tin, để chuyển tiếp sang cuộc trò chuyện khác. */
export async function findMessageImage(messageId: number) {
  const db = await requireDb();
  return (await db.select({
    token: cfopMessageImages.token,
    image: cfopMessageImages.image,
    width: cfopMessageImages.width,
    height: cfopMessageImages.height,
  }).from(cfopMessageImages).where(eq(cfopMessageImages.messageId, messageId)).limit(1))[0] ?? null;
}

export async function findChatMessage(id: number) {
  const db = await requireDb();
  return (await db.select().from(cfopMessages).where(eq(cfopMessages.id, id)).limit(1))[0] ?? null;
}

/**
 * Người này có đang đọc được cuộc trò chuyện không: chat hai người mà mình ở trong và không chặn nhau,
 * hoặc chat của nhóm mình đang ở. Dùng khi báo cáo một tin nhắn.
 */
export async function canViewConversation(conversationId: number, viewerId: number) {
  const db = await requireDb();
  const rows = await db.select({ id: cfopConversations.id }).from(cfopConversations)
    .where(and(eq(cfopConversations.id, conversationId), visibleTo(viewerId)))
    .limit(1);
  return rows.length > 0;
}

/** Ghi lại tin cuối mình đã xem, không bao giờ lùi lại. */
export async function markConversationRead(conversationId: number, accountId: number, messageId: number) {
  const db = await requireDb();
  await db.insert(cfopConversationReads).values({ conversationId, accountId, lastReadMessageId: messageId })
    .onDuplicateKeyUpdate({ set: { lastReadMessageId: sql`greatest(${cfopConversationReads.lastReadMessageId}, ${messageId})` } });
}

/** Tin cuối chính mình đã xem trong cuộc trò chuyện; 0 khi chưa xem tin nào. Đọc theo khoá chính. */
export async function myLastRead(conversationId: number, accountId: number) {
  const db = await requireDb();
  const row = (await db.select({ id: cfopConversationReads.lastReadMessageId }).from(cfopConversationReads)
    .where(and(eq(cfopConversationReads.conversationId, conversationId), eq(cfopConversationReads.accountId, accountId))).limit(1))[0];
  return row?.id ?? 0;
}

/**
 * Những người khác đã xem tới một tin, xem gần nhất trước, tối đa CHAT_SEEN_LIST_LIMIT người.
 * Bỏ người chặn nhau với người xem và tài khoản đã khoá.
 */
export async function listMessageSeenBy(conversationId: number, messageId: number, viewerId: number, limit = CHAT_SEEN_LIST_LIMIT): Promise<SocialPerson[]> {
  const db = await requireDb();
  const rows = await db.select(socialPersonSelect)
    .from(cfopConversationReads)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopConversationReads.accountId))
    .where(and(
      eq(cfopConversationReads.conversationId, conversationId),
      sql`${cfopConversationReads.lastReadMessageId} >= ${messageId}`,
      sql`${cfopConversationReads.accountId} <> ${viewerId}`,
      isNull(cfopAccounts.lockedAt),
      sql`not ${blockedEitherWay(viewerId, cfopConversationReads.accountId)}`,
    ))
    .orderBy(desc(cfopConversationReads.updatedAt))
    .limit(limit);
  return rows.map(row => ({ ...row, isPrivate: Boolean(row.isPrivate) }));
}

/** Tin cuối mỗi người khác đã xem, bỏ qua người chặn mình hoặc bị mình chặn. */
export async function otherReads(conversationId: number, viewerId: number) {
  const db = await requireDb();
  const rows = await db
    .select({ accountId: cfopConversationReads.accountId, lastReadMessageId: cfopConversationReads.lastReadMessageId })
    .from(cfopConversationReads)
    .where(and(
      eq(cfopConversationReads.conversationId, conversationId),
      sql`${cfopConversationReads.accountId} <> ${viewerId}`,
      sql`not ${blockedEitherWay(viewerId, cfopConversationReads.accountId)}`,
    ));
  return rows;
}

function otherOf(viewerId: number) {
  return sql`(case when ${cfopConversations.accountA} = ${viewerId} then ${cfopConversations.accountB} else ${cfopConversations.accountA} end)`;
}

/** Những cuộc trò chuyện mình thấy được: chat hai người không bị chặn, và chat các nhóm mình đang ở. */
function visibleTo(viewerId: number) {
  const direct = and(
    eq(cfopConversations.kind, "direct"),
    or(eq(cfopConversations.accountA, viewerId), eq(cfopConversations.accountB, viewerId)),
    sql`not exists (select 1 from ${cfopSocialBlocks} where (${cfopSocialBlocks.blockerId} = ${viewerId} and ${cfopSocialBlocks.blockedId} = ${otherOf(viewerId)}) or (${cfopSocialBlocks.blockerId} = ${otherOf(viewerId)} and ${cfopSocialBlocks.blockedId} = ${viewerId}))`,
  );
  const group = and(
    eq(cfopConversations.kind, "group"),
    sql`exists (select 1 from ${cfopGroupMembers} where ${cfopGroupMembers.groupId} = ${cfopConversations.groupId} and ${cfopGroupMembers.accountId} = ${viewerId})`,
  );
  return and(isNotNull(cfopConversations.lastMessageAt), or(direct, group))!;
}

function unreadCount(viewerId: number) {
  return sql<number>`(select count(*) from ${cfopMessages} where ${cfopMessages.conversationId} = ${cfopConversations.id}
    and ${cfopMessages.accountId} <> ${viewerId}
    and ${cfopMessages.id} > coalesce((select ${cfopConversationReads.lastReadMessageId} from ${cfopConversationReads} where ${cfopConversationReads.conversationId} = ${cfopConversations.id} and ${cfopConversationReads.accountId} = ${viewerId}), 0)
    and not ${blockedEitherWay(viewerId, cfopMessages.accountId)})`;
}

/** Mình đang tắt thông báo cuộc trò chuyện này (chưa hết hạn). */
function mutedNow(viewerId: number) {
  return sql<number>`exists (select 1 from ${cfopConversationMutes} where ${cfopConversationMutes.conversationId} = ${cfopConversations.id}
    and ${cfopConversationMutes.accountId} = ${viewerId}
    and (${cfopConversationMutes.mutedUntil} is null or ${cfopConversationMutes.mutedUntil} > now()))`;
}

function mutedUntilOf(viewerId: number) {
  return sql<Date | string | null>`(select ${cfopConversationMutes.mutedUntil} from ${cfopConversationMutes} where ${cfopConversationMutes.conversationId} = ${cfopConversations.id}
    and ${cfopConversationMutes.accountId} = ${viewerId})`;
}

function lastMessageId(viewerId: number) {
  return sql<number | null>`(select max(${cfopMessages.id}) from ${cfopMessages} where ${cfopMessages.conversationId} = ${cfopConversations.id}
    and not ${blockedEitherWay(viewerId, cfopMessages.accountId)})`;
}

export async function listConversations(viewerId: number): Promise<ConversationListRow[]> {
  const db = await requireDb();
  const rows = await db
    .select({
      ...conversationSelect,
      unread: unreadCount(viewerId),
      lastId: lastMessageId(viewerId),
      muted: mutedNow(viewerId),
      mutedUntil: mutedUntilOf(viewerId),
      groupName: cfopGroups.name,
    })
    .from(cfopConversations)
    .leftJoin(cfopGroups, eq(cfopGroups.id, cfopConversations.groupId))
    .where(visibleTo(viewerId))
    .orderBy(desc(cfopConversations.lastMessageAt))
    .limit(CHAT_LIST_LIMIT);
  if (!rows.length) return [];

  const otherIds = rows
    .filter(row => row.kind === "direct")
    .map(row => (row.accountA === viewerId ? row.accountB : row.accountA))
    .filter((id): id is number => typeof id === "number");
  const lastIds = rows.map(row => row.lastId).filter((id): id is number => id != null).map(Number);
  const [people, messages] = await Promise.all([
    otherIds.length
      ? db.select(socialPersonSelect).from(cfopAccounts).where(inArray(cfopAccounts.id, otherIds))
      : Promise.resolve([]),
    lastIds.length
      ? db.select({
        id: cfopMessages.id,
        authorId: cfopMessages.accountId,
        content: cfopMessages.content,
        hiddenAt: cfopMessages.hiddenAt,
        recalledAt: cfopMessages.recalledAt,
        imageId: cfopMessageImages.id,
        createdAt: cfopMessages.createdAt,
      })
        .from(cfopMessages)
        .leftJoin(cfopMessageImages, eq(cfopMessageImages.messageId, cfopMessages.id))
        .where(inArray(cfopMessages.id, lastIds))
      : Promise.resolve([]),
  ]);
  const personById = new Map(people.map(person => [person.id, { ...person, isPrivate: Boolean(person.isPrivate) }]));
  const messageById = new Map(messages.map(({ hiddenAt, recalledAt, imageId, ...message }) => {
    const gone = hiddenAt != null || recalledAt != null;
    return [message.id, {
      ...message,
      content: gone ? "" : message.content,
      hidden: hiddenAt != null,
      recalled: hiddenAt == null && recalledAt != null,
      hasImage: !gone && imageId != null,
    }];
  }));

  return rows.flatMap(row => {
    const kind = asChatKind(row.kind);
    const otherId = kind === "direct" ? (row.accountA === viewerId ? row.accountB : row.accountA) : null;
    const other = otherId != null ? personById.get(otherId) ?? null : null;
    if (kind === "direct" && !other) return [];
    return [{
      id: row.id,
      kind,
      groupId: row.groupId,
      groupName: row.groupName ?? null,
      other,
      lastMessage: row.lastId != null ? messageById.get(Number(row.lastId)) ?? null : null,
      unread: Number(row.unread),
      muted: Boolean(Number(row.muted)),
      mutedUntil: Number(row.muted) && row.mutedUntil != null ? new Date(row.mutedUntil) : null,
    }];
  });
}

/** Số cuộc trò chuyện còn tin chưa xem, để hiện trên tab Tin nhắn. */
export async function countUnreadConversations(viewerId: number) {
  const db = await requireDb();
  const rows = await db
    .select({ n: sql<number>`count(*)` })
    .from(cfopConversations)
    .where(and(visibleTo(viewerId), sql`not ${mutedNow(viewerId)}`, sql`${unreadCount(viewerId)} > 0`));
  return Number(rows[0]?.n ?? 0);
}

/** Tắt thông báo một cuộc trò chuyện tới until (null là tới khi tự bật lại). */
export async function muteConversation(conversationId: number, accountId: number, until: Date | null) {
  const db = await requireDb();
  await db.insert(cfopConversationMutes).values({ conversationId, accountId, mutedUntil: until })
    .onDuplicateKeyUpdate({ set: { mutedUntil: until } });
}

export async function unmuteConversation(conversationId: number, accountId: number) {
  const db = await requireDb();
  await db.delete(cfopConversationMutes)
    .where(and(eq(cfopConversationMutes.conversationId, conversationId), eq(cfopConversationMutes.accountId, accountId)));
}

/** Mình tắt thông báo cuộc trò chuyện này tới bao giờ: null là đang bật, until null là tắt tới khi tự bật lại. */
export async function conversationMute(conversationId: number, accountId: number, now = new Date()) {
  const db = await requireDb();
  const rows = await db.select({ mutedUntil: cfopConversationMutes.mutedUntil }).from(cfopConversationMutes)
    .where(and(eq(cfopConversationMutes.conversationId, conversationId), eq(cfopConversationMutes.accountId, accountId)))
    .limit(1);
  const row = rows[0];
  if (!row || (row.mutedUntil && row.mutedUntil <= now)) return null;
  return { until: row.mutedUntil };
}

/** Những người trong danh sách đang tắt thông báo cuộc trò chuyện này. */
export async function mutedAmong(conversationId: number, accountIds: readonly number[], now = new Date()) {
  if (!accountIds.length) return new Set<number>();
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopConversationMutes.accountId }).from(cfopConversationMutes)
    .where(and(
      eq(cfopConversationMutes.conversationId, conversationId),
      inArray(cfopConversationMutes.accountId, [...accountIds]),
      or(isNull(cfopConversationMutes.mutedUntil), gt(cfopConversationMutes.mutedUntil, now)),
    ));
  return new Set(rows.map(row => row.accountId));
}

/** Những người cần nhận tin báo khi có tin mới trong cuộc trò chuyện này. */
export async function conversationAudience(conversation: ConversationRow): Promise<number[]> {
  if (conversation.kind === "direct") {
    return [conversation.accountA, conversation.accountB].filter((id): id is number => id != null);
  }
  if (conversation.groupId == null) return [];
  const db = await requireDb();
  const rows = await db.select({ accountId: cfopGroupMembers.accountId }).from(cfopGroupMembers)
    .where(eq(cfopGroupMembers.groupId, conversation.groupId));
  return rows.map(row => row.accountId);
}

/** Những người trong danh sách còn là thành viên nhóm và chưa bị khoá, kèm tên hiện tại để ghi vào tin. */
export async function findGroupMentionTargets(groupId: number, ids: readonly number[]): Promise<FeedMention[]> {
  if (!ids.length) return [];
  const db = await requireDb();
  return db.select({ id: cfopAccounts.id, name: cfopAccounts.displayName }).from(cfopGroupMembers)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopGroupMembers.accountId))
    .where(and(eq(cfopGroupMembers.groupId, groupId), inArray(cfopGroupMembers.accountId, [...ids]), isNull(cfopAccounts.lockedAt)));
}

/**
 * Gợi ý khi gõ "@" trong chat nhóm: thành viên nhóm trừ mình và người chặn nhau. Đi theo khoá chính
 * (groupId, accountId) và dừng ở người thứ limit, không sắp xếp cả nhóm, nên nhóm đông vẫn nhẹ.
 */
export async function listGroupMentionCandidates(groupId: number, viewerId: number, query: string, limit = 8) {
  const db = await requireDb();
  const name = query.trim() ? like(cfopAccounts.displayName, likePattern(query.trim())) : undefined;
  return db.select({ id: cfopAccounts.id, displayName: cfopAccounts.displayName, avatarUrl: effectiveAvatarUrl }).from(cfopGroupMembers)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopGroupMembers.accountId))
    .where(and(
      eq(cfopGroupMembers.groupId, groupId),
      sql`${cfopGroupMembers.accountId} <> ${viewerId}`,
      isNull(cfopAccounts.lockedAt),
      name,
      sql`not ${blockedEitherWay(viewerId, cfopGroupMembers.accountId)}`,
    ))
    .limit(limit);
}

/** Người này đã từng nhắn trong cuộc trò chuyện chưa (để người kia trả lời được). */
export async function hasMessageFrom(conversationId: number, accountId: number) {
  const db = await requireDb();
  const rows = await db.select({ id: cfopMessages.id }).from(cfopMessages)
    .where(and(eq(cfopMessages.conversationId, conversationId), eq(cfopMessages.accountId, accountId))).limit(1);
  return rows.length > 0;
}
