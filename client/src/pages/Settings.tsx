import { useState } from "react";
import { Check, RotateCcw } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/StudioUI";
import { AccountIdentitiesCard } from "@/features/profile";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import {
  AppearanceSettingsGroup,
  DEFAULT_SETTINGS_GROUP,
  SettingsGroupTabs,
  SolverSettingsGroup,
  StudySettingsGroup,
  TimerSettingsGroup,
  useSettingsState,
  visibleSettingsGroups,
  type SettingsGroupId,
} from "@/features/settings";

export default function Settings() {
  const { t } = useLanguage();
  const [activeGroup, setActiveGroup] = useState<SettingsGroupId>(
    DEFAULT_SETTINGS_GROUP
  );
  const state = useSettingsState();
  const trpc = useTRPC();
  const { data: signedInAccount } = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 60_000,
    retry: false,
  }));

  const groups = visibleSettingsGroups(Boolean(signedInAccount));
  const saveLabel =
    state.saveState === "saving"
      ? t("settings.saving")
      : state.saveState === "saved"
        ? t("settings.saved")
        : t("settings.autoSave");

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
      <PageHeader
        title={t("settings.title")}
        description={t("settings.subtitle")}
        compactOnMobile
        actions={
          <span
            className={`text-sm text-muted inline-flex items-center gap-1${state.saveState === "idle" ? " max-sm:hidden" : ""}`}
            role="status"
            aria-live="polite"
          >
            {state.saveState === "saved" ? (
              <Check className="text-base" />
            ) : null}
            {saveLabel}
          </span>
        }
      />
      <div className="grid grid-cols-12 gap-4 sm:gap-6">
        <div className="col-span-12 lg:col-span-3">
          <SettingsGroupTabs
            groups={groups}
            activeId={activeGroup}
            onSelect={setActiveGroup}
            label={t("settings.groups")}
          />
        </div>
        <div className="col-span-12 lg:col-span-9">
          {groups.map(group => (
            <div
              key={group.id}
              role="tabpanel"
              id={`settings-panel-${group.id}`}
              aria-labelledby={`settings-tab-${group.id}`}
              hidden={group.id !== activeGroup}
            >
              {group.id === "solver" ? (
                <SolverSettingsGroup
                  solver={state.solver}
                  onChange={state.updateSolver}
                  onToggleExcluded={state.toggleExcluded}
                />
              ) : null}
              {group.id === "timer" ? (
                <TimerSettingsGroup
                  sound={state.sound}
                  voice={state.voice}
                  metronome={state.metronome}
                  metronomeBpm={state.metronomeBpm}
                  hideRunningTime={state.hideRunningTime}
                  haptics={state.haptics}
                  keepAwake={state.keepAwake}
                  scrambleSize={state.scrambleSize}
                  onSoundChange={state.setSound}
                  onVoiceChange={state.setVoice}
                  onMetronomeChange={state.setMetronome}
                  onMetronomeBpmChange={state.setMetronomeBpm}
                  onHideRunningTimeChange={state.setHideRunningTime}
                  onHapticsChange={state.setHaptics}
                  onKeepAwakeChange={state.setKeepAwake}
                  onScrambleSizeChange={state.setScrambleSize}
                />
              ) : null}
              {group.id === "study" ? (
                <StudySettingsGroup
                  dailyGoal={state.dailyGoal}
                  onDailyGoalChange={state.setDailyGoal}
                />
              ) : null}
              {group.id === "appearance" ? <AppearanceSettingsGroup /> : null}
              {group.id === "account" ? <AccountIdentitiesCard /> : null}
            </div>
          ))}
          <div className="mt-3 flex justify-center sm:justify-end">
          <Button
            variant="link"
            size="sm"
            className="bg-transparent p-0 text-primary hover:underline px-3 py-1.5 text-xs text-muted "
            type="button"
            onClick={state.reset}
          >
            <RotateCcw className="text-base mr-1" />
            {t("settings.restoreDefaults")}
          </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
