import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { ProfileProgressChart } from "./ProfileProgressChart";
import type { ProfileProgressRange } from "../lib/profileProgress";

export function ProfileProgressCard({
  progressRange,
  onProgressRangeChange,
  data,
}: {
  progressRange: ProfileProgressRange;
  onProgressRangeChange: (range: ProfileProgressRange) => void;
  data: Parameters<typeof ProfileProgressChart>[0]["data"];
}) {
  const { t } = useLanguage();
  return (
    <section className="col-span-12 lg:col-span-8">
      <div className="rounded-card bg-surface h-full">
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap justify-between items-end gap-2 mb-6">
            <div>
              <h2 className="text-lg font-semibold tracking-tight mb-1">
                {t("profile.progressTitle")}
              </h2>
              <p className="text-muted text-sm mb-0">
                {t("profile.progressHint")}
              </p>
            </div>
            <Select
              aria-label={t("profile.progressRangeLabel")}
              className="w-32"
              value={progressRange}
              onChange={event => onProgressRangeChange(event.target.value as ProfileProgressRange)}
            >
              <option value="7d">{t("profile.range7d")}</option>
              <option value="30d">{t("profile.range30d")}</option>
              <option value="all">{t("profile.rangeAll")}</option>
            </Select>
          </div>
          <ProfileProgressChart data={data} />
        </div>
      </div>
    </section>
  );
}
