import { Trophy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime } from "@/lib/solveHistory";
import { meetsAo5Goal } from "../lib/profileProgress";

export function ProfileTimerStats({
  solveCount,
  best,
  ao5,
  reviewedLastLayer,
  goalMs,
  goalLabel,
}: {
  solveCount: number;
  best: number | null;
  ao5: number | null;
  reviewedLastLayer: number;
  goalMs: number | null | undefined;
  goalLabel: string;
}) {
  const { t } = useLanguage();
  return (
    <>
      <section className="grid grid-cols-2 gap-3 lg:gap-4 xl:grid-cols-4 max-md:gap-2 md:max-lg:grid-cols-4" aria-label={t("profile.statsLabel")}>
        {[
          [t("profile.statSolves"), String(solveCount), t("profile.statSolvesDetail"), "bg-surface text-ink"],
          [t("profile.statBest"), best === null ? "—" : formatSolveTime(best).replace(/^00:/, ""), t("profile.statBestDetail"), "bg-ink text-canvas"],
          [t("profile.statAo5"), ao5 === null ? "—" : formatSolveTime(ao5).replace(/^00:/, ""), t("profile.statAo5Detail"), "bg-tile-yellow text-on-tile-light"],
          [t("profile.statReview"), String(reviewedLastLayer), t("profile.statReviewDetail"), "bg-surface text-ink"],
        ].map(([label, value, detail, tone]) => (
          <div key={label} className={`min-w-0 rounded-card p-5 sm:p-6 xl:p-5 2xl:p-6 max-md:rounded-panel max-md:px-4 max-md:py-3 md:max-lg:p-4 ${tone}`}>
            <p className="m-0 text-xs font-semibold opacity-80">{label}</p>
            <p className="m-0 mt-2 font-display text-2xl font-bold max-md:mt-1 tabular-nums tracking-tight sm:text-4xl md:max-lg:text-3xl xl:text-3xl 2xl:text-4xl">{value}</p>
            <p className="m-0 mt-1 text-xs opacity-80 max-md:hidden">{detail}</p>
          </div>
        ))}
      </section>

      {meetsAo5Goal(ao5, goalMs) ? (
        <section
          className="rounded-panel px-4 py-3 text-sm bg-success-soft text-ink flex flex-wrap items-center justify-between gap-4"
          role="status"
        >
          <div>
            <h2 className="text-base font-semibold tracking-tight mb-1">
              <Trophy className="mr-2" />
              {t("profile.goalReachedTitle", { goal: goalLabel })}
            </h2>
            <p className="mb-0">
              {t("profile.goalReachedPrefix")}{" "}
              <strong>{formatSolveTime(ao5 ?? 0)}</strong>
              {t("profile.goalReachedSuffix")}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide bg-success text-on-success text-base">
            {t("profile.goalReachedBadge")}
          </span>
        </section>
      ) : null}
    </>
  );
}
