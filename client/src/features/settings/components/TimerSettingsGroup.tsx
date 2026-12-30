import { formatNumber, localeOf } from "@/lib/locale";
import { useLanguage } from "@/contexts/LanguageContext";
import { SectionCard, Switch } from "@/components/ui/StudioUI";
import { Select } from "@/components/ui/Select";
import { SettingRow } from "./SettingRow";
import { SettingChoiceRow } from "./SettingSheetRow";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { TIMER_HOLD_OPTIONS, parseTimerHold, type TimerHoldMs } from "@/lib/appSettings";

export function TimerSettingsGroup({
  inspection,
  holdMs,
  onInspectionChange,
  onHoldMsChange,
  sound,
  voice,
  metronome,
  metronomeBpm,
  hideRunningTime,
  paceRunner,
  haptics,
  keepAwake,
  scrambleSize,
  onSoundChange,
  onVoiceChange,
  onMetronomeChange,
  onMetronomeBpmChange,
  onHideRunningTimeChange,
  onPaceRunnerChange,
  onHapticsChange,
  onKeepAwakeChange,
  onScrambleSizeChange,
}: {
  inspection: boolean;
  holdMs: TimerHoldMs;
  onInspectionChange: (next: boolean) => void;
  onHoldMsChange: (next: TimerHoldMs) => void;
  sound: boolean;
  voice: boolean;
  metronome: boolean;
  metronomeBpm: number;
  hideRunningTime: boolean;
  paceRunner: boolean;
  haptics: boolean;
  keepAwake: boolean;
  scrambleSize: "sm" | "md" | "lg";
  onSoundChange: (next: boolean) => void;
  onVoiceChange: (next: boolean) => void;
  onMetronomeChange: (next: boolean) => void;
  onMetronomeBpmChange: (next: number) => void;
  onHideRunningTimeChange: (next: boolean) => void;
  onPaceRunnerChange: (next: boolean) => void;
  onHapticsChange: (next: boolean) => void;
  onKeepAwakeChange: (next: boolean) => void;
  onScrambleSizeChange: (next: "sm" | "md" | "lg") => void;
}) {
  const { language, t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const sizeOptions = [
    { value: "sm" as const, label: language === "vi" ? "Nhỏ" : "Small" },
    { value: "md" as const, label: language === "vi" ? "Vừa" : "Medium" },
    { value: "lg" as const, label: language === "vi" ? "Lớn" : "Large" },
  ];

  const holdOptions = TIMER_HOLD_OPTIONS.map(value => ({
    value: String(value),
    label: value ? `${formatNumber((value / 1000), localeOf(language))} ${t("settings.timerHoldSeconds")}` : t("settings.timerHoldOff"),
  }));

  return (
    <SectionCard
      title={t("settings.group.timer")}
      description={phone ? undefined : t("settings.group.timerHelp")}
    >
      <div className="flex flex-col gap-2 sm:gap-6">
        <Switch
          id="setting-inspection"
          checked={inspection}
          onChange={onInspectionChange}
          label={t("settings.inspection")}
          help={phone ? undefined : t("settings.inspectionHelp")}
        />
        {phone ? (
          <SettingChoiceRow
            label={t("settings.timerHold")}
            value={String(holdMs)}
            options={holdOptions}
            onChange={value => onHoldMsChange(parseTimerHold(value))}
          />
        ) : (
          <SettingRow label={t("settings.timerHold")} htmlFor="setting-timer-hold">
            <Select id="setting-timer-hold" className="w-40 max-w-full" value={String(holdMs)} onChange={event => onHoldMsChange(parseTimerHold(event.target.value))}>
              {holdOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </SettingRow>
        )}
        <Switch
          id="setting-sound"
          checked={sound}
          onChange={onSoundChange}
          label={t("settings.sound")}
          help={phone ? undefined : t("settings.soundHelp")}
        />
        <Switch
          id="setting-voice"
          checked={voice}
          onChange={onVoiceChange}
          label={t("settings.voice")}
          help={phone ? undefined : t("settings.voiceHelp")}
        />
        <Switch
          id="setting-metronome"
          checked={metronome}
          onChange={onMetronomeChange}
          label={t("settings.metronome")}
          help={phone ? undefined : t("settings.metronomeHelp")}
        />
        <label className="flex flex-col gap-2">
          <span className="flex items-center justify-between text-sm font-medium text-ink">
            {t("settings.metronomeBpm")}
            <strong className="tabular-nums">{metronomeBpm}</strong>
          </span>
          <input
            type="range"
            min={30}
            max={240}
            step={5}
            value={metronomeBpm}
            disabled={!metronome}
            onChange={event => onMetronomeBpmChange(Number(event.target.value))}
            aria-label={t("settings.metronomeBpm")}
            className="h-2 w-full accent-primary coarse:h-11 disabled:opacity-40"
          />
        </label>
        <Switch
          id="setting-hide-running-time"
          checked={hideRunningTime}
          onChange={onHideRunningTimeChange}
          label={t("settings.hideRunningTime")}
          help={phone ? undefined : t("settings.hideRunningTimeHelp")}
        />
        <Switch
          id="setting-timer-pace"
          checked={paceRunner}
          onChange={onPaceRunnerChange}
          label={t("settings.timerPace")}
          help={phone ? undefined : t("settings.timerPaceHelp")}
        />
        <Switch
          id="setting-timer-haptics"
          checked={haptics}
          onChange={onHapticsChange}
          label={t("settings.timerHaptics")}
          help={phone ? undefined : t("settings.timerHapticsHelp")}
        />
        <Switch
          id="setting-timer-keep-awake"
          checked={keepAwake}
          onChange={onKeepAwakeChange}
          label={t("settings.timerKeepAwake")}
          help={phone ? undefined : t("settings.timerKeepAwakeHelp")}
        />
        {phone ? (
          <SettingChoiceRow
            label={language === "vi" ? "Cỡ scramble" : "Scramble size"}
            value={scrambleSize}
            options={sizeOptions}
            onChange={onScrambleSizeChange}
          />
        ) : (
        <SettingRow
          label={language === "vi" ? "Cỡ scramble" : "Scramble size"}
          htmlFor="setting-scramble-size"
        >
          <Select
            id="setting-scramble-size"
            className="w-40 max-w-full"
            value={scrambleSize}
            onChange={event =>
              onScrambleSizeChange(event.target.value as "sm" | "md" | "lg")
            }
          >
            <option value="sm">{language === "vi" ? "Nhỏ" : "Small"}</option>
            <option value="md">{language === "vi" ? "Vừa" : "Medium"}</option>
            <option value="lg">{language === "vi" ? "Lớn" : "Large"}</option>
          </Select>
        </SettingRow>
        )}
      </div>
    </SectionCard>
  );
}
