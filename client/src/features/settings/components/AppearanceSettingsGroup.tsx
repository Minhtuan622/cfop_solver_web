import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { ColorCustomizer } from "./ColorCustomizer";
import { SettingRow } from "./SettingRow";
import { SettingSheetRow } from "./SettingSheetRow";
import { LayoutSettingsSection } from "./LayoutSettingsSection";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
import { useLanguage } from "@/contexts/LanguageContext";
import { SectionCard } from "@/components/ui/StudioUI";
import { Button } from "@/components/ui/Button";
import { readExperience, writeExperience, type Experience } from "@/lib/experience";
import { useState } from "react";

function ExperienceSwitch() {
  const { t } = useLanguage();
  const [value, setValue] = useState<Experience | null>(readExperience);
  return (
    <div className="flex gap-2" role="group" aria-label={t("settings.experience")}>
      {(["new", "fast"] as const).map(id => (
        <Button
          key={id}
          size="sm"
          variant={value === id ? "selected" : "secondary"}
          aria-pressed={value === id}
          onClick={() => {
            writeExperience(id);
            setValue(id);
          }}
        >
          {t(`settings.experience.${id}`)}
        </Button>
      ))}
    </div>
  );
}

export function AppearanceSettingsGroup() {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");

  // Điện thoại: ngôn ngữ và giao diện sáng/tối nằm ở thẻ tài khoản trong tab "Thêm".
  if (phone)
    return (
      <div className="flex flex-col gap-4">
        <SectionCard title={t("settings.group.appearance")}>
          <SettingSheetRow label={t("settings.colors")} help={t("settings.colorsHelp")}>
            {() => <ColorCustomizer />}
          </SettingSheetRow>
        </SectionCard>
        <LayoutSettingsSection />
      </div>
    );

  return (
    <div className="flex flex-col gap-5">
    <SectionCard
      title={t("settings.group.appearance")}
      description={t("settings.group.appearanceHelp")}
    >
      <div className="flex flex-col gap-6">
        <SettingRow label={t("settings.language")} help={t("settings.languageHelp")}>
          <LanguageSwitcher />
        </SettingRow>
        <SettingRow label={t("settings.experience")} help={t("settings.experienceHelp")}>
          <ExperienceSwitch />
        </SettingRow>
        <SettingRow label={t("settings.theme")} help={t("settings.themeHelp")}>
          <ThemeSwitcher />
        </SettingRow>
        <div className="flex flex-col gap-3">
          <div>
            <p className="mb-0 text-sm font-medium text-ink">{t("settings.colors")}</p>
            <p className="mb-0 mt-0.5 text-xs leading-relaxed text-muted">{t("settings.colorsHelp")}</p>
          </div>
          <ColorCustomizer />
        </div>
      </div>
    </SectionCard>
    <LayoutSettingsSection />
    </div>
  );
}
