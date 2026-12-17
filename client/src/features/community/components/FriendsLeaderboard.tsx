import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/Button";
import { UserPlus } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { SectionCard, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { LEADERBOARD_EVENTS, type LeaderboardEventId, type LeaderboardType } from "@shared/personalBests";
import { feedEventLabel, feedTime } from "../lib/feedFormat";
import { InviteFriendsDialog } from "./InviteFriendsDialog";
import { PersonAvatar } from "./PersonAvatar";
import { communityProfileHref } from "./PersonRow";

/** Bảng xếp hạng giữa mình và bạn bè theo kỷ lục single hoặc ao5, kèm nút mời bạn vào phòng thi đấu. */
export function FriendsLeaderboard({ className }: { className?: string }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [eventId, setEventId] = useState<LeaderboardEventId>("333");
  const [type, setType] = useState<LeaderboardType>("single");
  const [inviting, setInviting] = useState(false);
  const board = useQuery(trpc.friends.leaderboard.queryOptions({ eventId, type }, { staleTime: 60_000 }));
  const eventLabel = feedEventLabel(eventId, language);

  return (
    <SectionCard title={t("friends.board.title")} className={className}>
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <label htmlFor="friends-board-event" className="sr-only">{t("friends.board.event")}</label>
          <Select id="friends-board-event" className="min-w-0 flex-1" value={eventId} onChange={event => setEventId(event.target.value as LeaderboardEventId)}>
            {LEADERBOARD_EVENTS.map(id => <option key={id} value={id}>{feedEventLabel(id, language)}</option>)}
          </Select>
          <label htmlFor="friends-board-type" className="sr-only">{t("friends.board.type")}</label>
          <Select id="friends-board-type" className="w-28 shrink-0" value={type} onChange={event => setType(event.target.value as LeaderboardType)}>
            <option value="single">{t("friends.board.single")}</option>
            <option value="average">{t("friends.board.average")}</option>
          </Select>
        </div>
        {board.isError ? (
          <StatusFeedback tone="danger" onRetry={() => void board.refetch()}>{errorMessage(board.error, t)}</StatusFeedback>
        ) : board.isPending ? (
          <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
        ) : board.data.rows.length === 0 ? (
          <p className="m-0 text-sm text-muted">
            {board.data.friendCount === 0 ? t("friends.board.noFriends") : t("friends.board.empty", { event: eventLabel })}
          </p>
        ) : (
          <ol className="m-0 flex list-none flex-col p-0" aria-label={`${t("friends.board.title")} ${eventLabel}`}>
            {board.data.rows.map(row => (
              <li key={row.person.id} className={cn("flex items-center gap-3 rounded-xl px-2 py-2", row.isMe && "bg-surface-2")}>
                <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted">{row.rank}</span>
                <Link href={communityProfileHref(row.person.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
                  <PersonAvatar name={row.person.displayName} url={row.person.avatarUrl} />
                  <span className="truncate text-sm font-semibold text-ink">{row.isMe ? t("friends.board.you") : row.person.displayName}</span>
                </Link>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{feedTime(row.valueMs)}</span>
              </li>
            ))}
          </ol>
        )}
        <Button type="button" variant="soft" size="sm" className="self-start" onClick={() => setInviting(true)}>
          <UserPlus aria-hidden="true" />
          {t("friends.board.invite")}
        </Button>
      </div>
      {inviting ? <InviteFriendsDialog open onClose={() => setInviting(false)} eventId={eventId} /> : null}
    </SectionCard>
  );
}
