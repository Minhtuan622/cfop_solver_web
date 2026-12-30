import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { UserPlus } from "@/components/ui/Icon";
import { SectionCard, StatusFeedback } from "@/components/ui/StudioUI";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { feedEventLabel } from "../lib/feedFormat";
import { InviteFriendsDialog } from "./InviteFriendsDialog";
import { LeaderboardFilters, RankingList, useLeaderboardFilter } from "./Leaderboard";

/** Bảng xếp hạng giữa mình và bạn bè theo kỷ lục single hoặc ao5, kèm nút mời bạn vào phòng thi đấu. */
export function FriendsLeaderboard({ className }: { className?: string }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const filter = useLeaderboardFilter();
  const { eventId, type } = filter;
  const [inviting, setInviting] = useState(false);
  const board = useQuery(trpc.friends.leaderboard.queryOptions({ eventId, type }, { staleTime: 60_000 }));
  const eventLabel = feedEventLabel(eventId, language);

  return (
    <SectionCard title={t("friends.board.title")} className={className}>
      <div className="flex flex-col gap-3">
        <LeaderboardFilters idPrefix="friends-board" filter={filter} />
        {board.isError ? (
          <StatusFeedback tone="danger" onRetry={() => void board.refetch()}>{errorMessage(board.error, t)}</StatusFeedback>
        ) : board.isPending && board.isPaused ? (
          <OfflineNotice />
        ) : board.isPending ? (
          <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
        ) : board.data.rows.length === 0 ? (
          <p className="m-0 text-sm text-muted">
            {board.data.friendCount === 0 ? t("friends.board.noFriends") : t("friends.board.empty", { event: eventLabel })}
          </p>
        ) : (
          <RankingList rows={board.data.rows} label={`${t("friends.board.title")} ${eventLabel}`} />
        )}
        <Button type="button" variant="soft" size="sm" className="self-start max-w-full whitespace-normal!" onClick={() => setInviting(true)}>
          <UserPlus aria-hidden="true" />
          {t("friends.board.invite")}
        </Button>
      </div>
      {inviting ? <InviteFriendsDialog open onClose={() => setInviting(false)} eventId={eventId} /> : null}
    </SectionCard>
  );
}
