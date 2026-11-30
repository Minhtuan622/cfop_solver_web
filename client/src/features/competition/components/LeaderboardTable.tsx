import { Link } from "wouter";
import { LoadingTransition } from "@/components/ui/StudioUI";
import { PersonCircle } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";

export type LeaderboardPlayer = {
  accountId: number;
  displayName: string;
  avatarUrl: string | null;
  points: number;
  wins: number;
  rooms: number;
  rank: number;
};

function PlayerAvatar({ player, size }: { player: LeaderboardPlayer; size: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-3"
      style={{ width: size, height: size }}
    >
      {player.avatarUrl ? (
        <img src={player.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
      ) : (
        <PersonCircle className="text-muted" />
      )}
    </span>
  );
}

export function LeaderboardTable({
  players,
  myAccountId,
}: {
  players: LeaderboardPlayer[];
  /** Tô sáng dòng của người đang đăng nhập. */
  myAccountId?: number | null;
}) {
  const { t } = useLanguage();
  return (
    <LoadingTransition>
      <ol className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label={t("competition.podium.label")}>
        {players.map(player => {
          const mine = player.accountId === myAccountId;
          return (
            <li key={player.accountId}>
              <Link
                href={`/competition/player/${player.accountId}`}
                className={
                  "flex items-center gap-3 rounded-panel px-3 py-2.5 text-sm no-underline transition-colors " +
                  (mine ? "bg-primary-soft" : "hover:bg-surface-2")
                }
              >
                <span
                  className={
                    "w-7 shrink-0 text-center font-semibold tabular-nums " +
                    (player.rank <= 3 ? "text-primary" : "text-muted")
                  }
                >
                  {player.rank}
                </span>
                <PlayerAvatar player={player} size={32} />
                <span className="min-w-0 flex-1 truncate font-semibold text-ink">
                  {player.displayName}
                  {mine ? <span className="ml-1 font-normal text-muted">{t("competition.you")}</span> : null}
                </span>
                <span className="hidden text-xs text-muted sm:inline">
                  {t("competition.filter.winsRooms", { wins: player.wins, rooms: player.rooms })}
                </span>
                <span className="w-20 shrink-0 text-right font-semibold tabular-nums text-ink">
                  {t("competition.filter.points", { points: player.points })}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </LoadingTransition>
  );
}
