import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import type { DailyEventId } from "@shared/dailyChallenge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/FormControls";
import { PendingButton, SectionCard, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { formatSolveTime } from "@/lib/solveHistory";
import { useTRPC } from "@/lib/trpc";
import { useSendOnce } from "@/lib/useSendOnce";
import { feedRelativeTime } from "../lib/feedFormat";
import { ItemMenu } from "./FeedPost";
import { PersonAvatar } from "./PersonAvatar";
import { ReportDialog } from "./ReportDialog";

const MAX = 500;

function timeLabel(elapsedMs: number | null, penalty: "none" | "+2" | "DNF" | null) {
  if (elapsedMs === null || penalty === null) return "";
  if (penalty === "DNF") return "DNF";
  return penalty === "+2" ? `${formatSolveTime(elapsedMs + 2_000)}+` : formatSolveTime(elapsedMs);
}

/** Bàn luận dưới Thử thách ngày: chỉ mở sau khi mình đã nộp kết quả, để không lộ lời giải. */
export function DailyTalk({ eventId, submitted }: { eventId: DailyEventId; submitted: boolean }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);
  const [reporting, setReporting] = useState<{ id: number; name: string } | null>(null);
  const talk = useQuery(trpc.daily.talk.queryOptions({ eventId }, { staleTime: 15_000, refetchInterval: submitted ? 60_000 : false }));
  const refresh = () => queryClient.invalidateQueries(trpc.daily.talk.queryFilter());
  const send = useMutation(trpc.daily.talkSend.mutationOptions({
    onSuccess: () => {
      setText("");
      void refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const sendOnce = useSendOnce(send);
  const remove = useMutation(trpc.daily.talkRemove.mutationOptions({
    onSuccess: () => {
      setDeleting(null);
      void refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));

  // Chưa nộp thì chỉ một dòng mời, khỏi chiếm chỗ của đồng hồ.
  if (!submitted) {
    const total = talk.data?.total ?? 0;
    return (
      <p className="m-0 text-center text-xs text-muted">
        {total ? t("daily.talk.teaserCount", { count: total }) : t("daily.talk.teaser")}
      </p>
    );
  }

  const comments = talk.data?.comments ?? [];
  return (
    <SectionCard title={t("daily.talk.title")}>
      <div className="flex flex-col gap-3">
        {talk.isPending ? (
          <SkeletonList rows={2} />
        ) : talk.isError && !talk.data ? (
          <StatusFeedback tone="danger" onRetry={() => void talk.refetch()}>{errorMessage(talk.error, t)}</StatusFeedback>
        ) : comments.length ? (
          <ul className="m-0 flex max-h-96 list-none flex-col gap-3 overflow-y-auto p-0">
            {comments.map(comment => (
              <li key={comment.id} className="flex items-start gap-2.5">
                <Link href={`/community/u/${comment.accountId}`} aria-label={t("feed.author.profile", { name: comment.displayName })} className="shrink-0 rounded-full coarse:-m-1.5 coarse:p-1.5">
                  <PersonAvatar name={comment.displayName} url={comment.avatarUrl} className="size-8 text-xs" />
                </Link>
                <div className="min-w-0 flex-1 rounded-xl bg-surface-2 px-3 py-2">
                  <p className="m-0 flex flex-wrap items-baseline gap-x-2">
                    <Link href={`/community/u/${comment.accountId}`} className="max-w-full truncate text-sm font-semibold text-ink hover:underline">{comment.displayName}</Link>
                    <span className="text-xs font-semibold tabular-nums text-ink">{timeLabel(comment.elapsedMs, comment.penalty)}</span>
                    <time className="text-xs text-muted" dateTime={new Date(comment.createdAt).toISOString()}>{feedRelativeTime(comment.createdAt, language)}</time>
                  </p>
                  <p className="m-0 whitespace-pre-line break-words text-sm text-ink">{comment.content}</p>
                </div>
                <ItemMenu
                  id={`daily-talk-${comment.id}`}
                  label={t("daily.talk.menu", { name: comment.displayName })}
                  canDelete={comment.mine}
                  canReport={!comment.mine}
                  onDelete={() => setDeleting(comment.id)}
                  onReport={() => setReporting({ id: comment.id, name: comment.displayName })}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">{t("daily.talk.empty")}</p>
        )}
        <form
          className="flex items-center gap-2"
          onSubmit={event => {
            event.preventDefault();
            const content = text.trim();
            if (content) sendOnce({ eventId, content });
          }}
        >
          <Input
            className="min-w-0 flex-1"
            aria-label={t("daily.talk.placeholder")}
            placeholder={t("daily.talk.placeholder")}
            maxLength={MAX}
            value={text}
            onChange={event => setText(event.target.value)}
            disabled={send.isPending}
          />
          <PendingButton type="submit" variant="primary" size="md" pending={send.isPending} disabled={!text.trim()}>
            {t("daily.talk.send")}
          </PendingButton>
        </form>
      </div>
      <ConfirmDialog
        open={deleting !== null}
        title={t("daily.talk.deleteConfirm")}
        confirmLabel={t("feed.action.delete")}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => {
          if (deleting !== null) remove.mutate({ id: deleting });
        }}
        onClose={() => setDeleting(null)}
      />
      {reporting ? <ReportDialog open targetType="dailyComment" targetId={reporting.id} name={reporting.name} onClose={() => setReporting(null)} /> : null}
    </SectionCard>
  );
}
