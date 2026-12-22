import { ReviewReminderSetting } from "./ReviewReminderSetting";
import { SettingRow } from "./SettingRow";
import { SettingSheetRow } from "./SettingSheetRow";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useLanguage } from "@/contexts/LanguageContext";
import { SectionCard } from "@/components/ui/StudioUI";
import { Input } from "@/components/ui/FormControls";

export function StudySettingsGroup({
  dailyGoal,
  onDailyGoalChange,
}: {
  dailyGoal: number;
  onDailyGoalChange: (next: number) => void;
}) {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");

  if (phone)
    return (
      <SectionCard title={t("settings.group.study")}>
        <div className="flex flex-col gap-2">
          <SettingSheetRow label={t("settings.dailyGoal")} value={dailyGoal} help={t("settings.dailyGoalHelp")}>
            {() => (
              <Input
                id="setting-daily-goal"
                aria-label={t("settings.dailyGoal")}
                type="number"
                min={1}
                max={200}
                value={dailyGoal}
                onChange={event =>
                  onDailyGoalChange(Math.max(1, Math.min(200, Number(event.target.value) || 1)))
                }
              />
            )}
          </SettingSheetRow>
          <ReviewReminderSetting />
        </div>
      </SectionCard>
    );

  return (
    <SectionCard
      title={t("settings.group.study")}
      description={t("settings.group.studyHelp")}
    >
      <div className="flex flex-col gap-4">
        <SettingRow
          label={t("settings.dailyGoal")}
          help={t("settings.dailyGoalHelp")}
          htmlFor="setting-daily-goal"
        >
          <Input
            id="setting-daily-goal"
            className="w-28"
            type="number"
            min={1}
            max={200}
            value={dailyGoal}
            onChange={event =>
              onDailyGoalChange(
                Math.max(1, Math.min(200, Number(event.target.value) || 1))
              )
            }
          />
        </SettingRow>
        <ReviewReminderSetting />
      </div>
    </SectionCard>
  );
}
