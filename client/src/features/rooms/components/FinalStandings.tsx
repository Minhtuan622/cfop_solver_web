import { useLanguage } from "@/contexts/LanguageContext";
import { competitionResultLabel } from "@/features/competition";
import { Trophy } from "@/components/ui/Icon";
import { formatSolveTime } from "@/lib/solveHistory";
import type { TimerEventId } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";
import type { RoomStanding } from "../lib/roomTypes";
import { CopyStandingsButton } from "./CopyStandingsButton";

type Props = { eventId: TimerEventId; standings: RoomStanding[]; accountId: number | undefined; title: string };

/** Bảng chung cuộc ngay giữa trang khi phòng kết thúc, cho màn hình không có cột bảng điểm. */
export function FinalStandings({ eventId, standings, accountId, title }: Props) {
  const { t } = useLanguage();
  const resultOf = (player: RoomStanding) =>
    eventId === "333mbf"
      ? competitionResultLabel(player.lastResult, eventId, t)
      : typeof player.score === "number"
        ? formatSolveTime(player.score)
        : player.score === null
          ? "DNF"
          : "—";
  const [winner] = standings;
  return (
    <section aria-label={t("rooms.final.title")} className="rounded-card bg-surface p-4 sm:p-5">
      <h2 className="m-0 px-1 text-base font-semibold tracking-tight text-muted">{t("rooms.final.title")}</h2>
      {winner ? (
        <div className="py-6 text-center lg:py-10 short:py-2">
          <Trophy className="text-4xl text-primary" aria-hidden="true" />
          <p className="m-0 mt-2 break-words font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{winner.displayName}</p>
          <p className="m-0 mt-1 font-display text-6xl font-bold tabular-nums text-ink sm:text-7xl short:!text-4xl">{resultOf(winner)}</p>
        </div>
      ) : null}
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {standings.map((player, index) => (
          <li key={player.accountId} className={cn("flex items-center gap-3 rounded-panel px-3 py-2.5 text-sm", player.accountId === accountId ? "bg-primary-soft" : "bg-surface-2")}>
            <span className="w-6 shrink-0 text-center font-semibold tabular-nums text-muted">{index + 1}</span>
            <span className="min-w-0 flex-1 truncate font-semibold text-ink">{player.displayName}</span>
            <strong className="shrink-0 tabular-nums text-ink">{resultOf(player)}</strong>
          </li>
        ))}
      </ol>
      <CopyStandingsButton eventId={eventId} standings={standings} title={title} />
    </section>
  );
}
