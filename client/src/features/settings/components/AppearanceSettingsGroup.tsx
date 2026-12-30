import { LanguageSwitcher } from "@/components/nav/LanguageSwitcher";
import { ThemeSwitcher } from "@/components/nav/ThemeSwitcher";
import { ColorCustomizer } from "./ColorCustomizer";
import { StylePicker } from "./StylePicker";
import { useTheme } from "@/contexts/ThemeContext";
import { BackgroundImageSetting } from "./BackgroundImageSetting";
import { SettingRow } from "./SettingRow";
import { SettingChoiceRow, SettingSheetButton, SettingSheetRow } from "./SettingSheetRow";
import {
  DECOR_CHOICES,
  REGION_CHOICES,
  guessedAudience,
  parseDecorChoice,
  parseRegionChoice,
  useDecorChoice,
  useRegionChoice,
  writeDecorChoice,
  writeRegionChoice,
} from "@/lib/season";
import { Select } from "@/components/ui/Select";
import { LayoutSettingsSection } from "./LayoutSettingsSection";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useLanguage } from "@/contexts/LanguageContext";
import { SectionCard } from "@/components/ui/StudioUI";
import { Button } from "@/components/ui/Button";
import { readExperience, writeExperience, type Experience } from "@/lib/experience";
import { useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { useNavCustom } from "@/lib/navCustom";
import { NavItemsEditor } from "./NavItemsEditor";
import { NAV_STYLES, TABLET_NAV_POSITIONS, tabletPlacement, useNavMode, useNavStyle, useTabletNavPosition, type TabletNavPosition } from "@/lib/navLayout";

/** Chỗ đặt navbar; chỉ hiện trên máy tính bảng (máy tính luôn ở trên, điện thoại dùng thanh dưới). */
function TabletNavPositionSwitch() {
  const { t } = useLanguage();
  const [chosen, setPosition] = useTabletNavPosition();
  const [navStyle] = useNavStyle();
  const position = tabletPlacement(navStyle, chosen);
  const positions: readonly TabletNavPosition[] = navStyle === "side" ? ["left", "right"] : TABLET_NAV_POSITIONS;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t("nav.position.label")}>
      {positions.map(id => (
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

function NavStyleSwitch() {
  const { t } = useLanguage();
  const [navStyle, setNavStyle] = useNavStyle();
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t("nav.style.label")}>
      {NAV_STYLES.map(id => (
        <Button
          key={id}
          size="sm"
          variant={navStyle === id ? "selected" : "secondary"}
          aria-pressed={navStyle === id}
          onClick={() => setNavStyle(id)}
        >
          {t(`nav.style.${id}`)}
        </Button>
      ))}
    </div>
  );
}

/** "Mặc định" hay "Đã tùy chỉnh", tính riêng cho thanh của máy đang dùng. */
function useNavItemsState() {
  const { t } = useLanguage();
  const custom = useNavCustom();
  const phone = useNavMode() === "phone";
  const changed = phone ? Boolean(custom.tabs) : custom.hidden.length > 0 || custom.pinned.length > 0;
  return t(changed ? "nav.custom.changed" : "nav.custom.default");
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

function SeasonDecorSelect() {
  const { t } = useLanguage();
  const choice = useDecorChoice();
  return (
    <Select className="w-48 max-w-full" aria-label={t("settings.season")} value={choice} onChange={event => writeDecorChoice(parseDecorChoice(event.target.value))}>
      {DECOR_CHOICES.map(id => (
        <option key={id} value={id}>{t(`settings.season.${id}`)}</option>
      ))}
    </Select>
  );
}

/** Tên các bộ ngày lễ; mục tự đoán ghi luôn đang đoán ra bộ nào. */
function useRegionOptions() {
  const { t, language } = useLanguage();
  const guessed = t(`settings.seasonRegion.${guessedAudience(language)}`);
  return REGION_CHOICES.map(id => ({ value: id, label: t(`settings.seasonRegion.${id}`, { region: guessed }) }));
}

function SeasonRegionSelect() {
  const { t } = useLanguage();
  const region = useRegionChoice();
  const options = useRegionOptions();
  return (
    <Select className="w-48 max-w-full" aria-label={t("settings.seasonRegion")} value={region} onChange={event => writeRegionChoice(parseRegionChoice(event.target.value))}>
      {options.map(option => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </Select>
  );
}

export function AppearanceSettingsGroup() {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const tablet = useNavMode() === "tablet";
  const [navStyle, setNavStyle] = useNavStyle();
  const { style } = useTheme();
  const decor = useDecorChoice();
  const region = useRegionChoice();
  const regionOptions = useRegionOptions();
  const navItemsState = useNavItemsState();
  // Một bảng dùng chung cho hai bố cục: xoay máy khi đang chọn mục thì bảng vẫn mở.
  const [navItemsOpen, setNavItemsOpen] = useState(false);
  const navItemsOpener = useRef<HTMLButtonElement>(null);
  const navItemsSheet = (
    <Sheet key="nav-items" open={navItemsOpen} onOpenChange={setNavItemsOpen} title={t("nav.custom.label")} closeLabel={t("common.close")} returnFocusRef={navItemsOpener}>
      <div className="px-2 pt-1">
        <NavItemsEditor />
      </div>
    </Sheet>
  );

  // Điện thoại: ngôn ngữ và giao diện sáng/tối nằm ở thẻ tài khoản trong tab "Thêm".
  if (phone)
    return (
      <>
      <div className="flex flex-col gap-4">
        <SectionCard title={t("settings.group.appearance")}>
          <div className="flex flex-col gap-2">
            <SettingSheetRow label={t("settings.style")} help={t("settings.styleHelp")} value={t(`settings.style.${style}`)}>
              {close => <StylePicker onPick={close} />}
            </SettingSheetRow>
            <SettingChoiceRow
              label={t("nav.style.label")}
              help={t("nav.style.hint")}
              value={navStyle}
              options={NAV_STYLES.map(id => ({ value: id, label: t(`nav.style.${id}`) }))}
              onChange={setNavStyle}
            />
            <SettingSheetButton ref={navItemsOpener} label={t("nav.custom.label")} value={navItemsState} onClick={() => setNavItemsOpen(true)} />
            <SettingChoiceRow
              label={t("settings.season")}
              help={t("settings.seasonHelp")}
              value={decor}
              options={DECOR_CHOICES.map(id => ({ value: id, label: t(`settings.season.${id}`) }))}
              onChange={writeDecorChoice}
            />
            {decor === "auto" ? (
              <SettingChoiceRow
                label={t("settings.seasonRegion")}
                help={t("settings.seasonRegionHelp")}
                value={region}
                options={regionOptions}
                onChange={writeRegionChoice}
              />
            ) : null}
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
      {navItemsSheet}
      </>
    );

  return (
    <>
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
          <SeasonDecorSelect />
        </SettingRow>
        {decor === "auto" ? (
          <SettingRow label={t("settings.seasonRegion")} help={t("settings.seasonRegionHelp")}>
            <SeasonRegionSelect />
          </SettingRow>
        ) : null}
        <SettingRow label={t("nav.style.label")} help={t("nav.style.hint")}>
          <NavStyleSwitch />
        </SettingRow>
        <SettingRow label={t("nav.custom.label")} help={t("nav.custom.help")}>
          <Button ref={navItemsOpener} size="sm" variant="secondary" aria-haspopup="dialog" onClick={() => setNavItemsOpen(true)}>
            {t("nav.custom.edit")}
          </Button>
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
    {navItemsSheet}
    </>
  );
}
