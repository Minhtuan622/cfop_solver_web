import { Link } from "wouter";
import { LoadingTransition } from "@/components/ui/StudioUI";
import { PersonCircle } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { RankMark } from "@/components/ui/RankMark";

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
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-3 max-[359px]:hidden"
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
  onOpenPlayer,
}: {
  players: LeaderboardPlayer[];
  /** Tô sáng dòng của người đang đăng nhập. */
  myAccountId?: number | null;
  onOpenPlayer?: (accountId: number) => void;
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
                onClick={() => onOpenPlayer?.(player.accountId)}
                className={
                  "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-panel px-2 py-2.5 sm:gap-3 sm:px-3 text-sm no-underline transition-colors " +
                  (mine ? "bg-primary-soft" : "hover:bg-surface-2")
                }
              >
                <RankMark rank={player.rank} />
                <PlayerAvatar player={player} size={32} />
                <span className="min-w-0 flex-1 basis-24 truncate font-semibold text-ink">
                  {player.displayName}
                  {mine ? <span className="ml-1 font-normal text-muted">{t("competition.you")}</span> : null}
                </span>
                <span className="hidden text-xs text-muted sm:inline">
                  {t("competition.filter.winsRooms", { wins: player.wins, rooms: player.rooms })}
                </span>
                <span className="ml-auto min-w-14 shrink-0 text-right sm:w-20 font-semibold tabular-nums text-ink">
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
