import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { RankMark } from "@/components/ui/RankMark";
import { Select } from "@/components/ui/Select";
import { EmptyState, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { PersonAvatar, communityProfileHref } from "@/features/community";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

/** Tab Xếp hạng: tổng điểm mọi giải, hoặc riêng một giải. */
export function PodiumBoard() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [competitionId, setCompetitionId] = useState("");
  const list = useQuery(trpc.podium.competitions.queryOptions(undefined, { staleTime: 5 * 60_000, retry: false }));
  const board = useQuery(trpc.podium.leaderboard.queryOptions({ id: competitionId || undefined }, { staleTime: 60_000, retry: false }));
  return (
    <div className="flex flex-col gap-3">
      <Select value={competitionId} onChange={event => setCompetitionId(event.target.value)} aria-label={t("podium.competition")} className="w-full">
        <option value="">{t("podium.allCompetitions")}</option>
        {(list.data?.recent ?? []).map(item => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </Select>
      {board.isLoading ? <SkeletonList rows={4} label={t("community.loading")} /> : null}
      {board.isError ? <StatusFeedback tone="danger" onRetry={() => void board.refetch()}>{errorMessage(board.error, t)}</StatusFeedback> : null}
      {board.data?.length === 0 ? <EmptyState compact title={t("podium.board.empty")} /> : null}
      {board.data?.length ? (
        <ol className="m-0 flex list-none flex-col gap-3 rounded-card bg-surface p-4 sm:p-5">
          {board.data.map((row, index) => (
            <li key={row.accountId} className="flex items-center gap-3">
              <RankMark rank={index + 1} />
              <Link href={communityProfileHref(row.accountId)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
                <PersonAvatar name={row.displayName} url={row.avatarUrl} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{row.displayName}</span>
                  {row.perfect ? <span className="block text-xs text-muted">{t("podium.board.perfect", { count: row.perfect })}</span> : null}
                </span>
              </Link>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{t("podium.board.points", { points: row.points })}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
