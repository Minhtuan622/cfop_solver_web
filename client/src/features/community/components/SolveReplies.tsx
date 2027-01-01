import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import type { FeedSolveDetails } from "@shared/feed";
import { feedSolveResultMs, sameFeedScramble } from "@shared/feed";
import { PendingButton } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { readSolveHistory } from "@/lib/solveHistory";
import { useTRPC } from "@/lib/trpc";
import { useSendOnce } from "@/lib/useSendOnce";
import { cn } from "@/lib/utils";
import { feedSolveLabel, solveFromHistory } from "./FeedSolve";
import { PersonAvatar } from "./PersonAvatar";

/** Lần giải mới nhất trên máy này đúng scramble của bài. */
export function localReply(solve: Pick<FeedSolveDetails, "eventId" | "scramble">) {
  let latest: { at: number; solve: FeedSolveDetails } | null = null;
  for (const entry of readSolveHistory()) {
    if (latest && entry.createdAt <= latest.at) continue;
    const candidate = solveFromHistory(entry);
    if (candidate && sameFeedScramble(candidate, solve)) latest = { at: entry.createdAt, solve: candidate };
  }
  return latest?.solve ?? null;
}

const time = (solve: Pick<FeedSolveDetails, "elapsedMs" | "penalty">) => feedSolveResultMs(solve) ?? Number.MAX_SAFE_INTEGER;

/** Phần "Giải cùng" dưới một bài lần giải: bảng nhỏ ai nhanh hơn, và nút gửi lượt mình vừa giải. */
export function SolveReplies({ postId, solve, count, mine, signedIn }: {
  postId: number;
  solve: FeedSolveDetails;
  /** Số lượt đã gửi dưới bài. */
  count: number;
  /** Bài của chính mình thì không gửi lại lượt của mình. */
  mine: boolean;
  signedIn: boolean;
}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const board = useQuery(trpc.feed.solveBoard.queryOptions({ postId }, { enabled: count > 0, staleTime: 15_000 }));
  const local = useMemo(() => (signedIn && !mine ? localReply(solve) : null), [signedIn, mine, solve]);
  const send = useMutation(trpc.feed.comment.mutationOptions({
    onSuccess: () => {
      toast.success(t("feed.reply.sent"));
      void queryClient.invalidateQueries(trpc.feed.pathFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const sendOnce = useSendOnce(send);
  const data = count > 0 ? board.data : undefined;
  // Đã có bảng thì chỉ mời gửi khi lượt trên máy tốt hơn lượt đã gửi.
  const canSend = Boolean(local) && (count === 0 || (data !== undefined && (!data.mine || time(local!) < time(data.mine))));
  if (!canSend && !data?.rows.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {canSend ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary-soft px-3 py-2">
          <p className="m-0 min-w-0 text-sm font-medium text-ink">{t("feed.reply.yours", { time: feedSolveLabel(local!) })}</p>
          <PendingButton
            type="button"
            variant="primary"
            size="sm"
            pending={send.isPending}
            onClick={() => sendOnce({ postId, content: "", solve: local!, mentions: [] })}
          >
            {t("feed.reply.send")}
          </PendingButton>
        </div>
      ) : null}
      {data?.rows.length ? (
        <section aria-label={t("feed.reply.board", { count: data.total })} className="rounded-xl bg-surface-2 px-3 py-2">
          <p className="m-0 mb-1 text-xs font-semibold text-muted">{t("feed.reply.board", { count: data.total })}</p>
          <ol className="m-0 flex list-none flex-col p-0">
            {data.rows.map(row => (
              <li key={row.person.id} className={cn("flex items-center gap-2.5 rounded-lg px-1 py-1", row.isMe && "bg-surface-3")}>
                <span className="w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-muted">{row.rank}</span>
                <Link href={`/community/u/${row.person.id}`} className="flex min-w-0 flex-1 items-center gap-2 rounded-full coarse:min-h-11">
                  <PersonAvatar name={row.person.displayName} url={row.person.avatarUrl} size="xs" />
                  <span className="min-w-0 truncate text-sm text-ink">{row.person.displayName}</span>
                  {row.isAuthor || row.isMe ? <span className="shrink-0 text-xs text-muted">{t(row.isMe ? "feed.reply.you" : "feed.reply.author")}</span> : null}
                </Link>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{feedSolveLabel(row)}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
