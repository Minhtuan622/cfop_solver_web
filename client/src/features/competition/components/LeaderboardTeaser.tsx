import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

/** Top 3 tuần này kèm hạng của bạn (nếu đã đăng nhập và nằm trong bảng). Hiện ở sảnh Thi đấu. */
export function LeaderboardTeaser({ className }: { className?: string }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const query = useQuery(trpc.competition.leaderboard.queryOptions(
    { period: "week", eventId: null },
    { retry: false }
  ));
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { retry: false, staleTime: 30_000 }));
  const players = query.data?.players ?? [];
  const top = players.slice(0, 3);
  const mine = account.data ? players.find(player => player.accountId === account.data?.id) : undefined;
  return (
    <section className={cn("rounded-card bg-surface p-4 sm:p-5", className)} aria-label={t("competition.teaser.title")}>
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 className="mb-0 text-base font-semibold tracking-tight text-ink">{t("competition.teaser.title")}</h2>
        <Link href="/competition" className={buttonClass("link", "sm")}>
          {t("competition.teaser.viewAll")} →
        </Link>
      </div>
      {query.isLoading ? (
        <p className="mb-0 mt-3 px-1 text-sm text-muted">{t("competition.loading")}</p>
      ) : top.length ? (
        <ol className="m-0 mt-2 list-none p-0">
          {top.map((player, index) => (
            <li key={player.accountId}>
              <Link
                href={`/competition/player/${player.accountId}`}
                className="flex items-center gap-3 rounded-panel px-2 py-2 text-sm no-underline transition-colors hover:bg-surface-2"
              >
                <span
                  className={cn(
                    "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    index === 0 ? "bg-primary text-on-primary" : "bg-surface-2 text-ink"
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold text-ink">{player.displayName}</span>
                <span className="tabular-nums text-muted">{t("competition.filter.points", { points: player.points })}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mb-0 mt-3 px-1 text-sm text-muted">{t("competition.teaser.empty")}</p>
      )}
      {mine ? (
        <p className="mb-0 mt-2 rounded-panel bg-surface-2 px-3 py-2 text-xs text-muted">
          {t("competition.teaser.myRank", { rank: mine.rank, points: mine.points })}
        </p>
      ) : null}
    </section>
  );
}
