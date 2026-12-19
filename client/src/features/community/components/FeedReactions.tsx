import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { FEED_REACTION_EMOJI, FEED_REACTIONS, type FeedReaction, type FeedReactionCounts } from "@shared/feed";
import { Button } from "@/components/ui/Button";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { ChevronDown, Heart } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";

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

/** Biểu tượng các cảm xúc được thả nhiều nhất kèm tổng số, đặt bên phải hàng nút. */
export function ReactionSummary({ counts }: { counts: FeedReactionCounts }) {
  const { t } = useLanguage();
  const total = reactionTotal(counts);
  if (!total) return null;
  const top = FEED_REACTIONS.filter(reaction => counts[reaction] > 0).sort((a, b) => counts[b] - counts[a]);
  return (
    <span className="ml-auto flex items-center gap-1 text-xs text-muted" title={t("feed.reaction.summary", { count: total })}>
      <span aria-hidden="true" className="flex -space-x-1">
        {top.map(reaction => <span key={reaction} className="grid size-5 place-items-center rounded-full bg-surface-2 font-emoji text-xs">{FEED_REACTION_EMOJI[reaction]}</span>)}
      </span>
      <span className="sr-only">{t("feed.reaction.summary", { count: total })}</span>
      <span aria-hidden="true" className="tabular-nums">{total}</span>
    </span>
  );
}

/**
 * Nút Thích kèm mũi tên chọn cảm xúc. Bấm nút chính khi chưa thả gì là Thích, đã thả rồi thì bỏ;
 * mũi tên mở danh sách Thích, Haha, Wow (rê chuột là mở trên máy tính).
 */
export function ReactionButton({
  postId,
  signedIn,
  myReaction,
  counts,
  onChange,
}: {
  postId: number;
  signedIn: boolean;
  myReaction: FeedReaction | null;
  counts: FeedReactionCounts;
  onChange: (next: { myReaction: FeedReaction | null; counts: FeedReactionCounts }) => void;
}) {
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

  return (
    <span className="flex items-center">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-pressed={myReaction !== null}
        className={cn("rounded-r-none pr-1.5", myReaction && REACTION_TONE[myReaction])}
        onClick={() => choose(myReaction ? null : "like")}
      >
        {myReaction && myReaction !== "like" ? (
          <span aria-hidden="true" className="font-emoji text-base leading-none">{FEED_REACTION_EMOJI[myReaction]}</span>
        ) : (
          <Heart className={cn("text-base", myReaction && "fill-current")} aria-hidden="true" />
        )}
        {t(`feed.reaction.${myReaction ?? "like"}`)}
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
