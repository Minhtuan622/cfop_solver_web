import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import { OH_CHALLENGE_ATTEMPTS, OH_CHALLENGE_EVENT, ohAttemptMs, ohAverage, parseOhTime, type OhAttempt } from "@shared/ohChallenge";
import type { TimerEventId } from "@shared/timerEvents";
import { Input } from "@/components/ui/FormControls";
import { PendingButton, SectionCard, StatusFeedback } from "@/components/ui/StudioUI";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { buildTimerPath } from "@/lib/timerLink";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { feedTime } from "../lib/feedFormat";
import { PersonAvatar } from "./PersonAvatar";
import { communityProfileHref } from "./PersonRow";

/** "12.34", "14.34+" khi bị +2, "DNF". */
export function ohAttemptLabel(attempt: OhAttempt) {
  const ms = ohAttemptMs(attempt);
  if (ms === null) return "DNF";
  return attempt.penalty === "+2" ? `${feedTime(ms)}+` : feedTime(ms);
}

const ohValue = (ms: number | null) => (ms === null ? "DNF" : feedTime(ms));

/** Mục thử thách 3x3 OH tuần này trong tab Xếp hạng của nhóm. */
export function GroupOhChallenge({ groupId }: { groupId: number }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const week = useQuery(trpc.groups.ohWeek.queryOptions({ groupId }, { staleTime: 15_000 }));
  const [times, setTimes] = useState<string[]>(() => Array(OH_CHALLENGE_ATTEMPTS).fill(""));
  const parsed = times.map(parseOhTime);
  const ready = parsed.every(Boolean);
  const preview = ready ? ohAverage(parsed as OhAttempt[]) : undefined;
  const submit = useMutation(trpc.groups.submitOhWeek.mutationOptions({
    onSuccess: result => {
      toast.success(t("groups.oh.toast", { time: ohValue(result.averageMs) }));
      void queryClient.invalidateQueries(trpc.groups.ohWeek.queryFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));

  const ends = week.data
    ? new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-GB", { weekday: "long", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }).format(
        new Date(new Date(week.data.endsAt).getTime() - 60_000),
      )
    : "";

  return (
    <SectionCard title={t("groups.oh.title")}>
      {week.isError ? (
        <StatusFeedback tone="danger" onRetry={() => void week.refetch()}>{errorMessage(week.error, t)}</StatusFeedback>
      ) : week.isPending && week.isPaused ? (
          <OfflineNotice />
        ) : week.isPending ? (
        <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="m-0 text-sm text-muted">{t("groups.oh.detail", { ends })}</p>

          {week.data.mine ? (
            <div className="flex flex-col gap-2 rounded-xl bg-primary-soft p-3">
              <p className="m-0 text-sm font-medium text-ink">{t("groups.oh.submitted")}</p>
              <p className="m-0 flex items-baseline gap-2">
                <span className="text-sm text-muted">{t("groups.oh.average")}</span>
                <span className="font-display text-2xl font-bold tabular-nums text-ink">{ohValue(week.data.mine.averageMs)}</span>
              </p>
              <p className="m-0 flex flex-wrap gap-x-3 text-sm tabular-nums text-ink">
                {week.data.mine.attempts.map((attempt, index) => <span key={index}>{ohAttemptLabel(attempt)}</span>)}
              </p>
              {week.data.mine.rank ? (
                <p className="m-0 text-sm text-muted">{t("groups.oh.myRank", { rank: week.data.mine.rank, total: week.data.total })}</p>
              ) : null}
            </div>
          ) : week.data.member ? (
            <form
              className="flex flex-col gap-3"
              onSubmit={event => {
                event.preventDefault();
                const bad = parsed.findIndex(value => !value);
                if (bad >= 0) {
                  toast.error(t("groups.oh.invalid", { n: bad + 1 }));
                  return;
                }
                submit.mutate({ groupId, weekStart: week.data.weekStart, attempts: parsed as OhAttempt[] });
              }}
            >
              <ol className="m-0 flex list-none flex-col gap-3 p-0">
                {week.data.scrambles.map((scramble, index) => (
                  <li key={index} className="flex flex-col gap-2 rounded-xl bg-surface-2 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-ink">{t("groups.oh.attempt", { n: index + 1 })}</span>
                      <Link href={buildTimerPath(OH_CHALLENGE_EVENT as TimerEventId, scramble)} className="text-sm font-medium text-primary hover:underline">
                        {t("groups.oh.useTimer")}
                      </Link>
                    </div>
                    <p className="m-0 break-words font-mono text-xs leading-relaxed text-ink"><ScrambleMoves scramble={scramble} /></p>
                    <Input
                      id={`group-oh-${groupId}-${index}`}
                      aria-label={t("groups.oh.timeLabel", { n: index + 1 })}
                      placeholder={t("groups.oh.timeHint")}
                      inputMode="decimal"
                      autoComplete="off"
                      value={times[index]}
                      aria-invalid={times[index]!.trim() !== "" && !parsed[index]}
                      className={cn(times[index]!.trim() !== "" && !parsed[index] && "text-danger")}
                      onChange={event => setTimes(current => current.map((value, at) => (at === index ? event.target.value : value)))}
                      disabled={submit.isPending}
                    />
                  </li>
                ))}
              </ol>
              <div className="flex items-center justify-end gap-3">
                {preview !== undefined ? (
                  <span className="text-sm tabular-nums text-muted">{`${t("groups.oh.average")} ${ohValue(preview)}`}</span>
                ) : null}
                <PendingButton type="submit" variant="primary" size="md" pending={submit.isPending} disabled={!ready}>
                  {t("groups.oh.submit")}
                </PendingButton>
              </div>
            </form>
          ) : (
            <p className="m-0 text-sm text-muted">{t("groups.oh.joinToPlay")}</p>
          )}

          {week.data.rows.length ? (
            <ol className="m-0 flex list-none flex-col p-0" aria-label={t("groups.oh.board")}>
              {week.data.rows.map(row => (
                <li key={row.person.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2", row.isMe && "bg-surface-2")}>
                  <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted">{row.rank}</span>
                  <Link href={communityProfileHref(row.person.id)} className="flex min-w-0 flex-1 basis-28 items-center gap-3 rounded-xl">
                    <PersonAvatar name={row.person.displayName} url={row.person.avatarUrl} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">{row.isMe ? t("friends.board.you") : row.person.displayName}</span>
                      <span className="flex flex-wrap gap-x-2 text-xs tabular-nums text-muted">
                        {row.attempts.map((attempt, index) => <span key={index}>{ohAttemptLabel(attempt)}</span>)}
                      </span>
                    </span>
                  </Link>
                  <span className="ml-auto text-right">
                    <span className="block text-sm font-semibold tabular-nums text-ink">{ohValue(row.averageMs)}</span>
                    <span className="block text-xs tabular-nums text-muted">{t("groups.oh.best", { time: ohValue(row.bestMs) })}</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="m-0 text-sm text-muted">{t("groups.oh.empty")}</p>
          )}
        </div>
      )}
    </SectionCard>
  );
}
