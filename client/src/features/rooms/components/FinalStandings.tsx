import { useLanguage } from "@/contexts/LanguageContext";
import { competitionResultLabel } from "@/features/competition";
import { Trophy } from "@/components/ui/Icon";
import { formatSolveTime } from "@/lib/solveHistory";
import type { TimerEventId } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";
import type { RoomStanding } from "../lib/roomTypes";
import { CopyStandingsButton } from "./CopyStandingsButton";
import { RankMark } from "@/components/ui/RankMark";

type Props = { eventId: TimerEventId; standings: RoomStanding[]; accountId: number | undefined; title: string; /** Cách tính ra con số ở cột phải. */ rule?: string };

/** Bảng chung cuộc ngay giữa trang khi phòng kết thúc, cho màn hình không có cột bảng điểm. */
export function FinalStandings({ eventId, standings, accountId, title, rule }: Props) {
  const { t } = useLanguage();
  const resultOf = (player: RoomStanding) =>
    eventId === "333mbf"
      ? competitionResultLabel(player.lastResult, eventId, t)
      : typeof player.score === "number"
        ? formatSolveTime(player.score)
        : player.score === null
          ? "DNF"
          : "—";
  const myRank = standings.findIndex(player => player.accountId === accountId) + 1;
  return (
    <section aria-label={t("rooms.final.title")} className="rounded-card bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 className="m-0 text-base font-semibold tracking-tight text-muted">{t("rooms.final.title")}</h2>
        {myRank ? <span className="shrink-0 text-sm font-semibold text-ink">{t("rooms.final.myRank", { rank: myRank, total: standings.length })}</span> : null}
      </div>
      {rule ? <p className="mb-2 mt-0 px-1 text-xs text-muted">{rule}</p> : null}
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {standings.map((player, index) =>
          index === 0 ? (
            <li key={player.accountId} className={cn("mb-1 flex items-center gap-3 rounded-panel px-3 py-4", player.accountId === accountId ? "bg-primary-soft" : "bg-surface-2")}>
              <Trophy className="shrink-0 text-3xl text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words font-display text-lg font-bold tracking-tight text-ink sm:text-xl">
                {player.displayName}
                {player.accountId === accountId ? <span className="ml-2 font-sans text-xs font-semibold text-muted">{t("rooms.final.you")}</span> : null}
              </span>
              <strong className="shrink-0 font-display text-2xl tabular-nums sm:text-3xl text-ink">{resultOf(player)}</strong>
            </li>
          ) : (
            <li key={player.accountId} className={cn("flex items-center gap-3 rounded-panel px-3 py-2.5 text-sm", player.accountId === accountId ? "bg-primary-soft" : "bg-surface-2")}>
              <RankMark rank={index + 1} />
              <span className="min-w-0 flex-1 truncate font-semibold text-ink">{player.displayName}</span>
              {player.accountId === accountId ? <span className="shrink-0 text-xs font-semibold text-muted">{t("rooms.final.you")}</span> : null}
              <strong className="shrink-0 tabular-nums text-ink">{resultOf(player)}</strong>
            </li>
          ),
        )}
      </ol>
      <CopyStandingsButton eventId={eventId} standings={standings} title={title} />
    </section>
  );
}
