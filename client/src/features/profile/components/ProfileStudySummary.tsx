import { useLanguage } from "@/contexts/LanguageContext";

export function ProfileStudySummary({
  dueMemoCount,
  streakDays,
  bldReviewedCount,
  lastLayerCount,
}: {
  dueMemoCount: number;
  streakDays: number;
  bldReviewedCount: number;
  lastLayerCount: number;
}) {
  const { t } = useLanguage();
  return (
    <div className="rounded-card bg-surface">
      <div className="p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight mb-4">
          {t("profile.studyTitle")}
        </h2>
        <div className="bg-transparent">
          <div className="block px-4 py-3 text-sm px-0 flex justify-between">
            <span>{t("profile.studyBldDue")}</span>
            <strong>{dueMemoCount}</strong>
          </div>
          <div className="block px-4 py-3 text-sm px-0 flex justify-between">
            <span>{t("profile.studyBldStreak")}</span>
            <strong>
              {t("profile.studyBldStreakValue", {
                count: streakDays,
              })}
            </strong>
          </div>
          <div className="block px-4 py-3 text-sm px-0 flex justify-between">
            <span>{t("profile.studyBldReviewed")}</span>
            <strong>{bldReviewedCount}</strong>
          </div>
          <div className="block px-4 py-3 text-sm px-0 flex justify-between">
            <span>{t("profile.studyLastLayer")}</span>
            <strong>{lastLayerCount}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
