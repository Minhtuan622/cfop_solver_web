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
      <section
        className="grid grid-cols-2 gap-x-6 gap-y-6 py-2 text-center sm:flex sm:flex-wrap sm:justify-center sm:gap-x-10"
        aria-label={t("profile.statsLabel")}
      >
        {[
          [t("profile.statSolves"), String(solveCount), t("profile.statSolvesDetail")],
          [t("profile.statBest"), best === null ? "—" : formatSolveTime(best), t("profile.statBestDetail")],
          [t("profile.statAo5"), ao5 === null ? "—" : formatSolveTime(ao5), t("profile.statAo5Detail")],
          [t("profile.statReview"), String(reviewedLastLayer), t("profile.statReviewDetail")],
        ].map(([label, value, detail]) => (
          <div key={label} className="min-w-28">
            <p className="m-0 text-xs font-semibold text-muted">{label}</p>
            <p className="m-0 mt-1 font-display text-3xl font-bold tabular-nums tracking-tight text-ink sm:text-4xl">{value}</p>
            <p className="m-0 mt-1 text-xs text-muted">{detail}</p>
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
