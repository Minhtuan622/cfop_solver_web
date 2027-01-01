import { publicOrigin } from "@/lib/nativeApp";
import { useRef, useState, type PointerEvent } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import type { FeedAchievement, FeedMention, FeedReaction, FeedReactionCounts } from "@shared/feed";
import { FEED_COMMENT_MAX, FEED_TEXT_MAX, splitFeedText, splitMentions } from "@shared/feed";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Bookmark, BookmarkCheck, EyeOff, Flag, Flame, Heart, Link2, Medal, MessageCircle, MoreHorizontal, Pencil, Pin, PinOff, Repost, Send, Share, Share2, Trash2, Trophy, UsersRound } from "@/components/ui/Icon";
import { PendingButton, StatusFeedback } from "@/components/ui/StudioUI";
import { OfflineNotice, StaleNote } from "@/components/ui/StudioFeedback";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { IconButton } from "@/components/ui/StudioButtons";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage, isStale, mustHide } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { useSendOnce } from "@/lib/useSendOnce";
import { cn } from "@/lib/utils";
import { feedAchievementParts, feedRelativeTime } from "../lib/feedFormat";
import { MentionSuggestions, MentionText, useMentionDraft } from "./FeedMentions";
import { TagSuggestions, usePostDraft } from "./FeedTags";
import { FeedImageGallery, FeedImagePicker, draftFromExisting, draftPayload, type DraftImage, type FeedImageView } from "./FeedImages";
import { FeedPollBlock, type FeedPollView } from "./FeedPoll";
import { ReactionButton, ReactionSummary, useReactPost } from "./FeedReactions";
import { FeedSolveCard } from "./FeedSolve";
import { SolveReplies } from "./SolveReplies";
import { isImeKey } from "@/lib/imeKey";
import { PersonAvatar } from "./PersonAvatar";
import { ReportDialog, type ReportTargetType } from "./ReportDialog";
import { ChatTargetDialog, type ChatTarget } from "./Chat";

export function communityPostHref(postId: number) {
  return `/community/p/${postId}`;
}

export function communityTagHref(tag: string) {
  return `/community/tag/${encodeURIComponent(tag)}`;
}

/** Lời nhắn của bài: tên được nhắc dẫn tới trang của người đó, hashtag dẫn tới trang hashtag, địa chỉ web mở tab mới. */
export function FeedText({ text, mentions = [] }: { text: string; mentions?: readonly FeedMention[] }) {
  if (mentions.length)
    return (
      <>
        {splitMentions(text, mentions).map((part, index) =>
          "mention" in part ? (
            <Link key={index} href={`/community/u/${part.mention.id}`} className="font-semibold text-primary hover:underline">
              {part.text}
            </Link>
          ) : (
            <FeedText key={index} text={part.text} />
          ),
        )}
      </>
    );
  return (
    <>
      {splitFeedText(text).map((part, index) =>
        "tag" in part ? (
          <Link key={index} href={communityTagHref(part.tag)} className="font-semibold text-primary hover:underline">
            {part.text}
          </Link>
        ) : "url" in part ? (
          <a key={index} href={part.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all text-primary underline underline-offset-2">
            {part.text}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}

type FeedAuthor = { id: number; displayName: string; avatarUrl: string | null };

export type FeedPostView = {
  id: number;
  author: FeedAuthor;
  achievement: FeedAchievement;
  text: string;
  images?: FeedImageView[];
  createdAt: Date | string;
  editedAt?: Date | string | null;
  likeCount: number;
  /** Số người thả từng cảm xúc; bản cũ chỉ có likeCount. */
  reactions?: FeedReactionCounts;
  myReaction?: FeedReaction | null;
  commentCount: number;
  likedByMe: boolean;
  poll?: FeedPollView | null;
  mine: boolean;
  /** Chỉ tác giả sửa được bài. */
  canEdit?: boolean;
  /** Mình là tác giả, hoặc chủ nhóm/quản trị viên khi bài nằm trong nhóm. */
  canDelete?: boolean;
  /** Mình đã lưu bài này để xem sau. */
  saved?: boolean;
  /** Bài của mình trên trang cá nhân, ghim lên đầu được. */
  canPin?: boolean;
  /** Bài đang ghim, hiện ở đầu trang cá nhân. */
  pinned?: boolean;
  /** Người được nhắc tên trong lời nhắn. */
  mentions?: FeedMention[];
  /** Chia sẻ lại lên trang cá nhân được (bài trên trang cá nhân của tài khoản công khai). */
  canShare?: boolean;
  /** Bài gốc của bài chia sẻ lại; null khi bài gốc không còn hay người xem không xem được. */
  shared?: FeedPostView | null;
  /** Số lượt "Giải cùng" đã gửi dưới bài lần giải. */
  solveReplies?: number;
  /** Nhóm của bài; null hay bỏ trống là bài trên trang cá nhân. */
  group?: { id: number; name: string } | null;
};

const ACHIEVEMENT_ICON = { pb: Trophy, competition: Medal, streak: Flame } as const;

function AchievementBlock({ achievement, replyTo }: { achievement: FeedAchievement; replyTo?: number }) {
  const { language, t } = useLanguage();
  if (achievement.kind === "solve") return <FeedSolveCard solve={achievement} replyTo={replyTo} />;
  const parts = feedAchievementParts(achievement, language, t);
  if (!parts || achievement.kind === "text" || achievement.kind === "share") return null;
  const Icon = ACHIEVEMENT_ICON[achievement.kind];
  // Dải bốn màu bên trái là bốn bước CFOP (Cross, F2L, OLL, PLL), dấu riêng của thành tích trên bảng tin.
  return (
    <div className="flex items-stretch gap-3 rounded-xl bg-surface-2 p-3">
      <span aria-hidden="true" className="flex w-1.5 shrink-0 flex-col overflow-hidden rounded-full">
        <span className="flex-1 bg-phase-cross" />
        <span className="flex-1 bg-phase-f2l" />
        <span className="flex-1 bg-phase-oll" />
        <span className="flex-1 bg-phase-pll" />
      </span>
      <div className="min-w-0 py-0.5">
        <p className="m-0 flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Icon className="shrink-0 text-sm" aria-hidden="true" />
          <span className="min-w-0">{parts.title}</span>
        </p>
        {parts.records ? (
          <dl className="m-0 mt-1.5 flex flex-wrap gap-x-6 gap-y-2">
            {parts.records.map(item => (
              <div key={item.label} className="flex flex-col-reverse">
                <dt className="text-xs text-muted">{item.label}</dt>
                <dd className="m-0 font-display text-2xl font-bold tabular-nums leading-tight text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : parts.value ? <p className="m-0 mt-0.5 font-display text-3xl font-bold tabular-nums leading-none text-ink">{parts.value}</p> : null}
      </div>
    </div>
  );
}

type PostActions = {
  saved: boolean;
  onToggleSave: () => void;
  onCopyLink: () => void;
  /** Gửi vào tin nhắn; bài trên bảng tin đã có nút riêng ở hàng dưới nên không cần trong menu. */
  onShare?: () => void;
  /** Chia sẻ lại lên trang cá nhân; không có ở bài trong nhóm hay bài của tài khoản riêng tư. */
  onRepost?: () => void;
  /** Chỉ có khi máy hỗ trợ bảng chia sẻ của hệ điều hành (điện thoại). */
  onSystemShare?: () => void;
  /** Không có ở bài của chính mình. */
  onHide?: () => void;
  /** Chỉ có ở bài của mình trên trang cá nhân. */
  pin?: { pinned: boolean; onToggle: () => void };
};

export function ItemMenu({
  id,
  label,
  canEdit = false,
  canDelete,
  canReport,
  onEdit,
  onDelete,
  onReport,
  post,
}: {
  id: string;
  label: string;
  canEdit?: boolean;
  canDelete: boolean;
  canReport: boolean;
  onEdit?: () => void;
  onDelete: () => void;
  onReport: () => void;
  /** Có ở bài viết (không có ở bình luận): lưu bài, chép đường dẫn, gửi vào tin nhắn. */
  post?: PostActions;
}) {
  const { t } = useLanguage();
  if (!canEdit && !canDelete && !canReport && !post) return null;
  return (
    <Dropdown
      id={id}
      label={label}
      variant="nav"
      showChevron={false}
      openOnHover={false}
      buttonClassName="size-8 shrink-0 px-0 py-0 coarse:size-11"
      button={<MoreHorizontal className="text-base" aria-hidden="true" />}
    >
      {post ? (
        <>
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={post.onToggleSave}>
            {post.saved ? <BookmarkCheck className="text-base" aria-hidden="true" /> : <Bookmark className="text-base" aria-hidden="true" />}
            {t(post.saved ? "feed.action.unsave" : "feed.action.savePost")}
          </DropdownItem>
          {post.onRepost ? (
            <DropdownItem className={MENU_ITEM_CLASS} onSelect={post.onRepost}>
              <Repost className="text-base" aria-hidden="true" />
              {t("feed.action.repost")}
            </DropdownItem>
          ) : null}
          {post.onShare ? (
            <DropdownItem className={MENU_ITEM_CLASS} onSelect={post.onShare}>
              <Share2 className="text-base" aria-hidden="true" />
              {t("feed.action.shareToChat")}
            </DropdownItem>
          ) : null}
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={post.onCopyLink}>
            <Link2 className="text-base" aria-hidden="true" />
            {t("feed.action.copyLink")}
          </DropdownItem>
          {post.pin ? (
            <DropdownItem className={MENU_ITEM_CLASS} onSelect={post.pin.onToggle}>
              {post.pin.pinned ? <PinOff className="text-base" aria-hidden="true" /> : <Pin className="text-base" aria-hidden="true" />}
              {t(post.pin.pinned ? "feed.action.unpin" : "feed.action.pin")}
            </DropdownItem>
          ) : null}
          {post.onSystemShare ? (
            <DropdownItem className={MENU_ITEM_CLASS} onSelect={post.onSystemShare}>
              <Share className="text-base" aria-hidden="true" />
              {t("feed.action.systemShare")}
            </DropdownItem>
          ) : null}
          {post.onHide ? (
            <DropdownItem className={MENU_ITEM_CLASS} onSelect={post.onHide}>
              <EyeOff className="text-base" aria-hidden="true" />
              {t("feed.action.hide")}
            </DropdownItem>
          ) : null}
        </>
      ) : null}
      {canEdit && onEdit ? (
        <DropdownItem className={MENU_ITEM_CLASS} onSelect={onEdit}>
          <Pencil className="text-base" aria-hidden="true" />
          {t("feed.action.edit")}
        </DropdownItem>
      ) : null}
      {canDelete ? (
        <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={onDelete}>
          <Trash2 className="text-base" aria-hidden="true" />
          {t("feed.action.delete")}
        </DropdownItem>
      ) : null}
      {canReport ? (
        <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={onReport}>
          <Flag className="text-base" aria-hidden="true" />
          {t("community.action.report")}
        </DropdownItem>
      ) : null}
    </Dropdown>
  );
}

/** Thời gian đăng, kèm "đã sửa" khi tác giả đã sửa. */
function PostedTime({ at, editedAt, className }: { at: Date | string; editedAt?: Date | string | null; className?: string }) {
  const { language, t } = useLanguage();
  return (
    <span className={cn("text-xs text-muted", className)}>
      <time dateTime={new Date(at).toISOString()}>{feedRelativeTime(at, language)}</time>
      {editedAt ? (
        <span title={new Date(editedAt).toLocaleString(language === "en" ? "en-GB" : "vi-VN")}>{` · ${t("feed.edited")}`}</span>
      ) : null}
    </span>
  );
}

/** Sửa một bình luận ngay tại chỗ. */
function CommentEditor({ commentId, initial, mentions, onDone }: { commentId: number; initial: string; mentions: readonly FeedMention[]; onDone: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const draft = useMentionDraft(initial, mentions);
  const value = draft.value;
  const save = useMutation(trpc.feed.editComment.mutationOptions({
    onSuccess: () => {
      onDone();
      void queryClient.invalidateQueries(trpc.feed.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  return (
    <form
      className="mt-1 flex flex-col gap-2"
      onSubmit={event => {
        event.preventDefault();
        const content = value.trim();
        if (content) save.mutate({ commentId, content, mentions: draft.mentionIds() });
      }}
      onKeyDown={event => { if (event.key === "Escape" && !event.defaultPrevented) onDone(); }}
    >
      {/* Ô nhiều dòng để thấy cả bình luận khi sửa; Enter lưu, Shift+Enter xuống dòng như ô chat. */}
      <div className="relative">
      <MentionSuggestions draft={draft} id={`feed-comment-${commentId}-mentions`} />
      <Textarea
        ref={element => { draft.ref.current = element; }}
        aria-label={t("feed.comments.editLabel")}
        maxLength={FEED_COMMENT_MAX}
        {...draft.fieldProps}
        rows={2}
        autoFocus
        onFocus={event => event.currentTarget.setSelectionRange(event.currentTarget.value.length, event.currentTarget.value.length)}
        onKeyDown={event => {
          if (draft.handleKey(event)) return;
          if (event.key === "Enter" && !event.shiftKey && !isImeKey(event)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        disabled={save.isPending}
        className="min-h-16 !resize-none"
      />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={save.isPending}>{t("common.cancel")}</Button>
        <PendingButton type="submit" variant="primary" size="sm" pending={save.isPending} disabled={!value.trim()}>
          {t("feed.action.save")}
        </PendingButton>
      </div>
    </form>
  );
}

/** Sửa lời nhắn và ảnh của bài ngay tại chỗ. */
function PostEditor({ post, onDone }: { post: FeedPostView; onDone: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const draft = usePostDraft(post.text, post.mentions ?? []);
  const text = draft.text;
  const [images, setImages] = useState<DraftImage[]>(() => draftFromExisting(post.images ?? []));
  const save = useMutation(trpc.feed.edit.mutationOptions({
    onSuccess: () => {
      onDone();
      toast.success(t("feed.toast.postEdited"));
      void queryClient.invalidateQueries(trpc.feed.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  // Bài thành tích đã có thành tích nên được để trống lời nhắn.
  const empty = !text.trim() && !images.length && post.achievement.kind === "text";
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={event => {
        event.preventDefault();
        if (!empty) save.mutate({ postId: post.id, text: text.trim(), ...draftPayload(images), mentions: draft.mention.mentionIds() });
      }}
    >
      <div className="relative">
        <Textarea
          id={`feed-post-${post.id}-edit`}
          aria-label={t("feed.composer.editLabel")}
          rows={3}
          maxLength={FEED_TEXT_MAX}
          autoFocus
          {...draft.fieldProps}
          disabled={save.isPending}
        />
        <TagSuggestions draft={draft.tags} id={`feed-post-${post.id}-edit-tags`} />
        <MentionSuggestions draft={draft.mention} id={`feed-post-${post.id}-edit-mentions`} />
      </div>
      <FeedImagePicker
        id={`feed-post-${post.id}-edit-images`}
        images={images}
        onChange={setImages}
        disabled={save.isPending}
        actions={
          <>
            <Button type="button" variant="ghost" size="md" onClick={onDone} disabled={save.isPending}>{t("common.cancel")}</Button>
            <PendingButton type="submit" variant="primary" size="md" pending={save.isPending} disabled={empty}>
              {t("feed.action.save")}
            </PendingButton>
          </>
        }
      />
    </form>
  );
}

type CommentRow = { id: number; parentId: number | null };

/**
 * Xếp bình luận để hiện: mỗi bình luận gốc theo sau là các câu trả lời của nó. Câu trả lời mà bình luận gốc
 * chưa tải tới (ở trang sau) hay đã bị xoá thì đứng riêng như một bình luận gốc, để không mất chữ.
 */
export function orderComments<T extends CommentRow>(rows: readonly T[]): { comment: T; reply: boolean }[] {
  const ids = new Set(rows.map(row => row.id));
  const replies = new Map<number, T[]>();
  for (const row of rows) {
    if (row.parentId !== null && ids.has(row.parentId)) replies.set(row.parentId, [...(replies.get(row.parentId) ?? []), row]);
  }
  const out: { comment: T; reply: boolean }[] = [];
  for (const row of rows) {
    if (row.parentId !== null && ids.has(row.parentId)) continue;
    out.push({ comment: row, reply: false });
    for (const child of replies.get(row.id) ?? []) out.push({ comment: child, reply: true });
  }
  return out;
}

/** Nút thích một bình luận, kèm số lượt thích. */
function CommentLikeButton({ commentId, liked, count, signedIn }: { commentId: number; liked: boolean; count: number; signedIn: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [state, setState] = useState({ liked, count });
  const like = useMutation(trpc.feed.likeComment.mutationOptions({
    onMutate: input => setState(previous => ({ liked: input.liked, count: Math.max(0, previous.count + (input.liked ? 1 : -1)) })),
    onSuccess: result => setState({ liked: result.liked, count: result.likeCount }),
    onError: (error, input) => {
      setState(previous => ({ liked: !input.liked, count: Math.max(0, previous.count + (input.liked ? -1 : 1)) }));
      toast.error(errorMessage(error, t));
    },
  }));
  return (
    <button
      type="button"
      aria-pressed={state.liked}
      className={cn("inline-flex min-h-8 items-center gap-1 rounded-full px-1 text-xs font-semibold transition-colors hover:text-ink coarse:min-h-11", state.liked ? "text-primary" : "text-muted")}
      disabled={like.isPending}
      onClick={() => (signedIn ? like.mutate({ commentId, liked: !state.liked }) : requestSignIn())}
    >
      {t(state.liked ? "feed.comments.liked" : "feed.comments.like")}
      {state.count > 0 ? (
        <span className="ml-1 inline-flex items-center gap-0.5 font-normal text-muted" aria-label={t("feed.comments.likeCount", { count: state.count })}>
          <span className="font-emoji" aria-hidden="true">❤️</span>
          <span aria-hidden="true">{state.count}</span>
        </span>
      ) : null}
    </button>
  );
}

function PostComments({ postId, signedIn }: { postId: number; signedIn: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const draft = useMentionDraft();
  const [replying, setReplying] = useState<{ rootId: number; name: string } | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [reporting, setReporting] = useState<{ id: number; name: string } | null>(null);
  const comments = useInfiniteQuery(trpc.feed.comments.infiniteQueryOptions(
    { postId },
    { getNextPageParam: last => last.nextCursor ?? undefined, staleTime: 15_000 },
  ));
  const refresh = () => queryClient.invalidateQueries(trpc.feed.pathFilter());
  const send = useMutation(trpc.feed.comment.mutationOptions({
    onSuccess: () => {
      draft.reset();
      setReplying(null);
      void refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const sendOnce = useSendOnce(send);
  const remove = useMutation(trpc.feed.deleteComment.mutationOptions({
    onSuccess: () => {
      setDeleting(null);
      toast.success(t("feed.toast.commentDeleted"));
      void refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const rows = comments.data?.pages.flatMap(page => page.comments) ?? [];
  const startReply = (comment: (typeof rows)[number]) => {
    setReplying({ rootId: comment.parentId ?? comment.id, name: comment.author.displayName });
    // Trả lời người khác thì nhắc tên sẵn để họ được báo; trả lời chính mình thì để trống.
    if (!comment.mine) draft.load(`@${comment.author.displayName} `, [{ id: comment.author.id, name: comment.author.displayName }]);
    requestAnimationFrame(() => {
      const field = draft.ref.current;
      if (!field) return;
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    });
  };

  return (
    <div className="mt-3 flex flex-col gap-3">
      {comments.isPending ? comments.isPaused ? <OfflineNotice /> : <p className="m-0 text-sm text-muted">{t("community.loading")}</p> : null}
      {mustHide(comments) ? (
        <StatusFeedback tone="danger" onRetry={() => void comments.refetch()}>{errorMessage(comments.error, t)}</StatusFeedback>
      ) : isStale(comments) ? (
        <StaleNote onRetry={() => void (comments.isFetchNextPageError ? comments.fetchNextPage() : comments.refetch())} />
      ) : null}
      {rows.length && !mustHide(comments) ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {orderComments(rows).map(({ comment, reply }) => (
            <li key={comment.id} className={cn("flex items-start gap-2.5", reply && "pl-10")}>
              <Link href={`/community/u/${comment.author.id}`} aria-label={t("feed.author.profile", { name: comment.author.displayName })} className={cn("shrink-0 rounded-full", reply ? "coarse:-m-2 coarse:p-2" : "coarse:-m-1.5 coarse:p-1.5")}>
                <PersonAvatar name={comment.author.displayName} url={comment.author.avatarUrl} className={reply ? "size-7 text-[0.65rem]" : "size-8 text-xs"} />
              </Link>
              <div className="min-w-0 flex-1">
              <div className="rounded-xl bg-surface-2 px-3 py-2">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <Link href={`/community/u/${comment.author.id}`} className="max-w-full truncate text-sm font-semibold text-ink hover:underline">
                    {comment.author.displayName}
                  </Link>
                  <PostedTime at={comment.createdAt} editedAt={comment.editedAt} />
                </div>
                {comment.solve ? <div className="mt-1"><FeedSolveCard solve={comment.solve} compact /></div> : null}
                {editing === comment.id ? (
                  <CommentEditor commentId={comment.id} initial={comment.content} mentions={comment.mentions} onDone={() => setEditing(null)} />
                ) : comment.content ? (
                  <p className="m-0 whitespace-pre-line break-words text-sm text-ink"><MentionText text={comment.content} mentions={comment.mentions} /></p>
                ) : null}
              </div>
              {editing !== comment.id ? (
                <div className="flex items-center gap-2 px-2">
                  <CommentLikeButton commentId={comment.id} liked={comment.likedByMe} count={comment.likeCount} signedIn={signedIn} />
                  {signedIn ? (
                    <button
                      type="button"
                      className="inline-flex min-h-8 items-center rounded-full px-1 text-xs font-semibold text-muted transition-colors hover:text-ink coarse:min-h-11"
                      onClick={() => startReply(comment)}
                    >
                      {t("feed.comments.reply")}
                    </button>
                  ) : null}
                </div>
              ) : null}
              </div>
              {signedIn && editing !== comment.id ? (
                <ItemMenu
                  id={`feed-comment-${comment.id}`}
                  label={t("feed.action.commentMenu", { name: comment.author.displayName })}
                  canEdit={comment.canEdit}
                  canDelete={comment.canDelete}
                  canReport={!comment.mine}
                  onEdit={() => setEditing(comment.id)}
                  onDelete={() => setDeleting(comment.id)}
                  onReport={() => setReporting({ id: comment.id, name: comment.author.displayName })}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : comments.isSuccess ? (
        <p className="m-0 text-sm text-muted">{t("feed.comments.empty")}</p>
      ) : null}
      {comments.hasNextPage ? (
        <Button type="button" variant="link" size="plain" className="self-start text-sm" onClick={() => void comments.fetchNextPage()}>
          {t("feed.comments.more")}
        </Button>
      ) : null}
      {signedIn && replying ? (
        <p className="m-0 flex items-center gap-2 text-xs text-muted">
          <span className="min-w-0 truncate">{t("feed.comments.replyingTo", { name: replying.name })}</span>
          <Button
            type="button"
            variant="link"
            size="plain"
            className="text-xs"
            onClick={() => {
              setReplying(null);
              draft.reset();
            }}
          >
            {t("common.cancel")}
          </Button>
        </p>
      ) : null}
      {signedIn ? (
        <form
          className="flex items-center gap-2"
          onSubmit={event => {
            event.preventDefault();
            const content = draft.value.trim();
            if (content) sendOnce({ postId, content, mentions: draft.mentionIds(), parentId: replying?.rootId ?? null });
          }}
        >
          <div className="relative min-w-0 flex-1">
            <MentionSuggestions draft={draft} id={`feed-post-${postId}-mentions`} />
            <Input
              ref={element => { draft.ref.current = element; }}
              aria-label={t("feed.comments.placeholder")}
              placeholder={t("feed.comments.mentionPlaceholder")}
              maxLength={FEED_COMMENT_MAX}
              {...draft.fieldProps}
              onKeyDown={event => { draft.handleKey(event); }}
              disabled={send.isPending}
            />
          </div>
          <IconButton
            type="submit"
            label={t("feed.comments.send")}
            icon={<Send className="text-base" aria-hidden="true" />}
            className="size-10 shrink-0 bg-primary text-on-primary hover:bg-primary-hover"
            disabled={send.isPending || !draft.value.trim()}
          />
        </form>
      ) : (
        <Button type="button" variant="link" size="plain" className="self-start text-sm" onClick={requestSignIn}>
          {t("feed.signInToComment")}
        </Button>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={t("feed.confirm.deleteCommentTitle")}
        description={t("feed.confirm.deleteCommentDetail")}
        confirmLabel={t("feed.action.delete")}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => { if (deleting !== null) remove.mutate({ commentId: deleting }); }}
        onClose={() => setDeleting(null)}
      />
      {reporting ? (
        <ReportDialog open targetType="comment" targetId={reporting.id} name={reporting.name} onClose={() => setReporting(null)} />
      ) : null}
    </div>
  );
}

/** Bài gốc nằm trong bài chia sẻ lại: tác giả, giờ đăng (mở trang riêng của bài), lời nhắn, thành tích và ảnh. */
export function SharedPostCard({ post, signedIn }: { post: FeedPostView | null; signedIn: boolean }) {
  const { t } = useLanguage();
  if (!post) return <p className="m-0 rounded-xl bg-surface-2 p-3 text-sm text-muted">{t("feed.share.gone")}</p>;
  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-surface-2 p-3 sm:p-4">
      {/* Tên giữ ít nhất một khoảng đọc được; chữ lớn thì giờ đăng xuống dòng. */}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2">
        <Link href={`/community/u/${post.author.id}`} aria-label={t("feed.author.profile", { name: post.author.displayName })} className="flex shrink-0 rounded-full coarse:-m-2 coarse:p-2">
          <PersonAvatar name={post.author.displayName} url={post.author.avatarUrl} size="xs" />
        </Link>
        <Link href={`/community/u/${post.author.id}`} className="min-w-0 max-w-[calc(100%-2.75rem)] truncate text-sm font-semibold text-ink hover:underline">
          {post.author.displayName}
        </Link>
        <Link href={communityPostHref(post.id)} className="min-w-0 max-w-full hover:underline">
          <PostedTime at={post.createdAt} editedAt={post.editedAt} />
        </Link>
      </div>
      <AchievementBlock achievement={post.achievement} />
      {post.text ? <p className="m-0 whitespace-pre-line break-words text-sm text-ink"><FeedText text={post.text} mentions={post.mentions} /></p> : null}
      {post.poll ? <FeedPollBlock postId={post.id} poll={post.poll} signedIn={signedIn} /> : null}
      <FeedImageGallery images={post.images ?? []} author={post.author.displayName} />
    </div>
  );
}

/** Chia sẻ lại một bài lên trang của mình, kèm vài dòng (nhắc tên và hashtag được). */
function RepostDialog({ post, onClose }: { post: FeedPostView; onClose: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const draft = usePostDraft();
  // Chia sẻ một bài chia sẻ thì xem trước bài gốc, vì bài mới cũng gắn với bài gốc.
  const original = post.achievement.kind === "share" ? post.shared ?? null : post;
  const share = useMutation(trpc.feed.share.mutationOptions({
    onSuccess: () => {
      toast.success(t("feed.toast.reposted"));
      void queryClient.invalidateQueries(trpc.feed.pathFilter());
      onClose();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const shareOnce = useSendOnce(share);
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("feed.repost.title")}</DialogTitle>
          <DialogDescription>{t("feed.repost.detail")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={event => {
            event.preventDefault();
            shareOnce({ postId: post.id, text: draft.text.trim(), mentions: draft.mention.mentionIds() });
          }}
        >
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-2 sm:px-6">
            <div className="relative">
              <Textarea
                id={`feed-post-${post.id}-repost`}
                aria-label={t("feed.repost.label")}
                placeholder={t("feed.repost.placeholder")}
                rows={2}
                maxLength={FEED_TEXT_MAX}
                autoFocus
                {...draft.fieldProps}
                disabled={share.isPending}
              />
              <TagSuggestions draft={draft.tags} id={`feed-post-${post.id}-repost-tags`} />
              <MentionSuggestions draft={draft.mention} id={`feed-post-${post.id}-repost-mentions`} />
            </div>
            <SharedPostCard post={original} signedIn />
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={share.isPending}>{t("common.cancel")}</Button>
            <PendingButton type="submit" variant="primary" size="md" pending={share.isPending}>
              {t("feed.repost.submit")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FeedPost({
  post,
  signedIn,
  openComments = false,
  hideGroup = false,
}: {
  post: FeedPostView;
  signedIn: boolean;
  openComments?: boolean;
  /** Đang ở chính trang nhóm thì không cần ghi bài thuộc nhóm nào. */
  hideGroup?: boolean;
}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [reaction, setReaction] = useState(() => ({
    myReaction: post.myReaction ?? (post.likedByMe ? ("like" as const) : null),
    counts: post.reactions ?? { like: post.likeCount, haha: 0, wow: 0 },
  }));
  const react = useReactPost(post.id, signedIn, reaction, setReaction);
  // Chạm hai lần vào bài trên màn hình cảm ứng là thả tim (chỉ thêm, không bỏ); nút, liên kết và ảnh giữ việc của chúng.
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const [burst, setBurst] = useState(0);
  const onTap = (event: PointerEvent<HTMLDivElement>) => {
    if (!signedIn || editing || event.pointerType !== "touch") return;
    if ((event.target as HTMLElement).closest("a,button,input,textarea,select,label,video,[role=button],[role=dialog]")) return;
    const previous = lastTap.current;
    const at = event.timeStamp;
    if (previous && at - previous.at < 300 && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 32) {
      lastTap.current = null;
      window.getSelection()?.removeAllRanges();
      if (!reaction.myReaction) react("like");
      setBurst(at);
    } else lastTap.current = { at, x: event.clientX, y: event.clientY };
  };
  const [showComments, setShowComments] = useState(openComments);
  const [commentsOpened, setCommentsOpened] = useState(openComments);
  const [saved, setSaved] = useState(post.saved ?? false);
  const [sharing, setSharing] = useState(false);
  const [reposting, setReposting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState<ReportTargetType | null>(null);
  const name = post.author.displayName;

  const save = useMutation(trpc.feed.save.mutationOptions({
    onMutate: input => setSaved(input.saved),
    onSuccess: result => {
      toast.success(t(result.saved ? "feed.toast.saved" : "feed.toast.unsaved"));
      void queryClient.invalidateQueries(trpc.feed.saved.pathFilter());
    },
    onError: (error, input) => {
      setSaved(!input.saved);
      toast.error(errorMessage(error, t));
    },
  }));
  const postUrl = () => `${publicOrigin()}${communityPostHref(post.id)}`;
  const copyLink = () => {
    void navigator.clipboard?.writeText(postUrl()).then(
      () => toast.success(t("feed.toast.linkCopied")),
      () => toast.error(t("chat.message.copyFailed")),
    );
  };
  const canSystemShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const systemShare = () => {
    void navigator.share({ title: t("feed.share.systemTitle", { name }), url: postUrl() }).catch(() => {
      // Người dùng đóng bảng chia sẻ thì thôi, không báo lỗi.
    });
  };
  const [hidden, setHidden] = useState(false);
  const pin = useMutation(trpc.feed.pin.mutationOptions({
    onSuccess: result => {
      toast.success(t(result.pinned ? "feed.toast.pinned" : "feed.toast.unpinned"));
      void queryClient.invalidateQueries(trpc.feed.account.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const hide = useMutation(trpc.feed.hide.mutationOptions({
    onMutate: input => setHidden(input.hidden),
    onError: (error, input) => {
      setHidden(!input.hidden);
      toast.error(errorMessage(error, t));
    },
  }));
  const direct = useMutation(trpc.chat.direct.mutationOptions());
  const sendChat = useMutation(trpc.chat.send.mutationOptions());
  const shareTo = async (target: ChatTarget) => {
    const conversationId = "conversationId" in target ? target.conversationId : (await direct.mutateAsync({ accountId: target.accountId })).conversationId;
    return sendChat.mutateAsync({ conversationId, content: postUrl() });
  };

  const remove = useMutation(trpc.feed.delete.mutationOptions({
    onSuccess: () => {
      setConfirmDelete(false);
      toast.success(t("feed.toast.postDeleted"));
      void queryClient.invalidateQueries(trpc.feed.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));

  if (hidden) {
    return (
      <div role="status" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-card bg-surface px-4 py-3 sm:px-5">
        <span className="min-w-0 text-sm text-muted">{t("feed.hidden.notice", { name })}</span>
        <Button
          type="button"
          variant="link"
          size="plain"
          className="text-sm"
          disabled={hide.isPending}
          onClick={() => hide.mutate({ postId: post.id, hidden: false })}
        >
          {t("feed.hidden.undo")}
        </Button>
      </div>
    );
  }

  return (
    <article data-feed-post={post.id} className="rounded-card bg-surface px-4 pb-2 pt-4 sm:px-5" aria-labelledby={`feed-post-${post.id}-author`}>
      <div className="flex gap-3">
        <Link href={`/community/u/${post.author.id}`} aria-label={t("feed.author.profile", { name })} className="shrink-0 self-start rounded-full coarse:-m-0.5 coarse:p-0.5">
          <PersonAvatar name={name} url={post.author.avatarUrl} />
        </Link>
        <div className="min-w-0 flex-1">
          <header className="flex items-start gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-0.5">
              <Link
                id={`feed-post-${post.id}-author`}
                href={`/community/u/${post.author.id}`}
                className="max-w-full truncate text-sm font-semibold text-ink hover:underline"
              >
                {name}
              </Link>
              <PostedTime at={post.createdAt} editedAt={post.editedAt} />
              {post.group && !hideGroup ? (
                <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted">
                  <UsersRound className="shrink-0 text-sm" aria-hidden="true" />
                  <Link href={`/community/g/${post.group.id}`} className="truncate font-medium text-ink hover:underline">
                    {post.group.name}
                  </Link>
                </span>
              ) : null}
              {post.achievement.kind === "share" ? (
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  <Repost className="text-sm" aria-hidden="true" />
                  {t("feed.share.label")}
                </span>
              ) : null}
              {post.pinned ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  <Pin className="text-sm" aria-hidden="true" />
                  {t("feed.pinned")}
                </span>
              ) : null}
            </div>
            {signedIn && !editing ? (
              <ItemMenu
                id={`feed-post-${post.id}`}
                label={t("feed.action.postMenu", { name })}
                canEdit={post.canEdit ?? false}
                canDelete={post.canDelete ?? post.mine}
                canReport={!post.mine}
                onEdit={() => setEditing(true)}
                onDelete={() => setConfirmDelete(true)}
                onReport={() => setReporting("post")}
                post={{
                  saved,
                  onToggleSave: () => save.mutate({ postId: post.id, saved: !saved }),
                  onCopyLink: copyLink,
                  onSystemShare: canSystemShare ? systemShare : undefined,
                  onHide: post.mine || openComments ? undefined : () => hide.mutate({ postId: post.id, hidden: true }),
                  pin: post.canPin ? { pinned: post.pinned ?? false, onToggle: () => pin.mutate({ postId: post.id, pinned: !post.pinned }) } : undefined,
                }}
              />
            ) : null}
          </header>

          <div className="relative mt-1.5 flex touch-manipulation flex-col gap-3" onPointerUp={onTap}>
            {burst ? (
              <span key={burst} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 grid place-items-center motion-reduce:hidden">
                <Heart className="animate-heart-pop fill-current text-7xl text-danger" onAnimationEnd={() => setBurst(0)} />
              </span>
            ) : null}
            {editing ? (
              <PostEditor post={post} onDone={() => setEditing(false)} />
            ) : (
              <>
                {post.text ? <p className="m-0 whitespace-pre-line break-words text-sm text-ink"><FeedText text={post.text} mentions={post.mentions} /></p> : null}
                <AchievementBlock achievement={post.achievement} replyTo={signedIn ? post.id : undefined} />
                {post.achievement.kind === "solve" ? (
                  <SolveReplies postId={post.id} solve={post.achievement} count={post.solveReplies ?? 0} mine={post.mine} signedIn={signedIn} />
                ) : null}
                {post.poll ? <FeedPollBlock postId={post.id} poll={post.poll} signedIn={signedIn} /> : null}
                <FeedImageGallery images={post.images ?? []} author={name} />
                {post.achievement.kind === "share" ? <SharedPostCard post={post.shared ?? null} signedIn={signedIn} /> : null}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Hàng lệnh nằm dưới ảnh đại diện để dùng trọn bề ngang thẻ; hết chỗ thì xuống hàng, không tràn khỏi thẻ. */}
      <div data-post-actions className="mt-1.5 flex flex-wrap items-center gap-0.5 sm:pl-10.5">
        <ReactionButton postId={post.id} myReaction={reaction.myReaction} onChoose={react} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="px-2.5"
          aria-expanded={showComments}
          onClick={() => {
            setCommentsOpened(true);
            setShowComments(open => !open);
          }}
        >
          <MessageCircle className="text-base" aria-hidden="true" />
          <span className="sr-only">{t("feed.action.comment")}</span>
          {post.commentCount ? <span className="tabular-nums">{post.commentCount}</span> : null}
        </Button>
        {signedIn && post.canShare ? (
          <Button type="button" variant="ghost" size="sm" className="px-2.5" onClick={() => setReposting(true)}>
            <Repost className="text-base" aria-hidden="true" />
            <span className="sr-only">{t("feed.action.repost")}</span>
          </Button>
        ) : null}
        {signedIn ? (
          <Button type="button" variant="ghost" size="sm" className="px-2.5" onClick={() => setSharing(true)}>
            <Send className="text-base" aria-hidden="true" />
            <span className="sr-only">{t("feed.action.shareToChat")}</span>
          </Button>
        ) : null}
        <ReactionSummary postId={post.id} counts={reaction.counts} />
      </div>

      {/* Thu bình luận lại vẫn giữ câu đang gõ dở. */}
      {commentsOpened ? <div hidden={!showComments}><PostComments postId={post.id} signedIn={signedIn} /></div> : null}
      {reposting ? <RepostDialog post={post} onClose={() => setReposting(false)} /> : null}

      <ConfirmDialog
        open={confirmDelete}
        title={t("feed.confirm.deletePostTitle")}
        description={t("feed.confirm.deletePostDetail")}
        confirmLabel={t("feed.action.delete")}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => remove.mutate({ postId: post.id })}
        onClose={() => setConfirmDelete(false)}
      />
      {reporting ? (
        <ReportDialog open targetType={reporting} targetId={post.id} name={name} onClose={() => setReporting(null)} />
      ) : null}
      {sharing ? (
        <ChatTargetDialog
          title={t("feed.share.title")}
          detail={t("feed.share.detail", { name })}
          send={shareTo}
          onClose={() => setSharing(false)}
        />
      ) : null}
    </article>
  );
}
