import { Fragment, useEffect, useState } from "react";
import { toastWithUndo } from "@/lib/toastWithUndo";
import { Link, useSearch } from "wouter";
import { Check, ChevronDown, RotateCcw } from "@/components/ui/Icon";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { AccountIdentitiesCard, AccountSessionsCard } from "@/features/profile";
import { useQuery } from "@tanstack/react-query";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button, buttonClass } from "@/components/ui/Button";
import {
  AppearanceSettingsGroup,
  PrivacySettingsGroup,
  DEFAULT_SETTINGS_GROUP,
  SETTINGS_GROUPS,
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
  // ?group=timer: nơi khác (vd. Tùy chọn của Bấm giờ) mở thẳng đúng nhóm.
  const linkedGroup = new URLSearchParams(useSearch()).get("group");
  const [activeGroup, setActiveGroup] = useState<SettingsGroupId>(
    () => SETTINGS_GROUPS.find(group => group.id === linkedGroup)?.id ?? DEFAULT_SETTINGS_GROUP
  );
  // Màn hẹp: mọi nhóm xếp liền nhau, khỏi phải mở menu rồi chọn nhóm mới thấy được lựa chọn cần đổi.
  const stacked = useMediaQuery("(max-width: 1023px)");
  // Màn hẹp: mỗi nhóm là một dòng, chạm vào thì mở ra; đổi mục nào cũng không phải cuộn dài.
  const [openGroup, setOpenGroup] = useState<SettingsGroupId | null>(
    () => SETTINGS_GROUPS.find(group => group.id === linkedGroup)?.id ?? null
  );
  // Deep links from global navigation must also work when Settings is already mounted.
  useEffect(() => {
    const group = SETTINGS_GROUPS.find(item => item.id === linkedGroup);
    if (!group) return;
    setActiveGroup(group.id);
    setOpenGroup(group.id);
  }, [linkedGroup]);
  const selectGroup = (group: SettingsGroupId) => {
    setActiveGroup(group);
    setOpenGroup(group);
    const url = new URL(window.location.href);
    url.searchParams.set("group", group);
    window.history.replaceState(window.history.state, "", url);
  };
  const state = useSettingsState();
  useEffect(() => {
    if (stacked && openGroup) document.getElementById(`settings-panel-${openGroup}`)?.scrollIntoView({ block: "start" });
  }, [stacked, openGroup]);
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
    <div className={pageContainerClass("wide", "max-md:pb-2")}>
      <PageSplit
        className="lg:!grid-cols-[18rem_minmax(0,48rem)] lg:justify-center xl:!gap-16"
        title={t("settings.title")}
        actions={
          <span
            className={`text-sm text-muted inline-flex items-center gap-1${state.saveState === "idle" ? " hidden" : ""}`}
            role="status"
            aria-live="polite"
          >
            {state.saveState === "saved" ? (
              <Check className="text-base" />
            ) : null}
            {saveLabel}
          </span>
        }
        side={
          stacked ? null : (
            <SettingsGroupTabs
              groups={groups}
              activeId={activeGroup}
              onSelect={selectGroup}
              label={t("settings.groups")}
            />
          )
        }
      >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2 lg:gap-0">
          {groups.map(group => (
            <Fragment key={group.id}>
            {stacked && openGroup !== group.id ? (
              <button type="button" onClick={() => selectGroup(group.id)} aria-expanded="false" className="flex min-h-14 w-full items-center justify-between gap-3 rounded-card bg-surface px-4 text-left font-display text-lg font-bold text-ink">
                {t(group.labelKey)}
                <ChevronDown className="shrink-0 text-base text-muted" aria-hidden="true" />
              </button>
            ) : null}
            <div
              role="tabpanel"
              id={`settings-panel-${group.id}`}
              aria-labelledby={`settings-tab-${group.id}`}
              hidden={stacked ? openGroup !== group.id : group.id !== activeGroup}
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
                  inspection={state.inspection}
                  holdMs={state.holdMs}
                  onInspectionChange={state.setInspection}
                  onHoldMsChange={state.setHoldMs}
                  sound={state.sound}
                  voice={state.voice}
                  metronome={state.metronome}
                  metronomeBpm={state.metronomeBpm}
                  hideRunningTime={state.hideRunningTime}
                  paceRunner={state.paceRunner}
                  haptics={state.haptics}
                  keepAwake={state.keepAwake}
                  scrambleSize={state.scrambleSize}
                  onSoundChange={state.setSound}
                  onVoiceChange={state.setVoice}
                  onMetronomeChange={state.setMetronome}
                  onMetronomeBpmChange={state.setMetronomeBpm}
                  onHideRunningTimeChange={state.setHideRunningTime}
                  onPaceRunnerChange={state.setPaceRunner}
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
              {group.id === "privacy" ? <PrivacySettingsGroup /> : null}
              {group.id === "account" ? (
                <div className="flex flex-col gap-6">
                  <AccountIdentitiesCard />
                  <AccountSessionsCard />
                  <Link href="/profile?action=password" className={buttonClass("soft")}>{t("profile.changePassword")}</Link>
                </div>
              ) : null}
            </div>
            </Fragment>
          ))}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 lg:justify-start">
          {stacked || (activeGroup !== "account" && activeGroup !== "privacy") ? (<>
          <Button
            variant="link"
            size="sm"
            className="bg-transparent p-0 text-primary hover:underline px-3 py-1.5 text-xs text-muted "
            type="button"
            onClick={() => toastWithUndo(t, t("settings.restoreDone"), state.reset())}
          >
            <RotateCcw className="text-base mr-1" />
            {t("settings.restoreDefaults")}
          </Button>
          <Link href="/history?backup" className="inline-flex items-center px-3 py-1.5 coarse:min-h-11 text-xs font-medium text-primary hover:underline">
            {t("settings.backupLink")}
          </Link>
          </>) : null}
          </div>
        </div>
      </div>
      </PageSplit>
    </div>
  );
}
