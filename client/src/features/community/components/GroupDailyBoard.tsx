import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { DAILY_EVENTS, type DailyEventId } from "@shared/dailyChallenge";
import { buttonClass } from "@/components/ui/Button";
import { Trophy } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { EmptyState, SectionCard, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { formatSolveTime } from "@/lib/solveHistory";
import { timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "./PersonAvatar";
import { communityProfileHref } from "./PersonRow";

function result(elapsedMs: number, penalty: "none" | "+2" | "DNF") {
  if (penalty === "DNF") return "DNF";
  const text = formatSolveTime(penalty === "+2" ? elapsedMs + 2_000 : elapsedMs).replace(/^00:0?/, "");
  return penalty === "+2" ? `${text}+` : text;
}

/** Thẻ "Thử thách ngày của nhóm" trong tab Xếp hạng: hôm nay ai trong nhóm giải nhanh nhất. */
export function GroupDailyBoard({ groupId, meId }: { groupId: number; meId: number | null }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [eventId, setEventId] = useState<DailyEventId>("333");
  const board = useQuery(trpc.daily.leaderboard.queryOptions({ eventId, period: "day", scope: "group", groupId }, { staleTime: 15_000 }));
  return (
    <SectionCard title={t("groups.daily.title")} description={t("groups.daily.description")}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label className="block min-w-40">
          <span className="sr-only">{t("daily.events")}</span>
          <Select className="rounded-full px-3.5 py-2" value={eventId} onChange={event => setEventId(event.target.value as DailyEventId)}>
            {DAILY_EVENTS.map(id => (
              <option key={id} value={id}>{timerEventLabel(id as TimerEventId, language)}</option>
            ))}
          </Select>
        </label>
        <Link href={`/daily?group=${groupId}`} className={buttonClass("soft", "sm")}>{t("groups.daily.play")}</Link>
      </div>
      {board.isLoading ? (
        <SkeletonList rows={3} />
      ) : board.isError ? (
        <StatusFeedback tone="danger" onRetry={() => void board.refetch()}>{errorMessage(board.error, t)}</StatusFeedback>
      ) : board.data?.top.length ? (
        <ol className="m-0 flex list-none flex-col gap-1 p-0">
          {board.data.top.slice(0, 10).map(row => (
            <li key={row.accountId} className={cn("flex items-center gap-3 rounded-panel px-3 py-2 text-sm", row.accountId === meId ? "bg-primary-soft" : "bg-surface-2")}>
              <span className="w-6 shrink-0 text-center font-semibold tabular-nums text-muted">
                {row.rank === 1 ? <Trophy className="inline text-base text-primary" aria-label="1" /> : row.rank}
              </span>
              <Link href={communityProfileHref(row.accountId)} className="flex min-w-0 flex-1 items-center gap-2 hover:text-primary coarse:min-h-11">
                <PersonAvatar name={row.displayName} url={row.avatarUrl} size="xs" />
                <span className="min-w-0 flex-1 truncate font-medium text-ink">{row.displayName}</span>
              </Link>
              <b className="shrink-0 tabular-nums text-ink">{result(row.elapsedMs, row.penalty)}</b>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState flat title={t("daily.emptyGroup")} />
      )}
    </SectionCard>
  );
}
