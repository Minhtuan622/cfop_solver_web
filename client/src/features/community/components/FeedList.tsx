import { useEffect, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { FeedSolveDetails } from "@shared/feed";
import { FEED_TEXT_MAX } from "@shared/feed";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Flame, Newspaper } from "@/components/ui/Icon";
import { EmptyState, PendingButton, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { FeedPost } from "./FeedPost";
import { FeedImagePicker, draftPayload, type DraftImage } from "./FeedImages";
import { PollDraftEditor, PollToggle, pollPayload, pollReady } from "./FeedPoll";
import { SolveDraftPicker, SolveToggle } from "./FeedSolve";
import { readPostDraft, TagSuggestions, TrendingTags, usePostDraft, writePostDraft } from "./FeedTags";
import { MentionSuggestions } from "./FeedMentions";
import { useDebounced } from "./FeedMentions";

export type FeedSource =
  | { kind: "home" }
  | { kind: "explore" }
  | { kind: "account"; accountId: number; self?: boolean }
  | { kind: "group"; groupId: number }
  | { kind: "saved" }
  | { kind: "tag"; tag: string }
  | { kind: "search"; query: string };

/** Ô viết bài (lời nhắn và tối đa 4 ảnh), đặt trên đầu bảng tin; có groupId thì đăng vào nhóm đó. */
export function FeedComposer({ groupId }: { groupId?: number } = {}) {
  const trpc = useTRPC();
  const me = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const draftKey = me.data ? `${me.data.id}:${groupId ?? "home"}` : null;
  return draftKey ? <ComposerForm key={draftKey} groupId={groupId} draftKey={draftKey} /> : null;
}

function ComposerForm({ groupId, draftKey }: { groupId?: number; draftKey: string }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [saved] = useState(() => readPostDraft(draftKey));
  const draft = usePostDraft(saved.text, saved.mentions);
  const text = draft.text;
  // Giữ bài đang viết dở trong máy, lỡ tắt trang hay chuyển tab vẫn còn.
  useEffect(() => {
    const timer = window.setTimeout(() => writePostDraft(draftKey, text, draft.mention.mentionList()), 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, text]);
  const composerId = groupId ? `feed-composer-${groupId}` : "feed-composer";
  const [images, setImages] = useState<DraftImage[]>([]);
  const [poll, setPoll] = useState<string[] | null>(null);
  // undefined: đóng; null: đang mở danh sách để chọn; còn lại là lần giải đã chọn.
  const [solve, setSolve] = useState<FeedSolveDetails | null | undefined>(undefined);
  const create = useMutation(trpc.feed.create.mutationOptions({
    onSuccess: () => {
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
  const canPost = poll ? Boolean(text.trim()) && pollReady(poll) : Boolean(text.trim() || images.length || solve);
  return (
    <form
      className="flex flex-col gap-3 rounded-card bg-surface p-4 sm:p-5"
      onSubmit={event => {
        event.preventDefault();
        const value = text.trim();
        if (canPost) create.mutate({ text: value, images: draftPayload(images).images, poll: pollPayload(poll), solve: solve ?? null, groupId: groupId ?? null, mentions: draft.mention.mentionIds() });
      }}
    >
      <div className="relative">
        <Textarea
          id={composerId}
          aria-label={t("feed.composer.label")}
          placeholder={t(groupId ? "feed.composer.groupPlaceholder" : "feed.composer.placeholder")}
          rows={2}
          maxLength={FEED_TEXT_MAX}
          {...draft.fieldProps}
          disabled={create.isPending}
        />
        <TagSuggestions draft={draft.tags} id={`${composerId}-tags`} />
        <MentionSuggestions draft={draft.mention} id={`${composerId}-mentions`} />
      </div>
      {solve !== undefined ? <SolveDraftPicker value={solve} onChange={setSolve} disabled={create.isPending} /> : null}
      {poll ? (
        <PollDraftEditor id={groupId ? `feed-composer-poll-${groupId}` : "feed-composer-poll"} options={poll} onChange={setPoll} disabled={create.isPending} />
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
    </form>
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

export function FeedList({ source, signedIn }: { source: FeedSource; signedIn: boolean }) {
  const { t } = useLanguage();
  const feed = useFeedQuery(source);
  // Bài ghim đứng đầu trang cá nhân rồi nên bỏ lần nó xuất hiện lại ở trang sau.
  const seen = new Set<number>();
  const posts = (feed.data?.pages.flatMap(page => page.posts) ?? []).filter(post => !seen.has(post.id) && seen.add(post.id));

  if (feed.isPending) return <EmptyState flat title={t("community.loading")} />;
  if (feed.isError)
    return <StatusFeedback tone="danger" onRetry={() => void feed.refetch()}>{errorMessage(feed.error, t)}</StatusFeedback>;
  if (!posts.length) {
    const empty = source.kind === "account" ? (source.self ? "self" : "account") : source.kind;
    return <EmptyState icon={<Newspaper />} title={t(`feed.empty.${empty}.title`)} description={t(`feed.empty.${empty}.detail`)} />;
  }
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {posts.map(post => <FeedPost key={post.id} post={post} signedIn={signedIn} />)}
      {feed.hasNextPage ? (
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

/** Ô tìm bài trên tab Khám phá: gõ từ 2 chữ thì danh sách đổi thành kết quả tìm. */
const TOP_PREVIEW = 3;

/** Bài nổi bật trong tuần: hiện 3 bài đầu, bấm Xem thêm để mở hết. Không có bài nào thì ẩn cả mục. */
function TopPosts({ signedIn }: { signedIn: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const top = useQuery(trpc.feed.top.queryOptions(undefined, { staleTime: 5 * 60 * 1000 }));
  const [all, setAll] = useState(false);
  const posts = top.data?.posts ?? [];
  if (!posts.length) return null;
  const shown = all ? posts : posts.slice(0, TOP_PREVIEW);
  return (
    <section aria-labelledby="feed-top-title" className="flex flex-col gap-3 sm:gap-4">
      <h2 id="feed-top-title" className="m-0 flex items-center gap-2 px-1 font-display text-lg font-bold text-ink">
        <Flame className="text-xl text-primary" aria-hidden="true" />
        {t("feed.top.title")}
      </h2>
      {shown.map(post => <FeedPost key={post.id} post={post} signedIn={signedIn} />)}
      {posts.length > TOP_PREVIEW && !all ? (
        <Button type="button" variant="secondary" size="md" className="self-center" onClick={() => setAll(true)}>
          {t("feed.top.more", { count: posts.length - TOP_PREVIEW })}
        </Button>
      ) : null}
    </section>
  );
}

export function ExploreFeed({ signedIn }: { signedIn: boolean }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const term = useDebounced(query.replace(/\s+/g, " ").trim(), 350);
  const searching = term.length >= 2;
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 sm:gap-4">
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
          <TrendingTags layout="row" />
          <TopPosts signedIn={signedIn} />
          <h2 className="m-0 mt-1 px-1 font-display text-lg font-bold text-ink">{t("feed.top.latest")}</h2>
          <FeedList source={{ kind: "explore" }} signedIn={signedIn} />
        </>
      )}
    </div>
  );
}
