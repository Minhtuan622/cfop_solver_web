import { useState } from "react";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import { FEED_REACTION_EMOJI, FEED_REACTIONS, type FeedReaction, type FeedReactionCounts } from "@shared/feed";
import { Button } from "@/components/ui/Button";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { ChevronDown, Heart } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "./PersonAvatar";

const REACTION_TONE: Record<FeedReaction, string> = {
  like: "text-danger hover:text-danger",
  haha: "text-warning hover:text-warning",
  wow: "text-warning hover:text-warning",
};

export function reactionTotal(counts: FeedReactionCounts) {
  return counts.like + counts.haha + counts.wow;
}

/** Đổi số đếm ngay khi bấm, trước khi máy chủ trả lời. */
export function applyReaction(counts: FeedReactionCounts, previous: FeedReaction | null, next: FeedReaction | null): FeedReactionCounts {
  const result = { ...counts };
  if (previous) result[previous] = Math.max(0, result[previous] - 1);
  if (next) result[next] += 1;
  return result;
}

/**
 * Biểu tượng các cảm xúc được thả nhiều nhất kèm tổng số, đặt bên phải hàng nút.
 * Bấm vào thì mở danh sách những người đã thả cảm xúc.
 */
export function ReactionSummary({ postId, counts }: { postId: number; counts: FeedReactionCounts }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const total = reactionTotal(counts);
  if (!total) return null;
  const top = FEED_REACTIONS.filter(reaction => counts[reaction] > 0).sort((a, b) => counts[b] - counts[a]);
  return (
    <>
      <button
        type="button"
        className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1 rounded-full px-1.5 py-1 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink coarse:min-h-11"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true" className="flex -space-x-1">
          {top.map(reaction => <span key={reaction} className="grid size-5 place-items-center rounded-full bg-surface-2 font-emoji text-xs">{FEED_REACTION_EMOJI[reaction]}</span>)}
        </span>
        <span className="sr-only">{t("feed.reaction.summary", { count: total })}</span>
        <span aria-hidden="true" className="tabular-nums">{total}</span>
      </button>
      {open ? <ReactorsDialog postId={postId} counts={counts} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Danh sách người đã thả cảm xúc, có hàng chọn để chỉ xem một loại. */
function ReactorsDialog({ postId, counts, onClose }: { postId: number; counts: FeedReactionCounts; onClose: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [filter, setFilter] = useState<FeedReaction | null>(null);
  const list = useInfiniteQuery({
    ...trpc.feed.reactors.infiniteQueryOptions(
      { postId, reaction: filter },
      { getNextPageParam: last => last.nextCursor ?? undefined, staleTime: 15_000 },
    ),
  });
  const people = list.data?.pages.flatMap(page => page.people) ?? [];
  const tabs: { key: FeedReaction | null; label: string; count: number }[] = [
    { key: null, label: t("feed.reactors.all"), count: reactionTotal(counts) },
    ...FEED_REACTIONS.filter(reaction => counts[reaction] > 0).map(reaction => ({ key: reaction, label: FEED_REACTION_EMOJI[reaction], count: counts[reaction] })),
  ];
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("feed.reactors.title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("feed.reaction.summary", { count: reactionTotal(counts) })}</DialogDescription>
        </DialogHeader>
        <div role="tablist" aria-label={t("feed.reactors.filter")} className="flex gap-1.5 overflow-x-auto px-4 pb-2 sm:px-6">
          {tabs.map(tab => (
            <Button
              key={tab.key ?? "all"}
              type="button"
              role="tab"
              size="sm"
              variant={filter === tab.key ? "selected" : "secondary"}
              className="shrink-0"
              aria-selected={filter === tab.key}
              aria-label={tab.key ? `${t(`feed.reaction.${tab.key}`)} ${tab.count}` : undefined}
              onClick={() => setFilter(tab.key)}
            >
              <span className={tab.key ? "font-emoji" : undefined}>{tab.label}</span>
              <span className="tabular-nums">{tab.count}</span>
            </Button>
          ))}
        </div>
        <div className="min-h-40 overflow-y-auto px-4 pb-4 sm:px-6">
          {list.isLoading ? (
            <p className="m-0 py-6 text-center text-sm text-muted">{t("community.loading")}</p>
          ) : list.isError ? (
            <p role="alert" className="m-0 py-6 text-center text-sm text-danger">{errorMessage(list.error, t)}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {people.map(person => (
                <li key={person.id}>
                  <Link href={`/community/u/${person.id}`} onClick={onClose} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                    <span className="relative shrink-0">
                      <PersonAvatar name={person.displayName} url={person.avatarUrl} />
                      <span aria-hidden="true" className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-surface font-emoji text-[0.7rem]">
                        {FEED_REACTION_EMOJI[person.reaction]}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{person.displayName}</span>
                      {person.wcaId ? <span className="block truncate text-xs text-muted">{person.wcaId}</span> : null}
                    </span>
                    <span className="sr-only">{t(`feed.reaction.${person.reaction}`)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {list.hasNextPage ? (
            <Button type="button" variant="ghost" size="sm" className="mt-2 w-full" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              {t("feed.reactors.more")}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Thả, đổi hay bỏ cảm xúc cho một bài, đổi số ngay trên màn hình rồi mới chờ máy chủ; khách thì mời đăng nhập. */
export function useReactPost(
  postId: number,
  signedIn: boolean,
  { myReaction, counts }: { myReaction: FeedReaction | null; counts: FeedReactionCounts },
  onChange: (next: { myReaction: FeedReaction | null; counts: FeedReactionCounts }) => void,
) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [before, setBefore] = useState<{ myReaction: FeedReaction | null; counts: FeedReactionCounts } | null>(null);
  const react = useMutation(trpc.feed.react.mutationOptions({
    onSuccess: result => {
      setBefore(null);
      onChange({ myReaction: result.myReaction, counts: result.reactions });
    },
    onError: error => {
      if (before) onChange(before);
      setBefore(null);
      toast.error(errorMessage(error, t));
    },
  }));

  function choose(next: FeedReaction | null) {
    if (!signedIn) {
      requestSignIn();
      return;
    }
    if (next === myReaction) return;
    setBefore({ myReaction, counts });
    onChange({ myReaction: next, counts: applyReaction(counts, myReaction, next) });
    react.mutate({ postId, reaction: next });
  }

  return choose;
}

/**
 * Nút Thích kèm mũi tên chọn cảm xúc. Bấm nút chính khi chưa thả gì là Thích, đã thả rồi thì bỏ;
 * mũi tên mở danh sách Thích, Haha, Wow (rê chuột là mở trên máy tính).
 */
export function ReactionButton({
  postId,
  myReaction,
  onChoose: choose,
}: {
  postId: number;
  myReaction: FeedReaction | null;
  onChoose: (next: FeedReaction | null) => void;
}) {
  const { t } = useLanguage();

  return (
    <span className="flex items-center">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-pressed={myReaction !== null}
        className={cn("rounded-r-none px-2.5", myReaction && REACTION_TONE[myReaction])}
        onClick={() => choose(myReaction ? null : "like")}
      >
        {myReaction && myReaction !== "like" ? (
          <span aria-hidden="true" className="font-emoji text-base leading-none">{FEED_REACTION_EMOJI[myReaction]}</span>
        ) : (
          <Heart className={cn("text-base", myReaction && "fill-current")} aria-hidden="true" />
        )}
        <span className="sr-only">{t(`feed.reaction.${myReaction ?? "like"}`)}</span>
      </Button>
      <Dropdown
        id={`feed-post-${postId}-reactions`}
        label={t("feed.reaction.pick")}
        variant="nav"
        align="start"
        side="top"
        showChevron={false}
        buttonClassName="h-8 w-7 rounded-l-none px-0 py-0 text-muted coarse:h-11 coarse:w-9"
        menuClassName="flex min-w-0 gap-1 p-1"
        button={<ChevronDown className="text-sm" aria-hidden="true" />}
      >
        {FEED_REACTIONS.map(reaction => (
          <DropdownItem
            key={reaction}
            className={cn(MENU_ITEM_CLASS, "w-auto flex-col gap-0.5 px-2.5 py-1.5 text-xs", reaction === myReaction && "bg-primary-soft")}
            onSelect={() => choose(reaction)}
          >
            <span aria-hidden="true" className="font-emoji text-2xl leading-none">{FEED_REACTION_EMOJI[reaction]}</span>
            {t(`feed.reaction.${reaction}`)}
          </DropdownItem>
        ))}
      </Dropdown>
    </span>
  );
}
