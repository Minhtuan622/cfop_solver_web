import { LanguageSwitcher } from "@/components/nav/LanguageSwitcher";
import { ThemeSwitcher } from "@/components/nav/ThemeSwitcher";
import { ColorCustomizer } from "./ColorCustomizer";
import { StylePicker } from "./StylePicker";
import { useTheme } from "@/contexts/ThemeContext";
import { BackgroundImageSetting } from "./BackgroundImageSetting";
import { SettingRow } from "./SettingRow";
import { SettingChoiceRow, SettingSheetRow } from "./SettingSheetRow";
import { DECOR_CHOICES, useDecorChoice, writeDecorChoice } from "@/lib/season";
import { LayoutSettingsSection } from "./LayoutSettingsSection";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useLanguage } from "@/contexts/LanguageContext";
import { SectionCard } from "@/components/ui/StudioUI";
import { Button } from "@/components/ui/Button";
import { readExperience, writeExperience, type Experience } from "@/lib/experience";
import { useState } from "react";
import { TABLET_NAV_POSITIONS, useNavMode, useTabletNavPosition } from "@/lib/navLayout";

/** Chỗ đặt navbar; chỉ hiện trên máy tính bảng (máy tính luôn ở trên, điện thoại dùng thanh dưới). */
function TabletNavPositionSwitch() {
  const { t } = useLanguage();
  const [position, setPosition] = useTabletNavPosition();
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t("nav.position.label")}>
      {TABLET_NAV_POSITIONS.map(id => (
        <Button
          key={id}
          size="sm"
          variant={position === id ? "selected" : "secondary"}
          aria-pressed={position === id}
          onClick={() => setPosition(id)}
        >
          {t(`nav.position.${id}`)}
        </Button>
      ))}
    </div>
  );
}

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

function SeasonDecorSwitch() {
  const { t } = useLanguage();
  const choice = useDecorChoice();
  return (
    <div className="flex flex-wrap justify-end gap-2" role="group" aria-label={t("settings.season")}>
      {DECOR_CHOICES.map(id => (
        <Button
          key={id}
          size="sm"
          variant={choice === id ? "selected" : "secondary"}
          aria-pressed={choice === id}
          onClick={() => writeDecorChoice(id)}
        >
          {t(`settings.season.${id}`)}
        </Button>
      ))}
    </div>
  );
}

export function AppearanceSettingsGroup() {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const tablet = useNavMode() === "tablet";
  const { style } = useTheme();
  const decor = useDecorChoice();

  // Điện thoại: ngôn ngữ và giao diện sáng/tối nằm ở thẻ tài khoản trong tab "Thêm".
  if (phone)
    return (
      <div className="flex flex-col gap-4">
        <SectionCard title={t("settings.group.appearance")}>
          <div className="flex flex-col gap-2">
            <SettingSheetRow label={t("settings.style")} help={t("settings.styleHelp")} value={t(`settings.style.${style}`)}>
              {close => <StylePicker onPick={close} />}
            </SettingSheetRow>
            <SettingChoiceRow
              label={t("settings.season")}
              help={t("settings.seasonHelp")}
              value={decor}
              options={DECOR_CHOICES.map(id => ({ value: id, label: t(`settings.season.${id}`) }))}
              onChange={writeDecorChoice}
            />
            <SettingSheetRow label={t("settings.colors")} help={t("settings.colorsHelp")}>
              {() => <ColorCustomizer />}
            </SettingSheetRow>
            <SettingSheetRow label={t("settings.background")} help={t("settings.backgroundHelp")}>
              {() => <BackgroundImageSetting />}
            </SettingSheetRow>
          </div>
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
            <p className="mb-0 text-sm font-medium text-ink">{t("settings.style")}</p>
            <p className="mb-0 mt-0.5 text-xs leading-relaxed text-muted">{t("settings.styleHelp")}</p>
          </div>
          <StylePicker />
        </div>
        <SettingRow label={t("settings.season")} help={t("settings.seasonHelp")}>
          <SeasonDecorSwitch />
        </SettingRow>
        {tablet ? (
          <SettingRow label={t("nav.position.label")} help={t("nav.position.hint")}>
            <TabletNavPositionSwitch />
          </SettingRow>
        ) : null}
        <div className="flex flex-col gap-3">
          <div>
            <p className="mb-0 text-sm font-medium text-ink">{t("settings.colors")}</p>
            <p className="mb-0 mt-0.5 text-xs leading-relaxed text-muted">{t("settings.colorsHelp")}</p>
          </div>
          <ColorCustomizer />
        </div>
        <div className="flex flex-col gap-3">
          <div>
            <p className="mb-0 text-sm font-medium text-ink">{t("settings.background")}</p>
            <p className="mb-0 mt-0.5 text-xs leading-relaxed text-muted">{t("settings.backgroundHelp")}</p>
          </div>
          <BackgroundImageSetting />
        </div>
      </div>
    </SectionCard>
    <LayoutSettingsSection />
    </div>
  );
}
