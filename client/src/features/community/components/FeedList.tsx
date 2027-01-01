import { wcaDiscussionTag } from "@shared/wcaDiscussion";
import { caseDiscussionByTag } from "@/features/cfop/lib/caseDiscussion";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { FeedMention, FeedSolveDetails } from "@shared/feed";
import { FEED_TEXT_MAX } from "@shared/feed";
import type { GroupJoinPolicy } from "@shared/groups";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Flame, Heart, MessageCircle, Newspaper } from "@/components/ui/Icon";
import { EmptyState, LoadingState, PendingButton, StatusFeedback } from "@/components/ui/StudioUI";
import { StaleNote } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage, isStale, mustHide } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { focusDestination } from "@/lib/focusDestination";
import { useReadingPosition } from "@/lib/readingPosition";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { communityPostHref, FeedPost } from "./FeedPost";
import { Link } from "wouter";
import { feedAchievementParts } from "../lib/feedFormat";
import { PersonAvatar } from "./PersonAvatar";
import { FeedImagePicker, draftPayload, type DraftImage } from "./FeedImages";
import { PollDraftEditor, PollToggle, pollPayload, pollReady } from "./FeedPoll";
import { SolveDraftPicker, SolveToggle } from "./FeedSolve";
import { readPostDraft, TagSuggestions, TrendingTags, usePostDraft, writePostDraft } from "./FeedTags";
import { MentionSuggestions } from "./FeedMentions";
import { useDebounced } from "./FeedMentions";
import { FriendSuggestions } from "./FriendSuggestions";
import { FeedSkeleton } from "./FeedSkeleton";
import { GUEST_INTERLUDES, TODAY_INTERLUDES } from "./FeedToday";

export type FeedSource =
  | { kind: "home" }
  | { kind: "explore" }
  | { kind: "account"; accountId: number; self?: boolean }
  | { kind: "group"; groupId: number }
  | { kind: "saved" }
  | { kind: "tag"; tag: string }
  | { kind: "search"; query: string };

/** Ô viết bài (lời nhắn và tối đa 4 ảnh), đặt trên đầu bảng tin; có groupId thì đăng vào nhóm đó. */
export function FeedComposer({ groupId, group, topicTag, competitionId }: { groupId?: number; group?: ComposerGroup; topicTag?: string; competitionId?: string } = {}) {
  const trpc = useTRPC();
  const me = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const topic = !groupId && topicTag ? caseDiscussionByTag(topicTag) ?? (competitionId && wcaDiscussionTag(competitionId) === topicTag ? { tag: topicTag } : undefined) : undefined;
  if (topicTag && !topic) return null;
  const draftKey = me.data ? `${me.data.id}:${topic ? `topic:${topic.tag}` : groupId ?? "home"}` : null;
  return draftKey && me.data ? <ComposerForm key={draftKey} groupId={groupId} group={group} draftKey={draftKey} me={me.data} topicTag={topic?.tag} competitionTopic={Boolean(competitionId)} /> : null;
}

/**
 * Ô viết bài thu gọn một dòng (ảnh mình và lời mời viết) như Threads; bấm vào mới mở rộng ra cùng các công cụ
 * thêm ảnh, gắn lần giải và bình chọn, để đầu bảng tin không bị chiếm chỗ.
 */
function ComposerForm({ groupId, group, draftKey, me, topicTag, competitionTopic }: { competitionTopic?: boolean; groupId?: number; group?: ComposerGroup; topicTag?: string; draftKey: string; me: { displayName: string; avatarUrl?: string | null } }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [saved] = useState(() => readPostDraft(draftKey));
  const draft = usePostDraft(saved.text, saved.mentions);
  const text = draft.text;
  const latest = useRef<{ text: string; mentions: FeedMention[] }>(saved);
  // Giữ bài đang viết dở trong máy, lỡ tắt trang hay chuyển tab vẫn còn.
  useEffect(() => {
    latest.current = { text, mentions: draft.mention.mentionList() };
    const timer = window.setTimeout(() => writePostDraft(draftKey, text, draft.mention.mentionList()), 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, text]);
  // Rời trang ngay sau khi gõ thì mấy chữ cuối cũng được giữ.
  useEffect(() => {
    const flush = () => writePostDraft(draftKey, latest.current.text, latest.current.mentions);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [draftKey]);
  const maxLength = FEED_TEXT_MAX - (topicTag ? topicTag.length + 2 : 0);
  const composerId = topicTag ? `feed-composer-${topicTag}` : groupId ? `feed-composer-${groupId}` : "feed-composer";
  const [images, setImages] = useState<DraftImage[]>([]);
  const [poll, setPoll] = useState<string[] | null>(null);
  // undefined: đóng; null: đang mở danh sách để chọn; còn lại là lần giải đã chọn.
  const [solve, setSolve] = useState<FeedSolveDetails | null | undefined>(undefined);
  const [opened, setOpened] = useState(() => Boolean(saved.text));
  const expanded = opened || images.length > 0 || poll !== null || solve !== undefined;
  // Hai lần bấm liền nhau tới trước khi `isPending` kịp đổi, nên khoá thêm bằng ref để không đăng trùng.
  const sending = useRef(false);
  const create = useMutation(trpc.feed.create.mutationOptions({
    onSettled: () => {
      sending.current = false;
    },
    onSuccess: () => {
      setOpened(false);
      // Bài gửi xong lúc đã sang trang khác thì nháp cũng phải mất, kẻo quay lại đăng trùng.
      latest.current = { text: "", mentions: [] };
      writePostDraft(draftKey, "", []);
      draft.reset();
      setImages([]);
      setPoll(null);
      setSolve(undefined);
      toast.success(t("feed.toast.posted"));
      void queryClient.invalidateQueries(trpc.feed.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  // Bình chọn cần câu hỏi ở ô lời nhắn và ít nhất 2 lựa chọn khác nhau.
  const canPost = topicTag ? Boolean(text.trim()) && text.trim().length <= maxLength && !create.isPending : poll ? Boolean(text.trim()) && pollReady(poll) : Boolean(text.trim() || images.length || solve);
  return (
    <form
      className={cn("flex flex-col gap-3 rounded-card bg-surface", expanded ? "p-4 sm:p-5" : "px-4 py-3 sm:px-5")}
      onSubmit={event => {
        event.preventDefault();
        const value = topicTag ? `#${topicTag} ${text.trim()}` : text.trim();
        if (!canPost || create.isPending || sending.current) return;
        sending.current = true;
        create.mutate({ text: value, images: draftPayload(images).images, poll: pollPayload(poll), solve: solve ?? null, groupId: groupId ?? null, mentions: draft.mention.mentionIds() });
      }}
    >
      {topicTag ? <p id={`${composerId}-hint`} className="m-0 break-words text-sm text-muted">{t("feed.case.postHint", { tag: topicTag })}</p> : null}
      <div className="flex items-start gap-3">
        <PersonAvatar name={me.displayName} url={me.avatarUrl ?? null} className="mt-1" />
        <div className="relative min-w-0 flex-1">
          <Textarea
            id={composerId}
            aria-label={t("feed.composer.label")}
            aria-describedby={topicTag ? `${composerId}-hint` : undefined}
            placeholder={t(topicTag ? competitionTopic ? "feed.wcaDiscussion.placeholder" : "feed.case.placeholder" : groupId ? "feed.composer.groupPlaceholder" : "feed.composer.placeholder")}
            rows={expanded ? 3 : 1}
            maxLength={maxLength}
            {...draft.fieldProps}
            onFocus={() => setOpened(true)}
            className={cn("!resize-none", !expanded && "min-h-0 coarse:min-h-11")}
            disabled={create.isPending}
          />
          <TagSuggestions draft={draft.tags} id={`${composerId}-tags`} />
          <MentionSuggestions draft={draft.mention} id={`${composerId}-mentions`} />
        </div>
      </div>
      {expanded ? <ComposerAudience group={group} /> : null}
      {expanded && topicTag ? <div className="flex flex-wrap items-center justify-end gap-2"><span className="text-xs text-muted">{text.length}/{maxLength}</span><PendingButton type="submit" variant="primary" size="md" pending={create.isPending} disabled={!canPost}>{t("feed.composer.submit")}</PendingButton></div> : null}
      {expanded && !topicTag ? (
      <>
      {solve !== undefined ? <SolveDraftPicker value={solve} onChange={setSolve} disabled={create.isPending} /> : null}
      {solve ? (
        <Button
          type="button"
          variant={solve.askFeedback ? "selected" : "secondary"}
          size="sm"
          className="self-start"
          aria-pressed={solve.askFeedback === true}
          disabled={create.isPending}
          onClick={() => setSolve({ ...solve, askFeedback: solve.askFeedback ? undefined : true })}
        >
          {t("feed.reply.askFeedback")}
        </Button>
      ) : null}
      {poll ? (
        <PollDraftEditor id={groupId ? `feed-composer-poll-${groupId}` : "feed-composer-poll"} options={poll} onChange={setPoll} onRemove={() => setPoll(null)} disabled={create.isPending} />
      ) : null}
      <FeedImagePicker
        id={groupId ? `feed-composer-images-${groupId}` : "feed-composer-images"}
        images={images}
        onChange={setImages}
        disabled={create.isPending}
        tools={
          <>
            <SolveToggle active={solve !== undefined} disabled={create.isPending} onToggle={() => setSolve(current => (current === undefined ? null : undefined))} />
            <PollToggle active={poll !== null} disabled={create.isPending} onToggle={() => setPoll(current => (current ? null : ["", ""]))} />
          </>
        }
        actions={
          <>
            <span className="text-xs text-muted tabular-nums">{text.length ? `${text.length}/${FEED_TEXT_MAX}` : ""}</span>
            <PendingButton type="submit" variant="primary" size="md" pending={create.isPending} disabled={!canPost}>
              {t("feed.composer.submit")}
            </PendingButton>
          </>
        }
      />
      </>
      ) : null}
    </form>
  );
}

type ComposerGroup = { name: string; joinPolicy: GroupJoinPolicy };

/** Bài sắp đăng đi đâu và ai xem được, ghi ngay trên nút Đăng. */
function ComposerAudience({ group }: { group?: ComposerGroup }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const privacy = useQuery(trpc.social.privacy.queryOptions(undefined, { staleTime: 60_000, retry: false, enabled: !group }));
  if (group) return <p data-composer-audience className="m-0 break-words text-xs text-muted">{t(`feed.audience.group.${group.joinPolicy}`, { name: group.name })}</p>;
  const audience = !privacy.data ? "unknown"
    : privacy.data.activityVisibility !== "everyone" ? privacy.data.activityVisibility
      : privacy.data.isPrivate ? "followers" : "everyone";
  return (
    <p data-composer-audience className="m-0 text-xs text-muted">
      {t(`feed.audience.profile.${audience}`)}{" "}
      <Link href="/settings?group=privacy" aria-label={t("feed.audience.changeLabel")} className="font-semibold text-primary hover:underline">{t("feed.audience.change")}</Link>
    </p>
  );
}

function useFeedQuery(source: FeedSource) {
  const trpc = useTRPC();
  const options = { getNextPageParam: (last: { nextCursor: number | null }) => last.nextCursor ?? undefined, staleTime: 15_000 };
  const home = useInfiniteQuery({ ...trpc.feed.home.infiniteQueryOptions({}, options), enabled: source.kind === "home" });
  const explore = useInfiniteQuery({ ...trpc.feed.explore.infiniteQueryOptions({}, options), enabled: source.kind === "explore" });
  const account = useInfiniteQuery({
    ...trpc.feed.account.infiniteQueryOptions({ accountId: source.kind === "account" ? source.accountId : 0 }, options),
    enabled: source.kind === "account",
  });
  const group = useInfiniteQuery({
    ...trpc.feed.group.infiniteQueryOptions({ groupId: source.kind === "group" ? source.groupId : 0 }, options),
    enabled: source.kind === "group",
  });
  const saved = useInfiniteQuery({ ...trpc.feed.saved.infiniteQueryOptions({}, options), enabled: source.kind === "saved" });
  const tag = useInfiniteQuery({
    ...trpc.feed.tag.infiniteQueryOptions({ tag: source.kind === "tag" ? source.tag : "" }, options),
    enabled: source.kind === "tag",
  });
  const search = useInfiniteQuery({
    ...trpc.feed.search.infiniteQueryOptions({ query: source.kind === "search" ? source.query : "" }, options),
    enabled: source.kind === "search",
  });
  return source.kind === "home" ? home
    : source.kind === "explore" ? explore
      : source.kind === "group" ? group
        : source.kind === "saved" ? saved
          : source.kind === "tag" ? tag
            : source.kind === "search" ? search
              : account;
}

export function FeedList({
  source,
  signedIn,
  excludeIds,
  hideEmpty = false,
  interludes = [],
  watchNew,
}: {
  source: FeedSource;
  signedIn: boolean;
  /** Bài đã hiện ở phần trên (vd. bảng tin của mình trước phần gợi ý), bỏ đi để không lặp. */
  excludeIds?: ReadonlySet<number>;
  /** Không có bài thì không hiện gì, để phần bên dưới thế chỗ. */
  hideEmpty?: boolean;
  /** Thẻ chen giữa bài, mỗi thẻ sau bài thứ `after`; bài ít hơn thì thẻ còn lại nằm cuối danh sách. */
  interludes?: readonly { after: number; node: ReactNode }[];
  /** Bảng tin cần hỏi lại mỗi phút xem có bài mới không. */
  watchNew?: "home" | "explore";
}) {
  const { t } = useLanguage();
  const feed = useFeedQuery(source);
  // Bài ghim đứng đầu trang cá nhân rồi nên bỏ lần nó xuất hiện lại ở trang sau.
  const seen = new Set<number>(excludeIds);
  const posts = (feed.data?.pages.flatMap(page => page?.posts ?? []) ?? []).filter(post => !seen.has(post.id) && seen.add(post.id));
  useReadingPosition(window.location.pathname, posts.length > 0);
  // Bài đang thao tác vừa rời danh sách (bỏ lưu, xoá) thì focus về bài kế bên, không rơi ra ngoài trang.
  const listRef = useRef<HTMLDivElement>(null);
  const touched = useRef<{ id: number; index: number } | null>(null);
  const ids = posts.map(post => post.id).join(",");
  useLayoutEffect(() => {
    const last = touched.current;
    if (!last || !feed.isSuccess || posts.some(post => post.id === last.id)) return;
    touched.current = null;
    // Hộp xác nhận hay menu vừa đóng còn trả focus của nó, nên đợi một nhịp rồi mới xem focus có bị rơi không.
    const timer = window.setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const cards = listRef.current?.querySelectorAll<HTMLElement>("[data-feed-post]");
      const next = cards?.[Math.min(last.index, cards.length - 1)];
      if (next) {
        next.tabIndex = -1;
        next.focus({ preventScroll: true });
      } else focusDestination();
    }, 50);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, feed.isSuccess]);

  // Cuộn gần tới cuối thì tải trang tiếp; trang cá nhân giữ nút bấm vì phía dưới còn nội dung khác.
  const sentinel = useRef<HTMLDivElement>(null);
  const autoLoad = source.kind !== "account" && Boolean(feed.hasNextPage) && !feed.isFetching && !isStale(feed);
  const fetchNextPage = feed.fetchNextPage;
  useEffect(() => {
    const node = sentinel.current;
    if (!autoLoad || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void fetchNextPage();
    }, { rootMargin: "600px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [autoLoad, ids, fetchNextPage]);

  const trpc = useTRPC();
  const newest = useQuery(trpc.feed.newest.queryOptions(
    { scope: watchNew ?? "explore" },
    { enabled: Boolean(watchNew) && feed.isSuccess, refetchInterval: 60_000, staleTime: 50_000, retry: false },
  ));
  const topId = posts.reduce((highest, post) => Math.max(highest, post.id), 0);
  const hasNew = Boolean(watchNew) && topId > 0 && !feed.isFetching && (newest.data?.id ?? 0) > topId;
  const showNew = () => {
    void feed.refetch();
    listRef.current?.scrollIntoView?.({ block: "start" });
  };

  if (feed.isPending) return <FeedSkeleton />;
  if (mustHide(feed))
    return <StatusFeedback tone="danger" onRetry={() => void feed.refetch()}>{errorMessage(feed.error, t)}</StatusFeedback>;
  if (!posts.length && !feed.hasNextPage) {
    if (hideEmpty) return null;
    const empty = source.kind === "account" ? (source.self ? "self" : "account") : source.kind;
    const emptyState = (
      <EmptyState
        icon={<Newspaper />}
        title={t(`feed.empty.${empty}.title`)}
        description={t(`feed.empty.${empty}.detail`)}
        // Khách vào Cộng đồng lúc chưa ai đăng gì vẫn cần một việc để làm tiếp.
        action={!signedIn && source.kind === "explore" ? (
          <Button type="button" variant="primary" onClick={requestSignIn}>{t("feed.empty.explore.action")}</Button>
        ) : undefined}
      />
    );
    if (!interludes.length) return emptyState;
    return (
      <div className="flex flex-col gap-3 sm:gap-4">
        {emptyState}
        {interludes.map(item => <Fragment key={`after-${item.after}`}>{item.node}</Fragment>)}
      </div>
    );
  }
  return (
    <div
      ref={listRef}
      className="flex flex-col gap-3 sm:gap-4"
      onFocusCapture={event => {
        const id = Number((event.target as HTMLElement).closest<HTMLElement>("[data-feed-post]")?.dataset.feedPost);
        const index = posts.findIndex(post => post.id === id);
        if (index >= 0) touched.current = { id, index };
      }}
    >
      {hasNew ? (
        <div className="sticky top-2 z-10 flex justify-center">
          <Button type="button" variant="primary" size="sm" onClick={showNew}>{t("feed.newPosts")}</Button>
        </div>
      ) : null}
      {posts.map((post, index) => (
        <Fragment key={post.id}>
          <FeedPost post={post} signedIn={signedIn} hideGroup={source.kind === "group"} />
          {interludes.filter(item => item.after === index + 1).map(item => <Fragment key={`after-${item.after}`}>{item.node}</Fragment>)}
        </Fragment>
      ))}
      {!feed.hasNextPage
        ? interludes.filter(item => item.after > posts.length).map(item => <Fragment key={`after-${item.after}`}>{item.node}</Fragment>)
        : null}
      {/* Tải thêm hay làm mới hỏng thì các bài đã đọc vẫn ở trên. */}
      {isStale(feed) ? (
        <StaleNote onRetry={() => void (feed.isFetchNextPageError ? feed.fetchNextPage() : feed.refetch())} />
      ) : null}
      {feed.hasNextPage ? <div ref={sentinel} aria-hidden="true" /> : null}
      {feed.hasNextPage && !feed.isFetchNextPageError ? (
        <Button
          type="button"
          variant="secondary"
          className="self-center"
          disabled={feed.isFetchingNextPage}
          onClick={() => void feed.fetchNextPage()}
        >
          {t(feed.isFetchingNextPage ? "community.loading" : "feed.more")}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Bảng tin của mình như Threads: bài của bạn bè, người mình theo dõi và các nhóm mình đang ở lên trước.
 * Đọc hết (hay chưa có ai) thì nối tiếp bài công khai mới nhất của cộng đồng dưới dòng Gợi ý cho bạn,
 * để bảng tin không bao giờ trống. Chưa có bạn bè thì đầu bảng tin gợi ý vài người nên kết bạn.
 */
export function HomeFeed() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const home = useFeedQuery({ kind: "home" });
  const overview = useQuery(trpc.social.overview.queryOptions(undefined, { staleTime: 30_000 }));
  const homeIds = new Set((home.data?.pages ?? []).flatMap(page => (page?.posts ?? []).map(post => post.id)));
  const homeDone = home.isSuccess && !home.hasNextPage;
  const lonely = overview.data ? overview.data.friends.length === 0 : false;
  return (
    <>
      {lonely ? <FriendSuggestions limit={3} /> : null}
      <FeedList source={{ kind: "home" }} signedIn hideEmpty interludes={TODAY_INTERLUDES} watchNew="home" />
      {homeDone && !homeIds.size ? TODAY_INTERLUDES.map(item => <Fragment key={item.after}>{item.node}</Fragment>) : null}
      {homeDone ? (
        <section aria-labelledby="feed-suggested-title" className="flex flex-col gap-3">
          <div className="mt-1 px-1">
            <h2 id="feed-suggested-title" className="m-0 font-display text-lg font-bold text-ink">{t("feed.suggested.title")}</h2>
            <p className="m-0 text-sm text-muted">
              {t(homeIds.size ? "feed.suggested.detail" : "feed.suggested.detailEmpty")}
            </p>
          </div>
          <FeedList source={{ kind: "explore" }} signedIn excludeIds={homeIds} />
        </section>
      ) : null}
    </>
  );
}

/** Ô tìm bài trên tab Khám phá: gõ từ 2 chữ thì danh sách đổi thành kết quả tìm. */
/** Số thứ tự của bài nổi bật mang màu bốn bước CFOP, lặp lại sau bài thứ tư. */
const RANK_TONE = [
  "bg-phase-cross text-on-phase",
  "bg-phase-f2l text-on-phase",
  "bg-phase-oll text-on-phase-oll",
  "bg-phase-pll text-on-phase",
] as const;
const TOP_PREVIEW = 5;

/**
 * Bài nổi bật trong tuần thành bảng xếp hạng gọn: số thứ tự, tác giả, một dòng nội dung và số lượt.
 * Bấm vào là mở bài. Không có bài nào thì ẩn cả mục.
 */
export function TopPosts({ variant = "full" }: { variant?: "full" | "rail" } = {}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const top = useQuery(trpc.feed.top.queryOptions(undefined, { staleTime: 5 * 60 * 1000 }));
  const [all, setAll] = useState(false);
  const posts = top.data?.posts ?? [];
  if (!posts.length) return null;
  const rail = variant === "rail";
  const shown = all ? posts : posts.slice(0, TOP_PREVIEW);
  const titleId = rail ? "feed-top-rail-title" : "feed-top-title";
  return (
    <section aria-labelledby={titleId} className={cn("rounded-card bg-surface", rail ? "p-4" : "p-4 sm:p-5")}>
      <h2 id={titleId} className={cn("m-0 mb-2 flex items-center gap-2 font-display font-bold text-ink", rail ? "text-base" : "text-lg")}>
        <Flame className="text-xl text-primary" aria-hidden="true" />
        {t("feed.top.title")}
      </h2>
      <ol className="m-0 flex list-none flex-col p-0">
        {shown.map((post, index) => {
          const reactions = post.reactions ? post.reactions.like + post.reactions.haha + post.reactions.wow : post.likeCount;
          const achievement = feedAchievementParts(post.achievement, language, t);
          const line = post.text || [achievement?.title, achievement?.value].filter(Boolean).join(" ") || t("feed.top.photoPost");
          return (
            <li key={post.id}>
              <Link href={communityPostHref(post.id)} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-surface-2">
                <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-lg font-display text-sm font-bold", rail ? "size-7" : "size-8", RANK_TONE[index % RANK_TONE.length])}>
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{post.author.displayName}</span>
                  <span className="block truncate text-sm text-muted">{line}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2.5 text-xs tabular-nums text-muted">
                  {reactions ? (
                    <span className="inline-flex items-center gap-1">
                      <Heart className="text-sm" aria-hidden="true" />
                      {reactions}
                      <span className="sr-only">{t("feed.top.reactions", { count: reactions })}</span>
                    </span>
                  ) : null}
                  {post.commentCount && !rail ? (
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="text-sm" aria-hidden="true" />
                      {post.commentCount}
                      <span className="sr-only">{t("feed.top.comments", { count: post.commentCount })}</span>
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      {!rail && posts.length > TOP_PREVIEW && !all ? (
        <Button type="button" variant="ghost" size="sm" className="mt-1 w-full" onClick={() => setAll(true)}>
          {t("feed.top.more", { count: posts.length - TOP_PREVIEW })}
        </Button>
      ) : null}
    </section>
  );
}

export function ExploreFeed({ signedIn, tagsInRail = true }: { signedIn: boolean; tagsInRail?: boolean }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const term = useDebounced(query.replace(/\s+/g, " ").trim(), 350);
  const searching = term.length >= 2;
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <Input
        type="text"
        role="searchbox"
        inputMode="search"
        enterKeyHint="search"
        aria-label={t("feed.search.label")}
        placeholder={t("feed.search.placeholder")}
        maxLength={60}
        value={query}
        onChange={event => setQuery(event.target.value)}
      />
      {searching ? (
        <FeedList source={{ kind: "search", query: term }} signedIn={signedIn} />
      ) : (
        <>
          <TrendingTags layout="row" className={tagsInRail ? "lg:hidden" : undefined} />
          <TopPosts />
          <h2 className="m-0 mt-1 px-1 font-display text-lg font-bold text-ink">{t("feed.top.latest")}</h2>
          <FeedList source={{ kind: "explore" }} signedIn={signedIn} interludes={signedIn ? undefined : GUEST_INTERLUDES} watchNew="explore" />
        </>
      )}
    </div>
  );
}
