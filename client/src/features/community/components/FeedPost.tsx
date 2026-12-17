import { useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import type { FeedAchievement } from "@shared/feed";
import { FEED_COMMENT_MAX } from "@shared/feed";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Input } from "@/components/ui/FormControls";
import { Flag, Flame, Heart, Medal, MessageCircle, MoreHorizontal, Send, Trash2, Trophy } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/StudioButtons";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { feedAchievementParts, feedRelativeTime } from "../lib/feedFormat";
import { PersonAvatar } from "./PersonAvatar";
import { ReportDialog, type ReportTargetType } from "./ReportDialog";

type FeedAuthor = { id: number; displayName: string; avatarUrl: string | null };

export type FeedPostView = {
  id: number;
  author: FeedAuthor;
  achievement: FeedAchievement;
  text: string;
  createdAt: Date | string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  mine: boolean;
  /** Mình là tác giả, hoặc chủ nhóm/quản trị viên khi bài nằm trong nhóm. */
  canDelete?: boolean;
};

const ACHIEVEMENT_ICON = { pb: Trophy, competition: Medal, streak: Flame } as const;

function AchievementBlock({ achievement }: { achievement: FeedAchievement }) {
  const { language, t } = useLanguage();
  const parts = feedAchievementParts(achievement, language, t);
  if (!parts || achievement.kind === "text") return null;
  const Icon = ACHIEVEMENT_ICON[achievement.kind];
  return (
    <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-lg text-primary" aria-hidden="true">
        <Icon />
      </span>
      <div className="min-w-0">
        <p className="m-0 text-sm text-ink">{parts.title}</p>
        {parts.value ? <p className="m-0 font-display text-2xl font-bold tabular-nums text-ink">{parts.value}</p> : null}
      </div>
    </div>
  );
}

function ItemMenu({
  id,
  label,
  canDelete,
  canReport,
  onDelete,
  onReport,
}: {
  id: string;
  label: string;
  canDelete: boolean;
  canReport: boolean;
  onDelete: () => void;
  onReport: () => void;
}) {
  const { t } = useLanguage();
  if (!canDelete && !canReport) return null;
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

function PostComments({ postId, signedIn }: { postId: number; signedIn: boolean }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);
  const [reporting, setReporting] = useState<{ id: number; name: string } | null>(null);
  const comments = useInfiniteQuery(trpc.feed.comments.infiniteQueryOptions(
    { postId },
    { getNextPageParam: last => last.nextCursor ?? undefined, staleTime: 15_000 },
  ));
  const refresh = () => queryClient.invalidateQueries(trpc.feed.pathFilter());
  const send = useMutation(trpc.feed.comment.mutationOptions({
    onSuccess: () => {
      setDraft("");
      void refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const remove = useMutation(trpc.feed.deleteComment.mutationOptions({
    onSuccess: () => {
      setDeleting(null);
      toast.success(t("feed.toast.commentDeleted"));
      void refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const rows = comments.data?.pages.flatMap(page => page.comments) ?? [];

  return (
    <div className="mt-3 flex flex-col gap-3">
      {comments.isPending ? <p className="m-0 text-sm text-muted">{t("community.loading")}</p> : null}
      {comments.isError ? <p className="m-0 text-sm text-danger">{errorMessage(comments.error, t)}</p> : null}
      {rows.length ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map(comment => (
            <li key={comment.id} className="flex items-start gap-2.5">
              <Link href={`/community/u/${comment.author.id}`} className="shrink-0 rounded-full">
                <PersonAvatar name={comment.author.displayName} url={comment.author.avatarUrl} className="size-8 text-xs" />
              </Link>
              <div className="min-w-0 flex-1 rounded-xl bg-surface-2 px-3 py-2">
                <div className="flex items-baseline gap-2">
                  <Link href={`/community/u/${comment.author.id}`} className="truncate text-sm font-semibold text-ink hover:underline">
                    {comment.author.displayName}
                  </Link>
                  <span className="shrink-0 text-xs text-muted">{feedRelativeTime(comment.createdAt, language)}</span>
                </div>
                <p className="m-0 whitespace-pre-line break-words text-sm text-ink">{comment.content}</p>
              </div>
              {signedIn ? (
                <ItemMenu
                  id={`feed-comment-${comment.id}`}
                  label={t("feed.action.commentMenu", { name: comment.author.displayName })}
                  canDelete={comment.canDelete}
                  canReport={!comment.mine}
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
      {signedIn ? (
        <form
          className="flex items-center gap-2"
          onSubmit={event => {
            event.preventDefault();
            const content = draft.trim();
            if (content) send.mutate({ postId, content });
          }}
        >
          <Input
            aria-label={t("feed.comments.placeholder")}
            placeholder={t("feed.comments.placeholder")}
            maxLength={FEED_COMMENT_MAX}
            value={draft}
            onChange={event => setDraft(event.target.value)}
            disabled={send.isPending}
          />
          <IconButton
            type="submit"
            label={t("feed.comments.send")}
            icon={<Send className="text-base" aria-hidden="true" />}
            className="size-10 shrink-0 bg-primary text-on-primary hover:bg-primary-hover"
            disabled={send.isPending || !draft.trim()}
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

export function FeedPost({ post, signedIn }: { post: FeedPostView; signedIn: boolean }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [liked, setLiked] = useState(post.likedByMe);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [showComments, setShowComments] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reporting, setReporting] = useState<ReportTargetType | null>(null);
  const name = post.author.displayName;

  const like = useMutation(trpc.feed.like.mutationOptions({
    onMutate: next => {
      setLiked(next.liked);
      setLikeCount(count => Math.max(0, count + (next.liked ? 1 : -1)));
    },
    onSuccess: result => {
      setLiked(result.liked);
      setLikeCount(result.likeCount);
    },
    onError: (error, next) => {
      setLiked(!next.liked);
      setLikeCount(count => Math.max(0, count + (next.liked ? -1 : 1)));
      toast.error(errorMessage(error, t));
    },
  }));
  const remove = useMutation(trpc.feed.delete.mutationOptions({
    onSuccess: () => {
      setConfirmDelete(false);
      toast.success(t("feed.toast.postDeleted"));
      void queryClient.invalidateQueries(trpc.feed.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));

  return (
    <article className="rounded-card bg-surface p-4 sm:p-5" aria-labelledby={`feed-post-${post.id}-author`}>
      <header className="flex items-center gap-3">
        <Link href={`/community/u/${post.author.id}`} className="shrink-0 rounded-full">
          <PersonAvatar name={name} url={post.author.avatarUrl} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            id={`feed-post-${post.id}-author`}
            href={`/community/u/${post.author.id}`}
            className="block truncate text-sm font-semibold text-ink hover:underline"
          >
            {name}
          </Link>
          <time className="text-xs text-muted" dateTime={new Date(post.createdAt).toISOString()}>
            {feedRelativeTime(post.createdAt, language)}
          </time>
        </div>
        {signedIn ? (
          <ItemMenu
            id={`feed-post-${post.id}`}
            label={t("feed.action.postMenu", { name })}
            canDelete={post.canDelete ?? post.mine}
            canReport={!post.mine}
            onDelete={() => setConfirmDelete(true)}
            onReport={() => setReporting("post")}
          />
        ) : null}
      </header>

      <div className="mt-3 flex flex-col gap-3">
        <AchievementBlock achievement={post.achievement} />
        {post.text ? <p className="m-0 whitespace-pre-line break-words text-sm text-ink">{post.text}</p> : null}
      </div>

      <div className="mt-3 flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={liked}
          className={cn(liked && "text-danger hover:text-danger")}
          onClick={() => (signedIn ? like.mutate({ postId: post.id, liked: !liked }) : requestSignIn())}
        >
          <Heart className={cn("text-base", liked && "fill-current")} aria-hidden="true" />
          {t("feed.action.like")}
          {likeCount ? <span className="tabular-nums">{likeCount}</span> : null}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={showComments}
          onClick={() => setShowComments(open => !open)}
        >
          <MessageCircle className="text-base" aria-hidden="true" />
          {t("feed.action.comment")}
          {post.commentCount ? <span className="tabular-nums">{post.commentCount}</span> : null}
        </Button>
      </div>

      {showComments ? <PostComments postId={post.id} signedIn={signedIn} /> : null}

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
    </article>
  );
}
