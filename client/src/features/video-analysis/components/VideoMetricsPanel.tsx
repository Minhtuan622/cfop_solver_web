import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { StatTile } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber, localeOf } from "@/lib/locale";
import { formatSolveTime } from "@/lib/solveHistory";
import type { ManualSession } from "../lib/manualSession";
import { videoMetrics } from "../lib/videoMetrics";

/** Review state is intentionally ephemeral, tied to the exact session object and source identity.
 * Every edit/import produces a new immutable session and requires fresh review. */
export function VideoMetricsPanel({ session, sourceKey, canReview, onSelect }: {
  session: ManualSession;
  sourceKey: string | null;
  canReview: boolean;
  onSelect: (index: number) => void;
}) {
  const { t, language } = useLanguage();
  const [reviewedSnapshot, setReviewedSnapshot] = useState<{ session: ManualSession; sourceKey: string | null } | null>(null);
  useEffect(() => {
    // A switch back to a previously reviewed source must not resurrect consent.
    setReviewedSnapshot(current => current && (current.session !== session || current.sourceKey !== sourceKey) ? null : current);
  }, [session, sourceKey]);
  const metrics = useMemo(() => videoMetrics(session), [session]);
  const eligible = canReview && metrics.timingValid;
  const reviewed = eligible && reviewedSnapshot?.session === session && reviewedSnapshot.sourceKey === sourceKey;
  const locale = localeOf(language);
  const count = (value: number | undefined) => value === undefined ? "—" : formatNumber(value, locale);
  const rate = reviewed && metrics.stmPerSecond !== null ? formatNumber(metrics.stmPerSecond, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—";
  const topGaps = reviewed && metrics.gaps ? [...metrics.gaps].sort((a, b) => b.durationMs - a.durationMs).slice(0, 5) : [];
  return (
    <section className="space-y-3 rounded-card bg-surface p-4 sm:p-5" aria-label={t("video.metrics.title")} data-testid="video-metrics">
      <h2 className="text-base font-semibold text-ink">{t("video.metrics.title")}</h2>
      <p className="text-sm text-muted">{t("video.metrics.scope")}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <StatTile label={t("video.metrics.etm")} value={count(metrics.counts?.etm)} compact />
        <StatTile label={t("video.metrics.stm")} value={count(metrics.counts?.stm)} compact />
        <StatTile label={t("video.metrics.rotations")} value={count(metrics.counts?.rotations)} compact />
        <StatTile label={t("video.metrics.markedTime")} value={metrics.markedDurationMs === null ? "—" : formatSolveTime(metrics.markedDurationMs)} compact />
        <div data-testid="video-metrics-rate"><StatTile label={t("video.metrics.rate")} value={rate} compact /></div>
      </div>
      <p className="text-xs leading-relaxed text-muted">{t("video.metrics.rules")}</p>
      {reviewed ? (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p role="status" className="min-w-0 flex-1 text-sm font-medium text-ink">{t("video.metrics.reviewed")}</p>
          <Button size="plain" variant="soft" className="min-h-11 px-3 text-sm" onClick={() => setReviewedSnapshot(null)}>{t("video.metrics.undoReview")}</Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm leading-relaxed text-muted">{t(eligible ? "video.metrics.reviewHint" : "video.metrics.notEligible")}</p>
          {eligible ? <Button type="button" size="plain" variant="soft" className="min-h-11 px-3 py-2 text-sm whitespace-normal text-left" onClick={() => setReviewedSnapshot({ session, sourceKey })}>{t("video.metrics.confirm")}</Button> : null}
        </div>
      )}
      {reviewed ? (
        <div className="space-y-2" data-testid="video-metrics-gaps">
          <h3 className="text-sm font-semibold">{t("video.metrics.gapTitle")}</h3>
          <p className="text-xs leading-relaxed text-muted">{t("video.metrics.gapRule")}</p>
          <p className="text-sm text-ink">{metrics.gaps === null ? t("video.metrics.gapUnavailable") : t("video.metrics.gapCount", { count: count(metrics.gaps.length) })}</p>
          {topGaps.length ? (
            <ul className="space-y-1">
              {topGaps.map(gap => (
                <li key={gap.afterIndex}>
                  <Button type="button" variant="soft" size="plain" className="min-h-11 w-full flex-wrap justify-between gap-1 rounded-field px-3 py-2 text-left text-sm" onClick={() => onSelect(gap.afterIndex)}>
                    <span>{t("video.metrics.gapAfterMove", { index: count(gap.afterIndex + 1), time: formatSolveTime(gap.startMs) })}</span>
                    <span className="tabular-nums">{formatSolveTime(gap.durationMs)}</span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <p className="text-xs leading-relaxed text-muted">{t("video.metrics.localOnly")}</p>
    </section>
  );
}
