import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { CHAT_MESSAGE_MAX, CHAT_MUTE_OPTIONS, CHAT_PINS_MAX, CHAT_SEARCH_MAX, CHAT_SEARCH_MIN, seenByCount, type ChatMuteOption } from "@shared/chat";
import { FEED_REACTION_EMOJI, FEED_REACTIONS, splitMentions, type FeedMention, type FeedReaction, type FeedReactionCounts } from "@shared/feed";
import { buttonClass } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS, MENU_LABEL_CLASS } from "@/components/ui/Dropdown";
import { Input, Textarea } from "@/components/ui/FormControls";
import { ArrowDown, Bell, BellOff, Copy, Flag, Forward, Pencil, ImagePlus, Lock, MessageCircle, MoreHorizontal, Pin, PinOff, Reply, Search, Send, Undo2, X } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/StudioButtons";
import { EmptyState, LoadingState, PendingButton, StatusFeedback } from "@/components/ui/StudioUI";
import { StaleNote } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage, isStale, mustHide } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { useSendOnce } from "@/lib/useSendOnce";
import { FilePicker } from "@/components/common/FilePicker";
import { isImeKey } from "@/lib/imeKey";
import { cn } from "@/lib/utils";
import { feedRelativeTime } from "../lib/feedFormat";
import { FeedImagePrepareError, prepareFeedImage, type PreparedFeedImage } from "../lib/feedImages";
import { FeedImageGallery } from "./FeedImages";
import { MentionSuggestions, useDebounced, useMentionDraft } from "./FeedMentions";
import { readChatDraft, writeChatDraft } from "../lib/chatDrafts";
import { openChat, useChatDock } from "../lib/chatDock";
import { chatPollInterval } from "../lib/useChatEvents";
import { createTypingNotifier, useChatTyping, type ChatTypist } from "../lib/chatTyping";
import { withMessageReaction } from "../lib/chatReactions";
import { reactionTotal } from "./FeedReactions";
import { communityGroupHref, GroupAvatar } from "./Groups";
import { PersonAvatar } from "./PersonAvatar";
import { communityProfileHref } from "./PersonRow";
import { ReportDialog } from "./ReportDialog";

export function communityChatHref(conversationId: number) {
  return `/community/chat/${conversationId}`;
}

/** Tin cũ hơn chừng này phút mới hiện giờ gửi, để luồng tin không bị chữ giờ chen kín. */
const TIME_GAP_MS = 10 * 60_000;

/** Số trang tin cũ tải thêm tối đa khi bấm tới một tin ghim hay tin gốc chưa có trên màn hình. */
const JUMP_PAGE_LIMIT = 5;

function UnreadDot({ count, muted = false }: { count: number; muted?: boolean }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-[11px] font-semibold leading-none",
        muted ? "bg-surface-3 text-muted" : "bg-danger text-on-danger",
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** Số cuộc trò chuyện chưa xem, hiện cạnh chữ Tin nhắn trên thanh tab. */
export function ChatUnreadBadge({ live }: { live: boolean }) {
  const trpc = useTRPC();
  const unread = useQuery(trpc.chat.unreadCount.queryOptions(undefined, { refetchInterval: chatPollInterval(live), staleTime: 5_000 }));
  return <UnreadDot count={unread.data ?? 0} />;
}

/** Giờ hết tắt thông báo: hôm nay thì chỉ giờ, ngày khác thì thêm ngày. */
function muteUntilLabel(until: Date | string, language: "vi" | "en") {
  const date = new Date(until);
  const locale = language === "vi" ? "vi-VN" : "en-US";
  const sameDay = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(locale, sameDay
    ? { hour: "2-digit", minute: "2-digit" }
    : { hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric" }).format(date);
}

/**
 * Nút chuông ở đầu cuộc trò chuyện: tắt thông báo 1, 8, 24 giờ hay tới khi tự bật lại.
 * Tin vẫn tới và vẫn hiện trong danh sách, chỉ không báo chuông, không đẩy lên máy và không tính vào số trên tab.
 */
export function ChatMuteMenu({
  conversationId,
  muted,
  mutedUntil,
  onPrimary = false,
}: {
  conversationId: number;
  muted: boolean;
  mutedUntil: Date | string | null;
  onPrimary?: boolean;
}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const mute = useMutation(trpc.chat.mute.mutationOptions({
    onSuccess: result => {
      toast.success(t(result.muted ? "chat.mute.done" : "chat.mute.undone"));
      void queryClient.invalidateQueries(trpc.chat.thread.queryFilter({ conversationId }));
      void queryClient.invalidateQueries(trpc.chat.conversations.queryFilter());
      void queryClient.invalidateQueries(trpc.chat.unreadCount.queryFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const set = (option: ChatMuteOption | null) => mute.mutate({ conversationId, option });
  const status = !muted ? t("chat.mute.on")
    : mutedUntil ? t("chat.mute.until", { time: muteUntilLabel(mutedUntil, language) })
      : t("chat.mute.forever");
  return (
    <Dropdown
      id={`chat-mute-${conversationId}`}
      label={t("chat.mute.menu")}
      title={status}
      variant="nav"
      showChevron={false}
      openOnHover={false}
      buttonClassName={cn(
        "size-9 shrink-0 px-0 py-0",
        onPrimary ? "text-on-primary opacity-85 hover:bg-on-primary/15 hover:text-on-primary hover:opacity-100 data-[state=open]:bg-on-primary/15 data-[state=open]:text-on-primary" : null,
        muted && !onPrimary ? "text-ink" : null,
      )}
      button={muted ? <BellOff aria-hidden="true" /> : <Bell aria-hidden="true" />}
    >
      <p className={MENU_LABEL_CLASS}>{status}</p>
      {muted ? (
        <DropdownItem className={MENU_ITEM_CLASS} disabled={mute.isPending} onSelect={() => set(null)}>
          <Bell aria-hidden="true" />
          {t("chat.mute.unmute")}
        </DropdownItem>
      ) : null}
      {CHAT_MUTE_OPTIONS.map(option => (
        <DropdownItem key={option} className={MENU_ITEM_CLASS} disabled={mute.isPending} onSelect={() => set(option)}>
          <BellOff aria-hidden="true" />
          {t(option === "forever" ? "chat.mute.foreverOption" : `chat.mute.${option}`)}
        </DropdownItem>
      ))}
    </Dropdown>
  );
}

/** Tab Tin nhắn: các cuộc trò chuyện đã có tin, mới nhất trước. */
export function ConversationList({ live }: { live: boolean }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const list = useQuery(trpc.chat.conversations.queryOptions(undefined, { refetchInterval: chatPollInterval(live), staleTime: 5_000 }));

  if (mustHide(list)) {
    return <StatusFeedback tone="danger" onRetry={() => void list.refetch()}>{errorMessage(list.error, t)}</StatusFeedback>;
  }
  if (!list.data) return <LoadingState title={t("community.loading")} />;
  if (!list.data.length) {
    return (
      <EmptyState
        icon={<MessageCircle />}
        title={t("chat.list.emptyTitle")}
        description={t("chat.list.emptyDetail")}
        // Câu trên bảo đi tìm bạn bè, nên đưa luôn lối đi.
        action={<Link href="/community/friends" className={buttonClass("soft")}>{t("chat.list.emptyAction")}</Link>}
      />
    );
  }

  return (
    <ul className="mx-auto flex max-w-2xl flex-col gap-0.5 rounded-card bg-surface p-2">
      {list.data.map(item => {
        const title = item.kind === "group" ? item.groupName ?? "" : item.person?.displayName ?? "";
        const last = item.lastMessage;
        const text = last ? last.content || (last.hasImage ? t("chat.list.photo") : "") : "";
        const preview = !last ? ""
          : last.hidden ? t("chat.message.hidden")
            : last.recalled ? t(last.mine ? "chat.message.recalledMine" : "chat.message.recalled")
              : last.mine ? t("chat.list.mine", { text }) : text;
        const unread = item.unread > 0 && !item.muted;
        return (
          <li key={item.id}>
            <Link href={communityChatHref(item.id)} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-surface-2">
              {item.kind === "group" ? <GroupAvatar name={title} /> : <PersonAvatar name={title} url={item.person?.avatarUrl} online={item.online} />}
              {item.online ? <span className="sr-only">{t("chat.online")}</span> : null}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className={cn("min-w-0 flex-1 basis-20 truncate text-sm text-ink", unread ? "font-bold" : "font-semibold")}>{title}</span>
                  {item.muted ? <BellOff className="shrink-0 text-xs text-muted" aria-label={t("chat.mute.badge")} /> : null}
                  {item.lastMessage ? (
                    <span className="ml-auto text-xs text-muted">{feedRelativeTime(item.lastMessage.createdAt, language)}</span>
                  ) : null}
                </span>
                <span className="mt-0.5 flex items-center gap-2">
                  <span className={cn("truncate text-sm", unread ? "font-semibold text-ink" : "text-muted")}>{preview}</span>
                  <span className="ml-auto"><UnreadDot count={item.unread} muted={item.muted} /></span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

type ChatMessage = {
  id: number;
  author: { id: number; displayName: string; avatarUrl: string };
  content: string;
  /** Quản trị viên đã ẩn tin này sau khi có người báo cáo. */
  hidden: boolean;
  /** Người gửi đã thu hồi tin này. */
  recalled: boolean;
  image: { url: string; width: number; height: number } | null;
  createdAt: Date | string;
  mine: boolean;
  reactions: FeedReactionCounts;
  myReaction: FeedReaction | null;
  /** Tin gốc khi tin này là tin trả lời. */
  replyTo: ChatReplyTo | null;
  /** Người được nhắc tên bằng "@Tên" trong tin nhóm, và tin có nhắc tới mình không. */
  mentions: FeedMention[];
  mentionsMe: boolean;
  /** Tin đang được ghim ở đầu cuộc trò chuyện. */
  pinned: boolean;
  /** Tin được chuyển tiếp từ cuộc trò chuyện khác. */
  forwarded: boolean;
  /** Người gửi đã sửa chữ trong tin, và mình còn sửa được tin này không. */
  edited: boolean;
  canEdit: boolean;
};

const LINK_PATTERN = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/gi;

/** Đoạn chữ thường trong tin: địa chỉ web thành liên kết mở tab mới. */
function LinkedText({ text, mine }: { text: string; mine: boolean }) {
  const parts = text.split(LINK_PATTERN);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className={cn("break-all underline underline-offset-2", mine ? null : "text-primary")}
            onClick={event => event.stopPropagation()}
          >
            {part}
          </a>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

/** Chữ trong bong bóng tin: tên được nhắc thành liên kết tới trang của người đó, địa chỉ web bấm được. */
function ChatMessageText({ text, mentions, mine }: { text: string; mentions: readonly FeedMention[]; mine: boolean }) {
  if (!mentions.length) return <LinkedText text={text} mine={mine} />;
  return (
    <>
      {splitMentions(text, mentions).map((part, index) =>
        "mention" in part ? (
          <Link
            key={index}
            href={communityProfileHref(part.mention.id)}
            className={cn("font-semibold hover:underline", mine ? "underline underline-offset-2" : "text-primary")}
            onClick={event => event.stopPropagation()}
          >
            {part.text}
          </Link>
        ) : (
          <LinkedText key={index} text={part.text} mine={mine} />
        ),
      )}
    </>
  );
}

type ChatReplyTo =
  | { id: number; unavailable: false; author: { id: number; displayName: string }; content: string; hasImage: boolean }
  | { id: number; unavailable: true; author: null; content: string; hasImage: boolean };

/** Tin đang được trả lời trong khung soạn. */
type ReplyDraft = { id: number; authorName: string; mine: boolean; content: string; hasImage: boolean };

/**
 * Nút ba chấm cạnh tin: hàng cảm xúc ở trên, mục Trả lời, Ghim (khi mình ghim được), rồi Thu hồi với tin của mình
 * hoặc Báo cáo với tin người khác.
 * Trên máy tính hiện khi rê chuột vào tin, trên điện thoại hiện khi chạm vào tin đó.
 */
function MessageMenu({
  messageId,
  shown,
  mine,
  myReaction,
  onReact,
  onReply,
  onForward,
  onCopy,
  onEdit,
  pin,
  onReport,
  onRecall,
}: {
  messageId: number;
  shown: boolean;
  mine: boolean;
  myReaction: FeedReaction | null;
  onReact: (reaction: FeedReaction | null) => void;
  onReply: () => void;
  onForward: () => void;
  /** Có khi tin có chữ để chép. */
  onCopy: (() => void) | null;
  /** Có khi tin là của mình và còn trong thời gian sửa được. */
  onEdit: (() => void) | null;
  /** Có khi mình ghim được tin trong cuộc trò chuyện này. */
  pin: { pinned: boolean; onToggle: () => void } | null;
  onReport: () => void;
  onRecall: () => void;
}) {
  const { t } = useLanguage();
  return (
    <span
      className={cn(
        "shrink-0 opacity-0 transition-opacity group-hover/message:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100",
        shown ? "opacity-100" : null,
      )}
    >
      <Dropdown
        id={`chat-message-${messageId}-menu`}
        label={t("chat.message.options")}
        variant="nav"
        showChevron={false}
        openOnHover={false}
        align="start"
        buttonClassName="size-7 shrink-0 px-0 py-0 text-muted coarse:size-9"
        button={<MoreHorizontal className="text-base" aria-hidden="true" />}
      >
        <div className="flex gap-1 pb-1" role="group" aria-label={t("feed.reaction.pick")}>
          {FEED_REACTIONS.map(reaction => (
            <DropdownItem
              key={reaction}
              className={cn(MENU_ITEM_CLASS, "w-auto flex-1 flex-col gap-0.5 px-2.5 py-1.5 text-xs", reaction === myReaction && "bg-primary-soft")}
              onSelect={() => onReact(reaction === myReaction ? null : reaction)}
            >
              <span aria-hidden="true" className="font-emoji text-2xl leading-none">{FEED_REACTION_EMOJI[reaction]}</span>
              {t(`feed.reaction.${reaction}`)}
            </DropdownItem>
          ))}
        </div>
        <DropdownItem className={MENU_ITEM_CLASS} onSelect={onReply}>
          <Reply className="text-base" aria-hidden="true" />
          {t("chat.message.reply")}
        </DropdownItem>
        <DropdownItem className={MENU_ITEM_CLASS} onSelect={onForward}>
          <Forward className="text-base" aria-hidden="true" />
          {t("chat.message.forward")}
        </DropdownItem>
        {onCopy ? (
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={onCopy}>
            <Copy className="text-base" aria-hidden="true" />
            {t("chat.message.copy")}
          </DropdownItem>
        ) : null}
        {onEdit ? (
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={onEdit}>
            <Pencil className="text-base" aria-hidden="true" />
            {t("chat.message.edit")}
          </DropdownItem>
        ) : null}
        {pin ? (
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={pin.onToggle}>
            {pin.pinned ? <PinOff className="text-base" aria-hidden="true" /> : <Pin className="text-base" aria-hidden="true" />}
            {t(pin.pinned ? "chat.message.unpin" : "chat.message.pin")}
          </DropdownItem>
        ) : null}
        {mine ? (
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={onRecall}>
            <Undo2 className="text-base" aria-hidden="true" />
            {t("chat.message.recall")}
          </DropdownItem>
        ) : (
          <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={onReport}>
            <Flag className="text-base" aria-hidden="true" />
            {t("community.action.report")}
          </DropdownItem>
        )}
      </Dropdown>
    </span>
  );
}

/** Tin gốc thu gọn, hiện trên tin trả lời và trên khung soạn. */
function ReplySnippet({ author, content, hasImage, unavailable }: { author: string | null; content: string; hasImage: boolean; unavailable: boolean }) {
  const { t } = useLanguage();
  return (
    <span className="flex min-w-0 items-stretch gap-2">
      <span className="w-0.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
      <span className="min-w-0">
        {unavailable ? (
          <span className="block italic text-muted">{t("chat.reply.unavailable")}</span>
        ) : (
          <>
            {author ? <span className="block truncate font-semibold text-ink">{author}</span> : null}
            <span className="line-clamp-2 break-words text-muted">
              {content || (hasImage ? t("chat.reply.photo") : "")}
              {content && hasImage ? ` · ${t("chat.reply.photo")}` : null}
            </span>
          </>
        )}
      </span>
    </span>
  );
}

/** Cảm xúc đã thả vào tin, đặt dưới bong bóng. Bấm để thả Thích, hoặc bỏ cảm xúc của mình. */
function ReactionPill({
  reactions,
  myReaction,
  onReact,
}: {
  reactions: FeedReactionCounts;
  myReaction: FeedReaction | null;
  onReact: (reaction: FeedReaction | null) => void;
}) {
  const { t } = useLanguage();
  const total = reactionTotal(reactions);
  if (!total) return null;
  const top = FEED_REACTIONS.filter(reaction => reactions[reaction] > 0).sort((a, b) => reactions[b] - reactions[a]);
  return (
    <button
      type="button"
      aria-pressed={myReaction !== null}
      title={t("feed.reaction.summary", { count: total })}
      className={cn(
        "mt-0.5 flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs text-muted transition-colors coarse:px-2.5 coarse:py-1",
        myReaction ? "bg-primary-soft text-ink" : "bg-surface-2 hover:bg-surface-3",
      )}
      onClick={() => onReact(myReaction ? null : "like")}
    >
      <span aria-hidden="true" className="flex leading-none">
        {top.map(reaction => <span key={reaction} className="font-emoji">{FEED_REACTION_EMOJI[reaction]}</span>)}
      </span>
      <span className="sr-only">{t("feed.reaction.summary", { count: total })}</span>
      {total > 1 ? <span aria-hidden="true" className="tabular-nums">{total}</span> : null}
    </button>
  );
}

type ChatPin = { id: number; author: { id: number; displayName: string }; content: string; hasImage: boolean };

/**
 * Thanh tin ghim ở đầu cuộc trò chuyện. Mỗi lần bấm nhảy tới một tin ghim rồi chuyển sang tin ghim kế tiếp,
 * như Messenger. Người ghim được thì có thêm nút bỏ ghim tin đang hiện.
 */
function PinBar({
  pins,
  canPin,
  pending,
  onJump,
  onUnpin,
}: {
  pins: readonly ChatPin[];
  canPin: boolean;
  pending: boolean;
  onJump: (messageId: number) => void;
  onUnpin: (messageId: number) => void;
}) {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  if (!pins.length) return null;
  const at = index % pins.length;
  const pin = pins[at]!;
  return (
    <div className="mx-3 mt-2 flex items-center gap-1 rounded-xl bg-surface-2 py-0.5 pl-2 pr-1">
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-1.5 text-left text-xs transition-colors hover:bg-surface-3"
        aria-label={t("chat.pin.jump")}
        onClick={() => {
          onJump(pin.id);
          setIndex(at + 1);
        }}
      >
        <Pin className="shrink-0 text-base text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-muted">
            {t("chat.pin.label")}
            {pins.length > 1 ? ` · ${t("chat.pin.position", { index: at + 1, count: pins.length })}` : null}
          </span>
          <span className="block truncate text-ink">
            <span className="font-semibold">{pin.author.displayName}: </span>
            {pin.content || (pin.hasImage ? t("chat.reply.photo") : "")}
          </span>
        </span>
      </button>
      {canPin ? (
        <IconButton
          type="button"
          label={t("chat.message.unpin")}
          icon={<PinOff className="text-sm" aria-hidden="true" />}
          className="size-8 shrink-0 text-muted hover:bg-surface-3 hover:text-ink coarse:size-10"
          disabled={pending}
          onClick={() => onUnpin(pin.id)}
        />
      ) : null}
    </div>
  );
}

/** Chữ trong kết quả tìm, phần khớp từ khoá được tô đậm. */
function Highlighted({ text, query }: { text: string; query: string }) {
  const lower = text.toLocaleLowerCase();
  const needle = query.toLocaleLowerCase();
  const parts: { text: string; hit: boolean }[] = [];
  let from = 0;
  for (let at = lower.indexOf(needle); needle && at >= 0; at = lower.indexOf(needle, at + needle.length)) {
    if (at > from) parts.push({ text: text.slice(from, at), hit: false });
    parts.push({ text: text.slice(at, at + needle.length), hit: true });
    from = at + needle.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), hit: false });
  return <>{parts.map((part, index) => (part.hit ? <mark key={index} className="rounded bg-primary/20 font-semibold text-ink">{part.text}</mark> : <span key={index}>{part.text}</span>))}</>;
}

/** Ô tìm chữ trong cuộc trò chuyện, hiện dưới đầu trang. Bấm một kết quả để nhảy tới tin đó. */
function ChatSearch({ conversationId, onPick, onClose }: { conversationId: number; onPick: (messageId: number) => void; onClose: () => void }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [text, setText] = useState("");
  const term = useDebounced(text.trim(), 300);
  const ready = term.length >= CHAT_SEARCH_MIN;
  const search = useQuery(trpc.chat.search.queryOptions({ conversationId, query: term }, { enabled: ready, staleTime: 30_000 }));
  const results = ready ? search.data?.results : undefined;
  return (
    <div className="flex flex-col gap-1 bg-surface-2 px-3 pb-2 pt-1">
      <div className="flex items-center gap-2">
        <Input
          type="text"
          enterKeyHint="search"
          autoFocus
          value={text}
          maxLength={CHAT_SEARCH_MAX}
          aria-label={t("chat.search.label")}
          placeholder={t("chat.search.placeholder")}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Escape") onClose();
          }}
          className="min-w-0 flex-1"
        />
        <IconButton
          type="button"
          label={t("chat.search.close")}
          icon={<X className="text-sm" aria-hidden="true" />}
          className="size-9 shrink-0 text-muted hover:bg-surface-3 hover:text-ink"
          onClick={onClose}
        />
      </div>
      {ready ? (
        <div className="max-h-64 overflow-y-auto" role="status">
          {search.isError ? (
            <p className="m-0 px-1 py-2 text-sm text-danger">{errorMessage(search.error, t)}</p>
          ) : !results ? (
            <p className="m-0 px-1 py-2 text-sm text-muted">{t("community.loading")}</p>
          ) : !results.length ? (
            <p className="m-0 px-1 py-2 text-sm text-muted">{t("chat.search.empty")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {results.map(result => (
                <li key={result.id}>
                  <button
                    type="button"
                    className="flex w-full flex-col rounded-xl px-2 py-1.5 text-left text-sm hover:bg-surface-3"
                    onClick={() => onPick(result.id)}
                  >
                    <span className="flex items-baseline gap-2 text-xs text-muted">
                      <span className="truncate font-semibold text-ink">{result.mine ? t("chat.search.you") : result.author.displayName}</span>
                      <span className="ml-auto shrink-0">{feedRelativeTime(result.createdAt, language)}</span>
                    </span>
                    <span className="line-clamp-2 break-words text-ink"><Highlighted text={result.content} query={term} /></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : text.trim() ? (
        <p className="m-0 px-1 py-1 text-xs text-muted">{t("chat.search.tooShort", { count: CHAT_SEARCH_MIN })}</p>
      ) : null}
    </div>
  );
}

/** Chữ "N người đã xem" dưới tin cuối của mình trong chat nhóm; bấm vào để xem ai đã xem. */
function SeenByMenu({ messageId, count }: { messageId: number; count: number }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [open, setOpen] = useState(false);
  const seen = useQuery(trpc.chat.seenBy.queryOptions({ messageId }, { enabled: open, staleTime: 10_000 }));
  const people = seen.data?.people ?? [];
  return (
    <span className="mt-1 flex justify-end">
      <Dropdown
        id={`chat-seen-${messageId}`}
        label={t("chat.thread.seenByList")}
        variant="nav"
        showChevron={false}
        openOnHover={false}
        align="end"
        side="top"
        onOpenChange={setOpen}
        buttonClassName="h-auto px-1.5 py-0.5 text-xs font-normal text-muted hover:text-ink coarse:py-1.5"
        button={t("chat.thread.seenBy", { count })}
      >
        <p className={MENU_LABEL_CLASS}>{t("chat.thread.seenByList")}</p>
        {seen.isError ? (
          <p className="m-0 px-3 py-2 text-sm text-danger">{errorMessage(seen.error, t)}</p>
        ) : !seen.data ? (
          <p className="m-0 px-3 py-2 text-sm text-muted">{t("community.loading")}</p>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            {people.map(person => (
              <DropdownItem key={person.id} asChild className={MENU_ITEM_CLASS}>
                <Link href={communityProfileHref(person.id)}>
                  <PersonAvatar name={person.displayName} url={person.avatarUrl} size="xs" />
                  <span className="truncate">{person.displayName}</span>
                </Link>
              </DropdownItem>
            ))}
            {count > people.length ? (
              <p className="m-0 px-3 py-2 text-xs text-muted">{t("chat.thread.seenByMore", { count: count - people.length })}</p>
            ) : null}
          </div>
        )}
      </Dropdown>
    </span>
  );
}

export type ChatTarget = { conversationId: number } | { accountId: number };

/**
 * Chọn nơi gửi: các cuộc trò chuyện đã có và bạn bè chưa nhắn lần nào. Mỗi dòng có nút Gửi riêng,
 * gửi xong đổi thành Đã gửi, để gửi cho nhiều người mà không phải mở lại.
 */
export function ChatTargetDialog({
  title,
  detail,
  excludeConversationId,
  send,
  onClose,
}: {
  title: string;
  detail: string;
  excludeConversationId?: number;
  send: (target: ChatTarget) => Promise<unknown>;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const list = useQuery(trpc.chat.conversations.queryOptions(undefined, { staleTime: 10_000 }));
  const overview = useQuery(trpc.social.overview.queryOptions(undefined, { staleTime: 60_000 }));
  // Khoá "c<id>" là cuộc trò chuyện đã có, "p<id>" là bạn bè chưa nhắn lần nào.
  const keyOf = (target: ChatTarget) => ("conversationId" in target ? `c${target.conversationId}` : `p${target.accountId}`);
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
  const deliver = useMutation({
    mutationFn: send,
    onSuccess: (_result, target) => {
      setSent(current => new Set(current).add(keyOf(target)));
      void queryClient.invalidateQueries(trpc.chat.conversations.queryFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  });
  const targets = (list.data ?? []).filter(item => item.id !== excludeConversationId);
  const talkedTo = new Set((list.data ?? []).flatMap(item => (item.person ? [item.person.id] : [])));
  const friends = (overview.data?.friends ?? []).filter(friend => !talkedTo.has(friend.id));
  const sendButton = (target: ChatTarget) => {
    const key = keyOf(target);
    const done = sent.has(key);
    const pending = deliver.isPending && deliver.variables != null && keyOf(deliver.variables) === key;
    return (
      <PendingButton
        type="button"
        size="sm"
        variant={done ? "ghost" : "secondary"}
        pending={pending}
        disabled={done || pending}
        onClick={() => deliver.mutate(target)}
      >
        {t(done ? "chat.forward.sent" : "chat.forward.send")}
      </PendingButton>
    );
  };
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{detail}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto px-2 pb-4 sm:px-4">
          {list.isError ? (
            <p className="m-0 px-2 py-3 text-sm text-danger">{errorMessage(list.error, t)}</p>
          ) : !list.data ? (
            <p className="m-0 px-2 py-3 text-sm text-muted">{t("community.loading")}</p>
          ) : !targets.length && !friends.length ? (
            <p className="m-0 px-2 py-3 text-sm text-muted">{t("chat.forward.empty")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {targets.map(item => {
                const name = item.kind === "group" ? item.groupName ?? "" : item.person?.displayName ?? "";
                return (
                  <li key={`c${item.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2">
                    {item.kind === "group" ? <GroupAvatar name={name} /> : <PersonAvatar name={name} url={item.person?.avatarUrl} />}
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{name}</span>
                    {sendButton({ conversationId: item.id })}
                  </li>
                );
              })}
              {friends.length ? (
                <li className="px-2 pb-1 pt-3 text-xs font-semibold text-muted">{t("chat.forward.friends")}</li>
              ) : null}
              {friends.map(friend => (
                <li key={`p${friend.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <PersonAvatar name={friend.displayName} url={friend.avatarUrl} />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{friend.displayName}</span>
                  {sendButton({ accountId: friend.id })}
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Chuyển tiếp một tin sang cuộc trò chuyện khác hay cho một người bạn. */
function ForwardDialog({ messageId, fromConversationId, onClose }: { messageId: number; fromConversationId: number; onClose: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const forward = useMutation(trpc.chat.forward.mutationOptions());
  return (
    <ChatTargetDialog
      title={t("chat.forward.title")}
      detail={t("chat.forward.detail")}
      excludeConversationId={fromConversationId}
      send={target => forward.mutateAsync({ messageId, ...target })}
      onClose={onClose}
    />
  );
}

function typingLabel(people: ChatTypist[], t: ReturnType<typeof useLanguage>["t"]) {
  if (people.length === 1) return t("chat.typing.one", { name: people[0]!.name });
  if (people.length === 2) return t("chat.typing.two", { first: people[0]!.name, second: people[1]!.name });
  return t("chat.typing.many");
}

/** Dòng nhỏ dưới tin nhắn cho biết ai đang nhập, kèm ba chấm nhấp nháy. */
function TypingLine({ conversationId }: { conversationId: number }) {
  const { t } = useLanguage();
  const people = useChatTyping(conversationId);
  if (!people.length) return null;
  return (
    <p className="m-0 flex items-center gap-1.5 px-4 pb-1 text-xs text-muted" role="status">
      <span className="flex gap-0.5" aria-hidden="true">
        <span className="size-1 animate-bounce rounded-full bg-current" />
        <span className="size-1 animate-bounce rounded-full bg-current [animation-delay:150ms]" />
        <span className="size-1 animate-bounce rounded-full bg-current [animation-delay:300ms]" />
      </span>
      <span className="truncate">{typingLabel(people, t)}</span>
    </p>
  );
}

function timeLabel(createdAt: Date | string, language: "vi" | "en") {
  const date = new Date(createdAt);
  const sameDay = new Date().toDateString() === date.toDateString();
  const format = new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", sameDay
    ? { hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return format.format(date);
}

type ChatThreadProps = {
  conversationId: number;
  live: boolean;
  embedded?: boolean;
  /** Trong cửa sổ chat nổi: cửa sổ tự có đầu (tên, nút thu nhỏ, đóng) nên ở đây bỏ đầu và lấp đầy chiều cao. */
  popup?: boolean;
};

/**
 * Một cuộc trò chuyện: luồng tin (cũ trên, mới dưới), dòng đã xem dưới tin cuối của mình
 * và ô soạn tin. embedded dùng trong tab Trò chuyện của trang nhóm, popup dùng trong cửa sổ chat nổi.
 * Đổi cuộc trò chuyện là dựng lại từ đầu: chữ, ảnh và tin đang trả lời không đi theo sang người khác.
 */
export function ChatThread(props: ChatThreadProps) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const me = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const accountId = me.data?.id;
  if (accountId === undefined) {
    if (me.isError) return <StatusFeedback tone="danger" onRetry={() => void me.refetch()}>{errorMessage(me.error, t)}</StatusFeedback>;
    if (me.isPending) return props.popup ? <p className="m-auto p-4 text-center text-sm text-muted">{t("community.loading")}</p> : <LoadingState title={t("community.loading")} />;
    return null;
  }
  return <ChatThreadView key={`${accountId}:${props.conversationId}`} accountId={accountId} {...props} />;
}

function ChatThreadView({
  conversationId,
  live,
  embedded = false,
  popup = false,
  accountId,
}: ChatThreadProps & { accountId: number }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const poll = chatPollInterval(live);
  const thread = useQuery(trpc.chat.thread.queryOptions({ conversationId }, { refetchInterval: poll, retry: false }));
  const messages = useInfiniteQuery(trpc.chat.messages.infiniteQueryOptions(
    { conversationId },
    { getNextPageParam: page => page.nextCursor, refetchInterval: poll, retry: false },
  ));
  // Chỉ chat nhóm mới nhắc tên được; chat hai người thì ô nhập là ô chữ thường.
  const [savedDraft] = useState(() => readChatDraft(accountId, conversationId));
  const draft = useMentionDraft(savedDraft.text, savedDraft.mentions, { kind: "chat", conversationId: thread.data?.kind === "group" ? conversationId : null });
  const [image, setImage] = useState<PreparedFeedImage | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [recalling, setRecalling] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const imageButton = useRef<HTMLSpanElement>(null);
  const [reporting, setReporting] = useState<{ id: number; name: string } | null>(null);
  const [replying, setReplying] = useState<ReplyDraft | null>(null);
  const [searching, setSearching] = useState(false);
  const [forwarding, setForwarding] = useState<number | null>(null);
  // Tin của mình đang sửa trong khung soạn.
  const [editing, setEditing] = useState<{ id: number } | null>(null);
  // Lần chạm trước lên một bong bóng, để nhận ra chạm hai lần liền là thả tim.
  const lastTap = useRef<{ id: number; at: number } | null>(null);
  // Tin cuối mình đã xem lúc mở cuộc trò chuyện, giữ nguyên trong lúc đọc để vạch "Tin mới" không nhảy.
  const [readMark, setReadMark] = useState<number | null>(null);
  // Người dùng đã kéo lên xa khỏi cuối: hiện nút về tin mới nhất.
  const [farFromBottom, setFarFromBottom] = useState(false);
  const placedInitial = useRef(false);
  // Tin gốc vừa bấm tới từ một tin trả lời, tô nhẹ một lúc cho dễ thấy.
  const [flashId, setFlashId] = useState<number | null>(null);
  // Tin vừa chạm vào trên điện thoại, để hiện nút ba chấm của tin đó.
  const [activeId, setActiveId] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  // Đang cuộn mượt tới một tin: tạm không coi là đang ở cuối, kẻo khung đổi cỡ giữa chừng kéo tuột về cuối.
  const jumpingUntil = useRef(0);
  const lastMarked = useRef(0);

  const ordered = useMemo<ChatMessage[]>(
    () => (messages.data?.pages.flatMap(page => page.messages) ?? []).slice().reverse(),
    [messages.data],
  );
  const newestId = ordered.length ? ordered[ordered.length - 1]!.id : 0;
  const firstUnreadId = readMark ? ordered.find(message => message.id > readMark && !message.mine)?.id ?? null : null;

  const refresh = () => void queryClient.invalidateQueries(trpc.chat.pathFilter());
  const typing = useMutation(trpc.chat.typing.mutationOptions());
  const typingRef = useRef(typing.mutate);
  typingRef.current = typing.mutate;
  const typingNotifier = useMemo(
    () => createTypingNotifier(() => typingRef.current({ conversationId }, { onError: () => undefined })),
    [conversationId],
  );
  /** Chữ trong ô lúc bấm gửi, để biết phần nào người dùng gõ thêm trong lúc chờ. */
  const sentText = useRef("");
  const send = useMutation(trpc.chat.send.mutationOptions({
    onSuccess: () => {
      typingNotifier.reset();
      // Gửi xong lúc đã rời cuộc trò chuyện thì nháp cũng phải mất. Chữ gõ thêm trong lúc chờ gửi thì giữ lại.
      const rest = draft.value.startsWith(sentText.current) ? draft.value.slice(sentText.current.length).trimStart() : draft.value;
      writeChatDraft(accountId, conversationId, { text: rest, mentions: rest ? draft.mentionList() : [] });
      draft.load(rest, rest ? draft.mentionList() : []);
      setImage(null);
      setReplying(null);
      setReadMark(Number.MAX_SAFE_INTEGER);
      stickToBottom.current = true;
      refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const sendOnce = useSendOnce(send);
  const messagesKey = trpc.chat.messages.infiniteQueryKey({ conversationId });
  const react = useMutation(trpc.chat.react.mutationOptions({
    onMutate: async ({ messageId, reaction }) => {
      await queryClient.cancelQueries({ queryKey: messagesKey });
      const before = queryClient.getQueryData(messagesKey);
      queryClient.setQueryData(messagesKey, data => withMessageReaction(data, messageId, reaction));
      return { before };
    },
    onError: (error, _input, context) => {
      if (context?.before) queryClient.setQueryData(messagesKey, context.before);
      toast.error(errorMessage(error, t));
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: messagesKey }),
  }));
  const reactTo = (messageId: number) => (reaction: FeedReaction | null) => react.mutate({ messageId, reaction });
  const edit = useMutation(trpc.chat.edit.mutationOptions({
    onSuccess: () => {
      finishEdit();
      refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const startEdit = (message: ChatMessage) => {
    setReplying(null);
    setImage(null);
    setActiveId(null);
    setEditing({ id: message.id });
    draft.load(message.content, message.mentions);
    window.requestAnimationFrame(() => draft.ref.current?.focus());
  };
  // Sửa xong hay thôi sửa thì trả lại tin đang gõ dở trước đó.
  const finishEdit = () => {
    const kept = readChatDraft(accountId, conversationId);
    setEditing(null);
    draft.load(kept.text, kept.mentions);
    window.requestAnimationFrame(() => draft.ref.current?.focus());
  };
  const copyText = (message: ChatMessage) => {
    setActiveId(null);
    void navigator.clipboard?.writeText(message.content).then(
      () => toast.success(t("chat.message.copied")),
      () => toast.error(t("chat.message.copyFailed")),
    );
  };
  // Bấm vào bong bóng: hiện nút ba chấm trên điện thoại; bấm hai lần liền thì thả hoặc bỏ tim.
  const tapBubble = (message: ChatMessage) => {
    const now = Date.now();
    const previous = lastTap.current;
    if (previous && previous.id === message.id && now - previous.at < 320) {
      lastTap.current = null;
      reactTo(message.id)(message.myReaction === "like" ? null : "like");
      return;
    }
    lastTap.current = { id: message.id, at: now };
    setActiveId(current => (current === message.id ? null : message.id));
  };
  const recall = useMutation(trpc.chat.recall.mutationOptions({
    onSuccess: () => {
      setRecalling(null);
      refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const pin = useMutation(trpc.chat.pin.mutationOptions({
    onSuccess: (result, input) => {
      const pins = thread.data?.pins ?? [];
      const replaced = result.pinned && pins.length >= CHAT_PINS_MAX && !pins.some(item => item.id === input.messageId);
      toast.success(t(!result.pinned ? "chat.pin.undone" : replaced ? "chat.pin.full" : "chat.pin.done"));
      refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));

  async function pickImage(file: File) {
    setPreparing(true);
    try {
      setImage(await prepareFeedImage(file));
    } catch (error) {
      const reason = error instanceof FeedImagePrepareError ? error.reason : "unreadable";
      toast.error(t(reason === "tooLarge" ? "feed.error.imageTooLarge" : "feed.error.imageInvalid"));
    } finally {
      setPreparing(false);
      backToComposer();
    }
  }
  // Nút vừa bấm bị khoá hay biến mất thì đưa focus về chỗ soạn. Màn chạm về nút ảnh, tránh bật bàn phím che ảnh vừa chọn.
  function backToComposer() {
    window.requestAnimationFrame(() => {
      const touch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
      (touch ? imageButton.current?.querySelector("button") : draft.ref.current)?.focus({ preventScroll: true });
    });
  }
  const markRead = useMutation(trpc.chat.markRead.mutationOptions({
    onSuccess: () => {
      void queryClient.invalidateQueries(trpc.chat.unreadCount.queryFilter());
      void queryClient.invalidateQueries(trpc.chat.conversations.queryFilter());
    },
  }));

  // Đánh dấu đã xem khi tin mới nhất hiện ra và trang đang mở trước mắt.
  useEffect(() => {
    if (!newestId || newestId <= lastMarked.current) return;
    const mark = () => {
      if (document.visibilityState !== "visible" || newestId <= lastMarked.current) return;
      lastMarked.current = newestId;
      markRead.mutate({ conversationId, messageId: newestId });
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, newestId]);

  useEffect(() => {
    if (readMark === null && thread.data) setReadMark(thread.data.lastRead);
  }, [readMark, thread.data]);

  // Có tin mới thì cuộn xuống cuối, trừ khi người dùng đang kéo lên đọc tin cũ.
  // Lần đầu mở mà còn tin chưa xem thì dừng ở vạch "Tin mới" thay vì xuống cuối.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || !newestId || readMark === null) return;
    if (!placedInitial.current) {
      placedInitial.current = true;
      const divider = list.querySelector<HTMLElement>("[data-chat-unread]");
      if (divider) {
        list.scrollTop = Math.max(0, list.scrollTop + divider.getBoundingClientRect().top - list.getBoundingClientRect().top - 16);
        const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
        stickToBottom.current = atBottom;
        setFarFromBottom(!atBottom);
        return;
      }
    }
    if (stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [newestId, readMark]);

  const listReady = Boolean(thread.data && messages.data) && !mustHide(thread) && !mustHide(messages);
  // Ảnh trong tin tải xong sau khi đã cuộn, hoặc khung chat đổi cỡ (thêm ảnh chờ gửi, bàn phím điện thoại)
  // thì vẫn giữ ở cuối nếu người dùng đang ở cuối.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const stick = () => {
      if (stickToBottom.current) list.scrollTop = list.scrollHeight;
    };
    list.addEventListener("load", stick, true);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(stick);
    observer?.observe(list);
    return () => {
      list.removeEventListener("load", stick, true);
      observer?.disconnect();
    };
  }, [listReady]);

  const editingId = editing?.id ?? null;
  useEffect(() => {
    if (editingId === null) writeChatDraft(accountId, conversationId, { text: draft.value, mentions: draft.mentionList() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, conversationId, editingId, draft.value]);
  // Ô soạn cao theo chữ, tới khoảng năm dòng thì cuộn bên trong (max-height đặt ở class).
  useLayoutEffect(() => {
    const field = draft.ref.current;
    if (!field) return;
    const fit = () => {
      field.style.height = "auto";
      if (field.scrollHeight) field.style.height = `${field.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [draft.value, draft.ref, listReady]);
  useEffect(() => {
    if (flashId === null) return;
    const timer = window.setTimeout(() => setFlashId(null), 1600);
    return () => window.clearTimeout(timer);
  }, [flashId]);

  const startReply = (message: ChatMessage) => {
    setReplying({
      id: message.id,
      authorName: message.author.displayName,
      mine: message.mine,
      content: message.content,
      hasImage: message.image !== null,
    });
    setActiveId(null);
    window.requestAnimationFrame(() => draft.ref.current?.focus());
  };
  // Tin cần tới chưa tải thì tải thêm vài trang tin cũ để tìm, rồi cuộn tới và tô nhẹ.
  const jumpTo = async (messageId: number) => {
    const find = () => listRef.current?.querySelector<HTMLElement>(`[data-chat-message="${messageId}"]`) ?? null;
    let target = find();
    let more = messages.hasNextPage;
    for (let page = 0; !target && more && page < JUMP_PAGE_LIMIT; page += 1) {
      stickToBottom.current = false;
      const result = await messages.fetchNextPage();
      more = result.hasNextPage;
      await new Promise(resolve => window.requestAnimationFrame(resolve));
      target = find();
    }
    if (!target) {
      toast(t("chat.pin.notLoaded"));
      return;
    }
    stickToBottom.current = false;
    jumpingUntil.current = Date.now() + 1200;
    // Chỉ cuộn khung tin, không cuộn cả trang (scrollIntoView đẩy luôn đầu trang chat ra khỏi màn hình trên điện thoại).
    const list = listRef.current;
    if (list) {
      const offset = target.getBoundingClientRect().top - list.getBoundingClientRect().top;
      list.scrollTo({ top: list.scrollTop + offset - (list.clientHeight - target.clientHeight) / 2, behavior: "smooth" });
    }
    setFlashId(messageId);
  };

  const onScroll = () => {
    const list = listRef.current;
    if (!list) return;
    const distance = list.scrollHeight - list.scrollTop - list.clientHeight;
    setFarFromBottom(distance > list.clientHeight);
    if (Date.now() < jumpingUntil.current) return;
    stickToBottom.current = distance < 80;
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const content = draft.value.trim();
    if (editing) {
      if (edit.isPending) return;
      edit.mutate({ messageId: editing.id, content, mentions: draft.mentionIds() });
      return;
    }
    if ((!content && !image) || send.isPending || preparing) return;
    sentText.current = draft.value;
    sendOnce({ conversationId, content, image, replyToId: replying?.id ?? null, mentions: draft.mentionIds() });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Đang mở gợi ý "@" thì mũi tên, Enter, Tab, Esc dùng để chọn người.
    if (draft.handleKey(event)) return;
    if (event.key === "Escape" && (replying || editing)) {
      event.preventDefault();
      if (editing) finishEdit();
      else setReplying(null);
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !isImeKey(event)) {
      event.preventDefault();
      submit();
    }
  };

  const reload = () => {
    if (thread.isError) void thread.refetch();
    if (messages.isFetchNextPageError) void messages.fetchNextPage();
    else if (messages.isError) void messages.refetch();
  };
  if (mustHide(thread) || mustHide(messages)) {
    return (
      <StatusFeedback tone="danger" onRetry={reload}>
        {errorMessage(mustHide(thread) ? thread.error : messages.error, t)}
      </StatusFeedback>
    );
  }
  if (!thread.data || !messages.data) {
    return popup ? <p className="m-auto p-4 text-center text-sm text-muted">{t("community.loading")}</p> : <LoadingState title={t("community.loading")} />;
  }

  const info = thread.data;
  const group = info.kind === "group";
  const lastMine = [...ordered].reverse().find(message => message.mine);
  const seen = lastMine ? seenByCount(lastMine.id, info.reads) : 0;

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-clip bg-surface",
        popup ? "h-full" : embedded
          // Chừa đầu nhóm đã thu gọn ở trên và thanh dưới, để ô soạn thấy ngay khi mở. Bàn phím phủ lên trang thì thêm chỗ cuộn bên dưới.
          ? "mb-kb h-[clamp(18rem,calc(100dvh-20rem),32rem)] rounded-card"
          : "h-[calc(100dvh-8.5rem-var(--kb-inset)-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-[24rem] rounded-card sm:h-[calc(100dvh-8rem-var(--kb-inset)-env(safe-area-inset-top)-env(safe-area-inset-bottom))] [html[data-kb=open]_&]:min-h-[12rem]",
      )}
    >
      {embedded || popup ? null : (
        <header className="flex items-center gap-3 bg-surface-2 px-4 py-3">
          {info.person ? (
            <Link href={communityProfileHref(info.person.id)} className="flex min-w-0 items-center gap-3 rounded-xl">
              <PersonAvatar name={info.person.displayName} url={info.person.avatarUrl} online={info.online} />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-ink">{info.person.displayName}</span>
                {info.online ? <span className="block text-xs text-muted">{t("chat.online")}</span> : null}
              </span>
            </Link>
          ) : info.group ? (
            <Link href={communityGroupHref(info.group.id)} className="flex min-w-0 items-center gap-3 rounded-xl">
              <GroupAvatar name={info.group.name} />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-ink">{info.group.name}</span>
                <span className="block text-xs text-muted">{t("chat.thread.members", { count: info.group.memberCount })}</span>
              </span>
            </Link>
          ) : null}
          <span className="ml-auto flex items-center gap-1">
            <IconButton
              type="button"
              label={t("chat.search.open")}
              aria-pressed={searching}
              icon={<Search aria-hidden="true" />}
              className={cn("size-9 shrink-0 text-muted hover:bg-surface-3 hover:text-ink", searching ? "bg-surface-3 text-ink" : null)}
              onClick={() => setSearching(current => !current)}
            />
            <ChatMuteMenu conversationId={conversationId} muted={info.muted} mutedUntil={info.mutedUntil} />
          </span>
        </header>
      )}
      {searching && !embedded && !popup ? (
        <ChatSearch
          conversationId={conversationId}
          onClose={() => setSearching(false)}
          onPick={messageId => {
            setSearching(false);
            // Đợi ô tìm đóng và khung tin giãn ra rồi mới tính chỗ cuộn tới.
            window.requestAnimationFrame(() => void jumpTo(messageId));
          }}
        />
      ) : null}

      <PinBar
        pins={info.pins}
        canPin={info.canPin}
        pending={pin.isPending}
        onJump={messageId => void jumpTo(messageId)}
        onUnpin={messageId => pin.mutate({ messageId, pinned: false })}
      />

      <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={listRef} onScroll={onScroll} className={cn("flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 sm:px-4", popup ? "py-3" : "py-4")} aria-live="polite">
        {messages.hasNextPage ? (
          <div className="mb-2 flex justify-center">
            <PendingButton
              type="button"
              variant="ghost"
              size="sm"
              pending={messages.isFetchingNextPage}
              onClick={() => {
                stickToBottom.current = false;
                void messages.fetchNextPage();
              }}
            >
              {t("chat.thread.older")}
            </PendingButton>
          </div>
        ) : null}
        {!ordered.length ? (
          <p className="m-auto max-w-xs text-center text-sm text-muted">
            {group ? t("chat.thread.emptyGroup") : t("chat.thread.empty", { name: info.person?.displayName ?? "" })}
          </p>
        ) : null}
        {ordered.map((message, index) => {
          const previous = ordered[index - 1];
          const showTime = !previous || new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() > TIME_GAP_MS;
          const firstOfRun = showTime || previous?.author.id !== message.author.id;
          const menu = !message.hidden && !message.recalled ? (
            <MessageMenu
              messageId={message.id}
              shown={activeId === message.id}
              mine={message.mine}
              myReaction={message.myReaction}
              onReact={reactTo(message.id)}
              onReply={() => startReply(message)}
              onForward={() => {
                setActiveId(null);
                setForwarding(message.id);
              }}
              onCopy={message.content ? () => copyText(message) : null}
              onEdit={message.canEdit ? () => startEdit(message) : null}
              pin={info.canPin ? { pinned: message.pinned, onToggle: () => pin.mutate({ messageId: message.id, pinned: !message.pinned }) } : null}
              onReport={() => setReporting({ id: message.id, name: message.author.displayName })}
              onRecall={() => setRecalling(message.id)}
            />
          ) : null;
          return (
            <div
              key={message.id}
              data-chat-message={message.id}
              className={cn("-mx-2 flex flex-col rounded-2xl px-2 transition-colors duration-500", flashId === message.id ? "bg-primary-soft" : null)}
            >
              {message.id === firstUnreadId ? (
                <p data-chat-unread className="my-2 flex items-center gap-2 text-xs font-semibold text-primary">
                  <span className="h-px flex-1 bg-primary/40" aria-hidden="true" />
                  {t("chat.thread.newMessages")}
                  <span className="h-px flex-1 bg-primary/40" aria-hidden="true" />
                </p>
              ) : null}
              {showTime ? <p className="my-2 text-center text-xs text-muted">{timeLabel(message.createdAt, language)}</p> : null}
              <div className={cn("group/message flex items-end gap-2", message.mine ? "justify-end" : "justify-start", firstOfRun && index > 0 ? "mt-2" : null)}>
                {group && !message.mine ? (
                  firstOfRun ? (
                    <Link href={communityProfileHref(message.author.id)} className="rounded-full coarse:-m-2 coarse:p-2" aria-label={message.author.displayName}>
                      <PersonAvatar name={message.author.displayName} url={message.author.avatarUrl} size="xs" />
                    </Link>
                  ) : <span className="w-7 shrink-0" aria-hidden="true" />
                ) : null}
                {message.mine && menu}
                <div className={cn("flex flex-col", popup ? "max-w-[85%]" : "max-w-[78%]", message.mine ? "items-end" : "items-start")}>
                  {group && !message.mine && firstOfRun ? (
                    <span className="mb-0.5 px-1 text-xs text-muted">{message.author.displayName}</span>
                  ) : null}
                  {message.hidden || message.recalled ? (
                    <p className="m-0 rounded-2xl bg-surface-2 px-3.5 py-2 text-sm italic text-muted" title={timeLabel(message.createdAt, language)}>
                      {message.hidden ? t("chat.message.hidden") : t(message.mine ? "chat.message.recalledMine" : "chat.message.recalled")}
                    </p>
                  ) : null}
                  {!message.hidden && !message.recalled && message.forwarded ? (
                    <span className="mb-0.5 flex items-center gap-1 px-1 text-xs text-muted">
                      <Forward aria-hidden="true" />
                      {t("chat.message.forwarded")}
                    </span>
                  ) : null}
                  {!message.hidden && !message.recalled && message.replyTo ? (
                    <button
                      type="button"
                      className="mb-0.5 max-w-full rounded-xl bg-surface-3 px-3 py-1.5 text-left text-xs transition-colors hover:bg-surface-2"
                      aria-label={t("chat.reply.jump")}
                      onClick={() => void jumpTo(message.replyTo!.id)}
                    >
                      <ReplySnippet
                        author={message.replyTo.author?.displayName ?? null}
                        content={message.replyTo.content}
                        hasImage={message.replyTo.hasImage}
                        unavailable={message.replyTo.unavailable}
                      />
                    </button>
                  ) : null}
                  {!message.hidden && !message.recalled && message.image ? (
                    <div
                      className={cn("w-56 max-w-full sm:w-64", message.content ? "mb-1" : null)}
                      onClick={() => tapBubble(message)}
                    >
                      <FeedImageGallery images={[{ id: message.id, ...message.image }]} author={message.author.displayName} />
                    </div>
                  ) : null}
                  {!message.hidden && !message.recalled && message.content ? (
                    <p
                      className={cn(
                        "m-0 max-w-full whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm",
                        message.mine ? "bg-primary text-on-primary" : message.mentionsMe ? "bg-primary/15 text-ink" : "bg-surface-2 text-ink",
                      )}
                      title={timeLabel(message.createdAt, language)}
                      onClick={() => tapBubble(message)}
                    >
                      <ChatMessageText text={message.content} mentions={message.mentions} mine={message.mine} />
                    </p>
                  ) : null}
                  {!message.hidden && !message.recalled && message.edited ? (
                    <span className="px-1 text-[11px] text-muted">{t("chat.message.edited")}</span>
                  ) : null}
                  {!message.hidden && !message.recalled ? (
                    <ReactionPill reactions={message.reactions} myReaction={message.myReaction} onReact={reactTo(message.id)} />
                  ) : null}
                </div>
                {!message.mine && menu}
              </div>
              {message.id === lastMine?.id && seen > 0 ? (
                group ? (
                  <SeenByMenu messageId={message.id} count={seen} />
                ) : (
                  <p className="m-0 mt-1 px-1 text-right text-xs text-muted">{t("chat.thread.seen")}</p>
                )
              ) : null}
            </div>
          );
        })}
      </div>

      {farFromBottom ? (
        <button
          type="button"
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-ink/85 px-3.5 py-1.5 text-xs font-semibold text-surface hover:bg-ink coarse:py-2.5"
          onClick={() => {
            const list = listRef.current;
            if (!list) return;
            stickToBottom.current = true;
            list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
          }}
        >
          <ArrowDown aria-hidden="true" />
          {t("chat.thread.toNewest")}
        </button>
      ) : null}
      </div>

      <TypingLine conversationId={conversationId} />
      {/* Mất mạng giữa chừng: tin đã tải và chữ đang gõ còn nguyên, chỉ báo một dòng ngay trên ô soạn. */}
      {isStale(thread) || isStale(messages) ? <StaleNote className="mx-3 mb-1" onRetry={reload} /> : null}

      {info.canSend ? (
        <form onSubmit={submit} className="flex flex-col gap-2 px-3 pb-3 pt-1">
          {editing ? (
            <div className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-xs">
              <Pencil className="shrink-0 text-sm text-muted" aria-hidden="true" />
              <p className="m-0 min-w-0 flex-1 text-muted">{t("chat.edit.banner")}</p>
              <IconButton
                type="button"
                label={t("chat.edit.cancel")}
                icon={<X className="text-sm" aria-hidden="true" />}
                className="size-7 shrink-0 text-muted hover:bg-surface-3 hover:text-ink coarse:size-9"
                disabled={edit.isPending}
                onClick={finishEdit}
              />
            </div>
          ) : null}
          {replying ? (
            <div className="flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-xs">
              <Reply className="mt-0.5 shrink-0 text-sm text-muted" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="m-0 mb-0.5 text-muted">
                  {replying.mine ? t("chat.reply.toSelf") : t("chat.reply.to", { name: replying.authorName })}
                </p>
                <ReplySnippet author={null} content={replying.content} hasImage={replying.hasImage} unavailable={false} />
              </div>
              <IconButton
                type="button"
                label={t("chat.reply.cancel")}
                icon={<X className="text-sm" aria-hidden="true" />}
                className="size-7 shrink-0 text-muted hover:bg-surface-3 hover:text-ink coarse:size-9"
                disabled={send.isPending}
                onClick={() => setReplying(null)}
              />
            </div>
          ) : null}
          {image ? (
            <div className="relative w-20 overflow-hidden rounded-xl bg-surface-2">
              <img src={image.dataUrl} alt={t("chat.composer.imageAlt")} className="block aspect-square size-20 object-cover" />
              <IconButton
                type="button"
                label={t("chat.composer.removeImage")}
                icon={<X className="text-sm" aria-hidden="true" />}
                className="absolute right-1 top-1 size-7 bg-ink/70 text-surface hover:bg-ink/85 coarse:size-9"
                disabled={send.isPending}
                onClick={() => {
                  setImage(null);
                  backToComposer();
                }}
              />
            </div>
          ) : null}
          <div className="flex items-end gap-2">
          <FilePicker ref={fileInput} accept="image/*" label={t("chat.composer.addImage")} onFile={file => void pickImage(file)} />
          <span ref={imageButton} className="contents">
          <IconButton
            type="button"
            label={t(preparing ? "feed.images.preparing" : "chat.composer.addImage")}
            icon={<ImagePlus className="text-lg" aria-hidden="true" />}
            className="size-10 shrink-0 text-muted hover:bg-surface-2 hover:text-ink"
            disabled={preparing || send.isPending || editing !== null}
            onClick={() => fileInput.current?.click()}
          />
          </span>
          <div className="relative flex min-w-0 flex-1">
            <MentionSuggestions draft={draft} id={`chat-${conversationId}-mentions`} />
            <Textarea
              ref={element => { draft.ref.current = element; }}
              aria-label={t("chat.composer.label")}
              placeholder={t("chat.composer.placeholder")}
              maxLength={CHAT_MESSAGE_MAX}
              rows={1}
              {...draft.fieldProps}
              onChange={event => {
                draft.fieldProps.onChange(event);
                if (event.target.value.trim()) typingNotifier.typed();
              }}
              onKeyDown={onKeyDown}
              className="max-h-[min(8.75rem,30dvh)] min-h-10 coarse:min-h-11 flex-1 !resize-none scroll-mb-kb"
            />
          </div>
          <PendingButton
            type="submit"
            variant="primary"
            pending={send.isPending || edit.isPending}
            disabled={editing ? false : (!draft.value.trim() && !image) || preparing}
            aria-label={t(editing ? "chat.edit.save" : "chat.composer.send")}
          >
            <Send aria-hidden="true" />
          </PendingButton>
          </div>
        </form>
      ) : (
        <p className="m-0 flex items-center justify-center gap-2 bg-surface-2 p-4 text-center text-sm text-muted">
          <Lock aria-hidden="true" />
          {t("chat.thread.cannotSend", { name: info.person?.displayName ?? "" })}
        </p>
      )}
      <ConfirmDialog
        open={recalling !== null}
        title={t("chat.confirm.recallTitle")}
        description={t("chat.confirm.recallDetail")}
        confirmLabel={t("chat.message.recall")}
        pending={recall.isPending}
        onConfirm={() => { if (recalling !== null) recall.mutate({ messageId: recalling }); }}
        onClose={() => setRecalling(null)}
      />
      {forwarding !== null ? (
        <ForwardDialog messageId={forwarding} fromConversationId={conversationId} onClose={() => setForwarding(null)} />
      ) : null}
      {reporting ? (
        <ReportDialog open targetType="message" targetId={reporting.id} name={reporting.name} onClose={() => setReporting(null)} />
      ) : null}
    </div>
  );
}

/** Nút Nhắn tin (trang cá nhân, danh sách bạn bè): mở cuộc trò chuyện với người này. `compact`: chỉ còn biểu tượng. */
export function MessageButton({ accountId, name, compact = false }: { accountId: number; name?: string; compact?: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const chatDock = useChatDock();
  const [, setLocation] = useLocation();
  const open = useMutation(trpc.chat.direct.mutationOptions({
    onSuccess: result => (chatDock.available ? openChat(result.conversationId) : setLocation(communityChatHref(result.conversationId))),
    onError: error => toast.error(errorMessage(error, t)),
  }));
  return (
    <PendingButton
      type="button"
      variant="secondary"
      size={compact ? "sm" : "md"}
      aria-label={compact && name ? t("chat.action.messageName", { name }) : undefined}
      pending={open.isPending}
      onClick={() => open.mutate({ accountId })}
    >
      <MessageCircle aria-hidden="true" />
      {compact ? null : t("chat.action.message")}
    </PendingButton>
  );
}

/** Tab Trò chuyện trên trang nhóm. */
export function GroupChat({ groupId, live }: { groupId: number; live: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const conversation = useQuery(trpc.chat.group.queryOptions({ groupId }, { staleTime: Infinity, retry: false }));
  if (conversation.isError) {
    return <StatusFeedback tone="danger" onRetry={() => void conversation.refetch()}>{errorMessage(conversation.error, t)}</StatusFeedback>;
  }
  if (!conversation.data) return <LoadingState title={t("community.loading")} />;
  return <ChatThread conversationId={conversation.data.conversationId} live={live} embedded />;
}
