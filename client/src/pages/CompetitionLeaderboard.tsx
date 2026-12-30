import { Link, useRoute } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { LeaderboardHome } from "@/features/competition/components/LeaderboardHome";
import { PlayerHistory } from "@/features/competition/components/PlayerHistory";

/** Mã người chơi trong đường dẫn bị sai: nói rõ, không lặng lẽ đổi sang trang khác. */
function InvalidPlayer() {
  const { t } = useLanguage();
  return (
    <div className={pageContainerClass("default")}>
      <div className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-12 text-center">
        <h1 className="m-0 text-xl font-semibold text-ink">{t("competition.player.invalidTitle")}</h1>
        <p className="m-0 text-sm text-muted">{t("competition.player.invalidDetail")}</p>
        <Link href="/leaderboard" className={buttonClass("primary", "md")}>
          {t("competition.player.toLeaderboard")}
        </Link>
      </div>
    </div>
  );
}

export default function CompetitionLeaderboard() {
  const [, params] = useRoute("/competition/player/:accountId");
  if (!params?.accountId) return <LeaderboardHome />;
  const playerId = /^\d+$/.test(params.accountId) ? Number(params.accountId) : 0;
  return Number.isSafeInteger(playerId) && playerId > 0 ? <PlayerHistory accountId={playerId} /> : <InvalidPlayer />;
}
