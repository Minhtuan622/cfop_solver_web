import { onlineAccountIds } from "../services/presence";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { CHAT_MESSAGE_MAX, CHAT_MUTE_OPTIONS, canEditChatMessage, CHAT_PAGE_SIZE, CHAT_REPLY_PREVIEW_MAX, CHAT_SEARCH_MAX, CHAT_SEARCH_MIN, chatImageUrl, chatMuteUntil, normalizeChatText, type ChatKind } from "../../shared/chat";
import {
  markNotificationsRead,
  areFriends,
  blockedAmong,
  conversationAudience,
  conversationMute,
  countUnreadConversations,
  ensureDirectConversation,
  ensureGroupConversation,
  findChatMessage,
  findMessageImage,
  editChatMessage,
  hasOpenMessageReport,
  findConversation,
  findGroup,
  findGroupMentionTargets,
  findSocialAccount,
  groupRole,
  hasMessageFrom,
  insertChatMessage,
  isBlockedEitherWay,
  listChatMessages,
  listConversationPins,
  searchConversation,
  pinChatMessage,
  unpinChatMessage,
  listMessageReactions,
  listReplyPreviews,
  setMessageReaction,
  listConversations,
  listGroupMentionCandidates,
  markConversationRead,
  myLastRead,
  listMessageSeenBy,
  muteConversation,
  mutedAmong,
  unmuteConversation,
  otherReads,
  recallChatMessage,
  type ConversationRow,
  type SocialPerson,
} from "../db";
import type { ChatReplyPreview } from "../db/chat";
import { cfopAccountProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { publishChatEvent } from "../services/chatEventBus";
import { queueNotification } from "../services/notifications";
import { notificationGroupKey } from "../../shared/notifications";
import { canManageGroup, type GroupRole } from "../../shared/groups";
import { FEED_IMAGE_MAX_DATA_URL_LENGTH, FEED_MENTIONS_MAX, FEED_REACTIONS, emptyReactionCounts, mentionsInText, type FeedMention } from "../../shared/feed";
import { FEED_IMAGE_INVALID_MESSAGE, FEED_IMAGE_TOO_LARGE_MESSAGE, checkFeedImage, newFeedImageToken } from "../services/feedImage";
import { loadImage, storeImage } from "../services/imageStore";

const CONVERSATION_NOT_FOUND = "Không tìm thấy cuộc trò chuyện này.";
const PERSON_NOT_FOUND = "Không tìm thấy người này.";
const CANNOT_MESSAGE_SELF = "Bạn không tự nhắn cho mình được.";
const GROUP_MEMBERS_ONLY = "Chỉ thành viên nhóm mới vào được phòng chat của nhóm.";
const CANNOT_SEND = "Người này chỉ nhận tin nhắn từ những người họ cho phép.";
const EMPTY_MESSAGE = "Tin nhắn chưa có nội dung.";
const MESSAGE_TOO_LONG = "Tin nhắn tối đa 1000 ký tự.";
const RECALL_NOT_FOUND = "Không tìm thấy tin nhắn này.";
const RECALL_NOT_YOURS = "Bạn chỉ thu hồi được tin nhắn của mình.";
const RECALL_ALREADY = "Tin nhắn này đã được thu hồi.";
const REACT_GONE = "Tin nhắn này không còn để thả cảm xúc.";
const REPLY_GONE = "Tin nhắn bạn trả lời không còn nữa.";
const PIN_NOT_ALLOWED = "Chỉ chủ nhóm và quản trị viên mới ghim được tin trong nhóm.";
const PIN_GONE = "Tin nhắn này không còn để ghim.";
const FORWARD_GONE = "Tin nhắn này không còn để chuyển tiếp.";
const EDIT_NOT_YOURS = "Bạn chỉ sửa được tin nhắn của mình.";
const EDIT_TOO_LATE = "Tin nhắn chỉ sửa được trong 15 phút sau khi gửi.";
const EDIT_GONE = "Tin nhắn này không còn để sửa.";
const EDIT_REPORTED = "Tin nhắn đang bị báo cáo nên chưa sửa được.";

const chatWrite = rateLimitMiddleware("chatWrite", () => "");
const chatTyping = rateLimitMiddleware("chatTyping", () => "");
const chatSearch = rateLimitMiddleware("chatSearch", () => "");

/**
 * Lần cuối mỗi người báo đang nhập trong từng cuộc trò chuyện. Trang đã tự giãn ra mỗi 3 giây một lần,
 * máy chủ giãn thêm để nhiều tab cùng gõ cũng không dội sự kiện và không hỏi cơ sở dữ liệu liên tục.
 */
export const CHAT_TYPING_THROTTLE_MS = 2_000;
const TYPING_TRACK_LIMIT = 50_000;
const lastTyping = new Map<string, number>();

export function resetChatTyping() {
  lastTyping.clear();
}
const conversationInput = z.object({ conversationId: z.number().int().positive() });
const imageInput = z.object({
  dataUrl: z.string().max(FEED_IMAGE_MAX_DATA_URL_LENGTH, FEED_IMAGE_TOO_LARGE_MESSAGE),
  width: z.number().int().min(1).max(8192),
  height: z.number().int().min(1).max(8192),
});

/**
 * Người được nhắc tên trong tin nhắn nhóm: phải còn trong nhóm, chưa bị khoá, không chặn nhau với người gửi
 * và tên của họ (sau dấu @) còn nằm trong nội dung. Không nhắc được chính mình.
 */
async function resolveChatMentions(groupId: number, content: string, ids: readonly number[], me: number): Promise<FeedMention[]> {
  const wanted = [...new Set(ids)].filter(id => id !== me);
  if (!wanted.length || !content) return [];
  const named = mentionsInText(content, await findGroupMentionTargets(groupId, wanted));
  if (!named.length) return [];
  const blocked = await blockedAmong(me, named.map(mention => mention.id));
  return named.filter(mention => !blocked.has(mention.id));
}

/**
 * Báo cho mọi người trong cuộc trò chuyện là có tin mới: luồng sự kiện cho trang đang mở,
 * chuông và đẩy lên máy cho người không tắt thông báo, tin nhắc tên cho người được nhắc.
 */
async function announceMessage(
  access: ChatAccess,
  actor: { id: number; name: string },
  content: string,
  mentions: readonly FeedMention[],
) {
  const conversationId = access.conversation.id;
  const audience = await conversationAudience(access.conversation);
  publishChatEvent(audience, "message", conversationId, actor);
  lastTyping.delete(`${actor.id}:${conversationId}`);
  const muted = await mutedAmong(conversationId, audience);
  const mentioned = new Set(mentions.map(mention => mention.id));
  const ref = { conversationId, groupName: access.group?.name ?? null };
  queueNotification({
    kind: "message",
    actorId: actor.id,
    recipients: audience.filter(id => !muted.has(id) && !mentioned.has(id)),
    refId: conversationId,
    snippet: content,
    ref,
  });
  // Người được nhắc tên vẫn nhận tin báo dù đã tắt thông báo cuộc trò chuyện này.
  if (mentioned.size) queueNotification({ kind: "chat_mention", actorId: actor.id, recipients: [...mentioned], refId: conversationId, snippet: content, ref });
}

function presentReply(preview: ChatReplyPreview | null) {
  if (!preview) return null;
  if (preview.unavailable) return { id: preview.id, unavailable: true as const, author: null, content: "", hasImage: false };
  const content = preview.content.length > CHAT_REPLY_PREVIEW_MAX ? `${preview.content.slice(0, CHAT_REPLY_PREVIEW_MAX - 1)}…` : preview.content;
  return { id: preview.id, unavailable: false as const, author: preview.author, content, hasImage: preview.hasImage };
}

function presentImage(image: { token: string; width: number; height: number } | null) {
  return image ? { url: chatImageUrl(image.token), width: image.width, height: image.height } : null;
}

type ChatAccess = {
  conversation: ConversationRow;
  kind: ChatKind;
  other: (SocialPerson & { canSend: boolean }) | null;
  group: { id: number; name: string; memberCount: number } | null;
  /** Vai trò của mình trong nhóm; chat hai người thì rỗng. */
  role: GroupRole | null;
};

/** Chat hai người thì cả hai ghim được; chat nhóm chỉ chủ nhóm và quản trị viên. */
function canPin(access: ChatAccess) {
  return access.kind === "direct" || canManageGroup(access.role);
}

function presentPin(pin: { id: number; author: { id: number; displayName: string }; content: string; hasImage: boolean; pinnedAt: Date }) {
  const content = pin.content.length > CHAT_REPLY_PREVIEW_MAX ? `${pin.content.slice(0, CHAT_REPLY_PREVIEW_MAX - 1)}…` : pin.content;
  return { id: pin.id, author: pin.author, content, hasImage: pin.hasImage, pinnedAt: pin.pinnedAt };
}

/**
 * Mở một cuộc trò chuyện như người xem thấy: chat hai người mà chặn nhau thì coi như không có,
 * chat nhóm chỉ thành viên mới vào được.
 */
async function accessConversation(conversationId: number, me: number): Promise<ChatAccess> {
  const conversation = await findConversation(conversationId);
  if (!conversation) throw new TRPCError({ code: "NOT_FOUND", message: CONVERSATION_NOT_FOUND });
  if (conversation.kind === "group") {
    const group = conversation.groupId != null ? await findGroup(conversation.groupId) : null;
    if (!group) throw new TRPCError({ code: "NOT_FOUND", message: CONVERSATION_NOT_FOUND });
    const role = await groupRole(group.id, me);
    if (!role) throw new TRPCError({ code: "FORBIDDEN", message: GROUP_MEMBERS_ONLY });
    return { conversation, kind: "group", other: null, group: { id: group.id, name: group.name, memberCount: group.memberCount }, role };
  }
  if (conversation.accountA !== me && conversation.accountB !== me)
    throw new TRPCError({ code: "NOT_FOUND", message: CONVERSATION_NOT_FOUND });
  const otherId = conversation.accountA === me ? conversation.accountB! : conversation.accountA!;
  const [account, blocked] = await Promise.all([findSocialAccount(otherId), isBlockedEitherWay(me, otherId)]);
  if (!account || blocked) throw new TRPCError({ code: "NOT_FOUND", message: CONVERSATION_NOT_FOUND });
  const canSend = account.messagePolicy === "everyone"
    || (account.messagePolicy === "friends" && (await areFriends(me, otherId)))
    || (await hasMessageFrom(conversation.id, otherId));
  const other = {
    id: account.id,
    displayName: account.displayName,
    avatarUrl: account.avatarUrl,
    wcaId: account.wcaId,
    isPrivate: Boolean(account.isPrivate),
    canSend,
  };
  return { conversation, kind: "direct", other, group: null, role: null };
}

export const chatRouter = router({
  /** Các cuộc trò chuyện đã có tin, mới nhất trước. */
  conversations: cfopAccountProcedure.query(async ({ ctx }) => {
    const me = ctx.cfopAccount.id;
    const rows = await listConversations(me);
    const online = await onlineAccountIds(rows.flatMap(row => (row.kind === "direct" && row.other ? [row.other.id] : [])));
    return rows.map(row => ({
      id: row.id,
      kind: row.kind,
      groupId: row.groupId,
      groupName: row.groupName,
      person: row.other,
      online: row.kind === "direct" && row.other !== null && online.has(row.other.id),
      lastMessage: row.lastMessage
        ? {
          content: row.lastMessage.content,
          hidden: row.lastMessage.hidden,
          recalled: row.lastMessage.recalled,
          hasImage: row.lastMessage.hasImage,
          createdAt: row.lastMessage.createdAt,
          mine: row.lastMessage.authorId === me,
        }
        : null,
      unread: row.unread,
      muted: row.muted,
      mutedUntil: row.mutedUntil,
    }));
  }),

  /** Số cuộc trò chuyện còn tin chưa xem. */
  unreadCount: cfopAccountProcedure.query(async ({ ctx }) => countUnreadConversations(ctx.cfopAccount.id)),

  /** Mở (hoặc tạo) cuộc trò chuyện với một người. */
  direct: cfopAccountProcedure
    .input(z.object({ accountId: z.number().int().positive() }))
    .use(chatWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      if (input.accountId === me) throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_MESSAGE_SELF });
      const [account, blocked] = await Promise.all([findSocialAccount(input.accountId), isBlockedEitherWay(me, input.accountId)]);
      if (!account || blocked) throw new TRPCError({ code: "NOT_FOUND", message: PERSON_NOT_FOUND });
      return { conversationId: await ensureDirectConversation(me, input.accountId) };
    }),

  /** Phòng chat của một nhóm mình đang ở. */
  group: cfopAccountProcedure
    .input(z.object({ groupId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      if (!(await groupRole(input.groupId, ctx.cfopAccount.id)))
        throw new TRPCError({ code: "FORBIDDEN", message: GROUP_MEMBERS_ONLY });
      return { conversationId: await ensureGroupConversation(input.groupId) };
    }),

  /** Đầu trang cuộc trò chuyện: là ai hay nhóm nào, có gửi được không, và mọi người đã xem tới đâu. */
  thread: cfopAccountProcedure.input(conversationInput).query(async ({ ctx, input }) => {
    const me = ctx.cfopAccount.id;
    const access = await accessConversation(input.conversationId, me);
    const [reads, mute, pins, lastRead] = await Promise.all([
      otherReads(input.conversationId, me),
      conversationMute(input.conversationId, me),
      listConversationPins(input.conversationId, me),
      myLastRead(input.conversationId, me),
    ]);
    return {
      id: access.conversation.id,
      kind: access.kind,
      person: access.other,
      online: access.other ? (await onlineAccountIds([access.other.id])).has(access.other.id) : false,
      group: access.group,
      canSend: access.kind === "group" || Boolean(access.other?.canSend),
      reads: reads.map(read => read.lastReadMessageId),
      muted: mute != null,
      mutedUntil: mute?.until ?? null,
      /** Tin cuối mình đã xem, để trang đặt vạch tin mới. */
      lastRead,
      pins: pins.map(presentPin),
      canPin: canPin(access),
    };
  }),

  /** Tắt thông báo cuộc trò chuyện một lúc hay tới khi tự bật lại; option rỗng là bật lại. Tin vẫn tới, chỉ không báo. */
  mute: cfopAccountProcedure
    .input(conversationInput.extend({ option: z.enum(CHAT_MUTE_OPTIONS).nullable() }))
    .use(chatWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      await accessConversation(input.conversationId, me);
      if (!input.option) {
        await unmuteConversation(input.conversationId, me);
        return { muted: false, mutedUntil: null };
      }
      const until = chatMuteUntil(input.option);
      await muteConversation(input.conversationId, me, until);
      return { muted: true, mutedUntil: until };
    }),

  /** Một trang tin, mới nhất trước; cursor là id tin cũ nhất đã có. */
  messages: cfopAccountProcedure
    .input(conversationInput.extend({ cursor: z.number().int().positive().nullish() }))
    .query(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      await accessConversation(input.conversationId, me);
      const rows = await listChatMessages(input.conversationId, me, input.cursor ?? null, CHAT_PAGE_SIZE);
      const visible = rows.filter(row => !row.hidden && !row.recalled);
      const [reactions, replies, pins] = await Promise.all([
        listMessageReactions(visible.map(row => row.id), me),
        listReplyPreviews(input.conversationId, visible.flatMap(row => (row.replyToId ? [row.replyToId] : [])), me),
        listConversationPins(input.conversationId, me),
      ]);
      const pinned = new Set(pins.map(pin => pin.id));
      return {
        messages: rows.map(row => ({
          id: row.id,
          author: row.author,
          content: row.content,
          hidden: row.hidden,
          recalled: row.recalled,
          image: presentImage(row.image),
          createdAt: row.createdAt,
          mine: row.author.id === me,
          reactions: reactions.get(row.id)?.reactions ?? emptyReactionCounts(),
          myReaction: reactions.get(row.id)?.myReaction ?? null,
          replyTo: presentReply(row.hidden || row.recalled || !row.replyToId ? null : replies.get(row.replyToId) ?? null),
          mentions: row.mentions,
          mentionsMe: row.mentions.some(mention => mention.id === me),
          pinned: pinned.has(row.id),
          forwarded: row.forwarded,
          edited: row.edited,
          canEdit: row.author.id === me && !row.hidden && !row.recalled && canEditChatMessage(row.createdAt),
        })),
        nextCursor: rows.length === CHAT_PAGE_SIZE ? rows[rows.length - 1]!.id : null,
      };
    }),

  /** Ai đã xem tới một tin của mình trong chat nhóm. Chat hai người đã có chữ Đã xem nên không cần. */
  seenBy: cfopAccountProcedure
    .input(z.object({ messageId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const message = await findChatMessage(input.messageId);
      if (!message) throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      const access = await accessConversation(message.conversationId, me);
      if (access.kind !== "group") return { people: [] };
      return { people: await listMessageSeenBy(message.conversationId, message.id, me) };
    }),

  /** Tìm chữ trong một cuộc trò chuyện mình đọc được; từ khoá quá ngắn thì không tìm. */
  search: cfopAccountProcedure
    .input(conversationInput.extend({ query: z.string().max(CHAT_SEARCH_MAX * 2) }))
    .use(chatSearch)
    .query(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const query = input.query.trim().slice(0, CHAT_SEARCH_MAX);
      await accessConversation(input.conversationId, me);
      if (query.length < CHAT_SEARCH_MIN) return { results: [] };
      const rows = await searchConversation(input.conversationId, me, query);
      return { results: rows.map(row => ({ ...row, mine: row.author.id === me })) };
    }),

  /** Gợi ý thành viên nhóm khi gõ "@" trong chat nhóm. Chat hai người không cần nhắc tên. */
  mentionCandidates: cfopAccountProcedure
    .input(conversationInput.extend({ query: z.string().max(40).default("") }))
    .query(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const access = await accessConversation(input.conversationId, me);
      if (!access.group) return { people: [] };
      return { people: await listGroupMentionCandidates(access.group.id, me, input.query) };
    }),

  send: cfopAccountProcedure
    .input(conversationInput.extend({
      content: z.string().max(CHAT_MESSAGE_MAX * 2),
      image: imageInput.nullish(),
      replyToId: z.number().int().positive().nullish(),
      mentions: z.array(z.number().int().positive()).max(FEED_MENTIONS_MAX).default([]),
    }))
    .use(chatWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const content = normalizeChatText(input.content);
      if (!content && !input.image) throw new TRPCError({ code: "BAD_REQUEST", message: EMPTY_MESSAGE });
      if (content.length > CHAT_MESSAGE_MAX) throw new TRPCError({ code: "BAD_REQUEST", message: MESSAGE_TOO_LONG });
      let image: { token: string; image: string; width: number; height: number } | null = null;
      if (input.image) {
        const check = checkFeedImage(input.image.dataUrl);
        if (!check.ok)
          throw new TRPCError({ code: "BAD_REQUEST", message: check.reason === "tooLarge" ? FEED_IMAGE_TOO_LARGE_MESSAGE : FEED_IMAGE_INVALID_MESSAGE });
        image = { token: newFeedImageToken(), image: input.image.dataUrl, width: input.image.width, height: input.image.height };
      }
      const access = await accessConversation(input.conversationId, me);
      if (access.other && !access.other.canSend) throw new TRPCError({ code: "FORBIDDEN", message: CANNOT_SEND });
      if (input.replyToId) {
        const original = await findChatMessage(input.replyToId);
        if (!original || original.conversationId !== input.conversationId || original.hiddenAt || original.recalledAt)
          throw new TRPCError({ code: "BAD_REQUEST", message: REPLY_GONE });
      }
      if (image) image = { ...image, image: await storeImage("chat", image.token, image.image) };
      const mentions = access.group ? await resolveChatMentions(access.group.id, content, input.mentions, me) : [];
      const message = await insertChatMessage(input.conversationId, me, content, image, input.replyToId ?? null, mentions);
      await announceMessage(access, { id: me, name: ctx.cfopAccount.displayName }, content, mentions);
      return message;
    }),

  /**
   * Sửa chữ trong tin của mình trong 15 phút đầu. Tin đang bị báo cáo thì không sửa được, để quản trị viên
   * còn xem đúng nội dung bị báo. Sửa không báo chuông lại cho ai, chỉ làm trang đang mở tải lại.
   */
  edit: cfopAccountProcedure
    .input(z.object({
      messageId: z.number().int().positive(),
      content: z.string().max(CHAT_MESSAGE_MAX * 2),
      mentions: z.array(z.number().int().positive()).max(FEED_MENTIONS_MAX).default([]),
    }))
    .use(chatWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const message = await findChatMessage(input.messageId);
      if (!message) throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      const access = await accessConversation(message.conversationId, me);
      if (message.accountId !== me) throw new TRPCError({ code: "FORBIDDEN", message: EDIT_NOT_YOURS });
      if (message.hiddenAt || message.recalledAt) throw new TRPCError({ code: "BAD_REQUEST", message: EDIT_GONE });
      if (!canEditChatMessage(message.createdAt)) throw new TRPCError({ code: "BAD_REQUEST", message: EDIT_TOO_LATE });
      const content = normalizeChatText(input.content);
      if (content.length > CHAT_MESSAGE_MAX) throw new TRPCError({ code: "BAD_REQUEST", message: MESSAGE_TOO_LONG });
      if (!content && !(await findMessageImage(message.id))) throw new TRPCError({ code: "BAD_REQUEST", message: EMPTY_MESSAGE });
      if (await hasOpenMessageReport(message.id)) throw new TRPCError({ code: "BAD_REQUEST", message: EDIT_REPORTED });
      const mentions = access.group ? await resolveChatMentions(access.group.id, content, input.mentions, me) : [];
      await editChatMessage(message.id, content, mentions);
      publishChatEvent(await conversationAudience(access.conversation), "message", message.conversationId);
      return { success: true } as const;
    }),

  /**
   * Chuyển tiếp một tin mình đọc được sang một cuộc trò chuyện khác của mình, kèm ảnh nếu có.
   * Tin mới mang dấu đã chuyển tiếp nhưng không trỏ về tin gốc, nên người bên kia không thấy cuộc trò chuyện cũ.
   * Tên được nhắc trong tin gốc chỉ còn là chữ.
   */
  forward: cfopAccountProcedure
    .input(z.object({
      messageId: z.number().int().positive(),
      /** Gửi vào cuộc trò chuyện đã có, hoặc cho một người (mở cuộc trò chuyện với họ nếu chưa có). */
      conversationId: z.number().int().positive().optional(),
      accountId: z.number().int().positive().optional(),
    }).refine(value => (value.conversationId == null) !== (value.accountId == null)))
    .use(chatWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const source = await findChatMessage(input.messageId);
      if (!source) throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      await accessConversation(source.conversationId, me);
      if (source.accountId !== me && (await isBlockedEitherWay(me, source.accountId)))
        throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      if (source.hiddenAt || source.recalledAt) throw new TRPCError({ code: "BAD_REQUEST", message: FORWARD_GONE });
      let targetId = input.conversationId ?? 0;
      if (input.accountId != null) {
        if (input.accountId === me) throw new TRPCError({ code: "BAD_REQUEST", message: CANNOT_MESSAGE_SELF });
        const [person, blocked] = await Promise.all([findSocialAccount(input.accountId), isBlockedEitherWay(me, input.accountId)]);
        if (!person || blocked) throw new TRPCError({ code: "NOT_FOUND", message: PERSON_NOT_FOUND });
        targetId = await ensureDirectConversation(me, input.accountId);
      }
      const target = await accessConversation(targetId, me);
      if (target.other && !target.other.canSend) throw new TRPCError({ code: "FORBIDDEN", message: CANNOT_SEND });
      let image: { token: string; image: string; width: number; height: number } | null = null;
      const original = await findMessageImage(source.id);
      if (original) {
        const loaded = await loadImage("chat", original.token, original.image);
        if (loaded) {
          const token = newFeedImageToken();
          const dataUrl = `data:${loaded.mime};base64,${loaded.bytes.toString("base64")}`;
          image = { token, image: await storeImage("chat", token, dataUrl), width: original.width, height: original.height };
        }
      }
      if (!source.content && !image) throw new TRPCError({ code: "BAD_REQUEST", message: FORWARD_GONE });
      const message = await insertChatMessage(targetId, me, source.content, image, null, [], true);
      await announceMessage(target, { id: me, name: ctx.cfopAccount.displayName }, source.content, []);
      return { ...message, conversationId: targetId };
    }),

  /**
   * Thu hồi tin của mình. Người trong cuộc trò chuyện chỉ còn thấy dòng tin nhắn đã thu hồi;
   * tin đang bị báo cáo thì máy chủ giữ nội dung lại cho quản trị viên xem.
   */
  recall: cfopAccountProcedure
    .input(z.object({ messageId: z.number().int().positive() }))
    .use(chatWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const message = await findChatMessage(input.messageId);
      if (!message) throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      const access = await accessConversation(message.conversationId, me);
      if (message.accountId !== me) throw new TRPCError({ code: "FORBIDDEN", message: RECALL_NOT_YOURS });
      if (message.recalledAt) throw new TRPCError({ code: "BAD_REQUEST", message: RECALL_ALREADY });
      await recallChatMessage({ id: message.id, conversationId: message.conversationId, accountId: me });
      publishChatEvent(await conversationAudience(access.conversation), "message", message.conversationId);
      return { success: true } as const;
    }),

  /** Thả, đổi hoặc bỏ (reaction null) cảm xúc vào một tin nhắn mình đọc được. */
  react: cfopAccountProcedure
    .input(z.object({ messageId: z.number().int().positive(), reaction: z.enum(FEED_REACTIONS).nullable() }))
    .use(chatWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const message = await findChatMessage(input.messageId);
      if (!message) throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      const access = await accessConversation(message.conversationId, me);
      if (message.accountId !== me && (await isBlockedEitherWay(me, message.accountId)))
        throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      if (message.hiddenAt || message.recalledAt) throw new TRPCError({ code: "BAD_REQUEST", message: REACT_GONE });
      await setMessageReaction(message.id, me, input.reaction);
      publishChatEvent(await conversationAudience(access.conversation), "message", message.conversationId);
      return { success: true } as const;
    }),

  /**
   * Ghim một tin lên đầu cuộc trò chuyện hoặc bỏ ghim. Chat hai người thì ai cũng ghim được,
   * chat nhóm chỉ chủ nhóm và quản trị viên. Ghim quá CHAT_PINS_MAX tin thì tin ghim cũ nhất tự bỏ.
   */
  pin: cfopAccountProcedure
    .input(z.object({ messageId: z.number().int().positive(), pinned: z.boolean() }))
    .use(chatWrite)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const message = await findChatMessage(input.messageId);
      if (!message) throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      const access = await accessConversation(message.conversationId, me);
      if (message.accountId !== me && (await isBlockedEitherWay(me, message.accountId)))
        throw new TRPCError({ code: "NOT_FOUND", message: RECALL_NOT_FOUND });
      if (!canPin(access)) throw new TRPCError({ code: "FORBIDDEN", message: PIN_NOT_ALLOWED });
      if (input.pinned) {
        if (message.hiddenAt || message.recalledAt) throw new TRPCError({ code: "BAD_REQUEST", message: PIN_GONE });
        await pinChatMessage({ id: message.id, conversationId: message.conversationId }, me);
      } else {
        await unpinChatMessage(message.id);
      }
      publishChatEvent(await conversationAudience(access.conversation), "message", message.conversationId);
      return { pinned: input.pinned };
    }),

  /** Báo cho những người khác trong cuộc trò chuyện là mình đang nhập. Không ghi gì vào cơ sở dữ liệu. */
  typing: cfopAccountProcedure
    .input(conversationInput)
    .use(chatTyping)
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const key = `${me}:${input.conversationId}`;
      const now = Date.now();
      if ((lastTyping.get(key) ?? 0) > now - CHAT_TYPING_THROTTLE_MS) return { success: true } as const;
      if (lastTyping.size >= TYPING_TRACK_LIMIT) lastTyping.clear();
      lastTyping.set(key, now);
      const access = await accessConversation(input.conversationId, me);
      if (access.other && !access.other.canSend) return { success: true } as const;
      const others = (await conversationAudience(access.conversation)).filter(id => id !== me);
      publishChatEvent(others, "typing", input.conversationId, { id: me, name: ctx.cfopAccount.displayName });
      return { success: true } as const;
    }),

  /** Ghi lại mình đã xem tới tin nào, để người kia thấy chữ đã xem. */
  markRead: cfopAccountProcedure
    .input(conversationInput.extend({ messageId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const me = ctx.cfopAccount.id;
      const access = await accessConversation(input.conversationId, me);
      const message = await findChatMessage(input.messageId);
      if (!message || message.conversationId !== input.conversationId)
        throw new TRPCError({ code: "NOT_FOUND", message: CONVERSATION_NOT_FOUND });
      await markConversationRead(input.conversationId, me, input.messageId);
      // Đã đọc tin trong trang thì thông báo tin nhắn của cuộc trò chuyện này trong chuông cũng coi như đã đọc.
      await markNotificationsRead(me, { groupKey: notificationGroupKey("message", 0, input.conversationId) });
      publishChatEvent(await conversationAudience(access.conversation), "read", input.conversationId);
      return { success: true } as const;
    }),
});
