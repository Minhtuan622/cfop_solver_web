import { Fragment, useEffect, useRef, useState } from "react";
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
  SettingsSignInNotice,
  isSignedInOnlyGroup,
  useSettingsState,
  visibleSettingsGroups,
  type SettingsAccountStatus,
  type SettingsGroupId,
} from "@/features/settings";
import { cn } from "@/lib/utils";

/** Tiêu đề thẻ trùng tên với hàng đang mở ở màn hẹp nên chỉ để trình đọc màn hình thấy. */
const STACKED_PANEL_CLASS = "mt-2 [&>section:first-child>div:first-child>div>h2]:sr-only [&>div>section:first-child>div:first-child>div>h2]:sr-only";

type ResettableGroup = "solver" | "timer" | "study";
const isResettable = (group: SettingsGroupId): group is ResettableGroup => group === "solver" || group === "timer" || group === "study";

/** Cuối mỗi nhóm: thay đổi được lưu ở đâu, và nút đặt lại riêng nhóm này. */
function GroupFooter({ group, label, onReset }: { group: SettingsGroupId; label: string; onReset: (group: ResettableGroup) => () => void }) {
  const { t } = useLanguage();
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 sm:px-6">
      <p className="m-0 min-w-0 flex-1 basis-60 text-xs leading-relaxed text-muted">{t(`settings.scope.${group}`)}</p>
      {isResettable(group) ? (
        <Button size="xs" variant="ghost" className="coarse:min-h-11" onClick={() => toastWithUndo(t, t("settings.resetGroupDone", { group: label }), onReset(group))}>
          {t("settings.resetGroup", { group: label })}
        </Button>
      ) : null}
    </div>
  );
}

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
  // Nhóm cần đăng nhập mà liên kết trỏ tới vẫn nằm trong danh sách, kèm lời giải thích vì sao chưa mở được.
  const [askedGroup, setAskedGroup] = useState<SettingsGroupId | null>(
    () => SETTINGS_GROUPS.find(group => group.id === linkedGroup && isSignedInOnlyGroup(group.id))?.id ?? null
  );
  // Vừa bấm vào một hàng thì chỉ cuộn khi hàng đó bị đẩy khỏi màn hình; mở bằng liên kết thì đưa lên đầu.
  const openedByTap = useRef(false);
  // Deep links from global navigation must also work when Settings is already mounted.
  useEffect(() => {
    const group = SETTINGS_GROUPS.find(item => item.id === linkedGroup);
    if (!group) return;
    setActiveGroup(group.id);
    setOpenGroup(group.id);
    if (isSignedInOnlyGroup(group.id)) setAskedGroup(group.id);
  }, [linkedGroup]);
  const writeGroupToUrl = (group: SettingsGroupId | null) => {
    const url = new URL(window.location.href);
    if (group) url.searchParams.set("group", group);
    else url.searchParams.delete("group");
    window.history.replaceState(window.history.state, "", url);
  };
  const selectGroup = (group: SettingsGroupId) => {
    openedByTap.current = true;
    setActiveGroup(group);
    setOpenGroup(group);
    writeGroupToUrl(group);
  };
  const toggleGroup = (group: SettingsGroupId) => {
    if (openGroup !== group) return selectGroup(group);
    setOpenGroup(null);
    writeGroupToUrl(null);
  };
  const state = useSettingsState();
  useEffect(() => {
    const tapped = openedByTap.current;
    openedByTap.current = false;
    if (!stacked || !openGroup) return;
    const header = document.getElementById(`settings-header-${openGroup}`);
    if (!header) return;
    const { top, bottom } = header.getBoundingClientRect();
    if (tapped && top >= 0 && bottom <= window.innerHeight) return;
    header.scrollIntoView?.({ block: "start" });
  }, [stacked, openGroup]);
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 60_000,
    retry: false,
  }));
  const accountStatus: SettingsAccountStatus = account.data
    ? "signedIn"
    : account.isPending
      ? "pending"
      : account.isError
        ? "error"
        : "guest";
  const signedIn = accountStatus === "signedIn";

  const allowed = visibleSettingsGroups(signedIn);
  const groups = SETTINGS_GROUPS.filter(
    group => allowed.includes(group) || group.id === askedGroup || group.id === activeGroup
  );
  const saveLabel =
    state.saveState === "saving"
      ? t("settings.saving")
      : state.saveState === "saved"
        ? t("settings.saved")
        : state.saveState === "failed"
          ? t("settings.saveFailed")
        : t("settings.autoSave");

  return (
    <div className={pageContainerClass("wide", "max-md:pb-2")}>
      <PageSplit
        className="lg:!grid-cols-[18rem_minmax(0,48rem)] lg:justify-center xl:!gap-16"
        title={t("settings.title")}
        actions={
          <span
            className={`text-sm inline-flex items-center gap-1 ${state.saveState === "failed" ? "text-danger" : "text-muted"}${state.saveState === "idle" ? " hidden" : ""}`}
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
          {groups.map(group => {
            const open = openGroup === group.id;
            const locked = !signedIn && isSignedInOnlyGroup(group.id);
            return (
            <Fragment key={group.id}>
            {stacked ? (
              <button
                type="button"
                id={`settings-header-${group.id}`}
                onClick={() => toggleGroup(group.id)}
                aria-expanded={open}
                aria-controls={`settings-panel-${group.id}`}
                className="flex min-h-14 w-full scroll-mt-3 items-center justify-between gap-3 rounded-card bg-surface px-4 text-left font-display text-lg font-bold text-ink"
              >
                {t(group.labelKey)}
                <ChevronDown className={cn("shrink-0 text-base text-muted transition-transform", open && "rotate-180")} aria-hidden="true" />
              </button>
            ) : null}
            <div
              role={stacked ? "region" : "tabpanel"}
              id={`settings-panel-${group.id}`}
              aria-labelledby={stacked ? `settings-header-${group.id}` : `settings-tab-${group.id}`}
              hidden={stacked ? !open : group.id !== activeGroup}
              className={stacked ? STACKED_PANEL_CLASS : undefined}
            >
              {locked ? (
                <SettingsSignInNotice
                  status={accountStatus}
                  groupLabel={t(group.labelKey)}
                  onRetry={() => void account.refetch()}
                  onLeave={() => {
                    setAskedGroup(null);
                    selectGroup(DEFAULT_SETTINGS_GROUP);
                  }}
                />
              ) : null}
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
              {group.id === "privacy" && !locked ? <PrivacySettingsGroup /> : null}
              {group.id === "account" && !locked ? (
                <div className="flex flex-col gap-6">
                  <AccountIdentitiesCard />
                  <AccountSessionsCard />
                  <Link href="/profile?action=password" className={buttonClass("soft")}>{t("profile.changePassword")}</Link>
                </div>
              ) : null}
              {locked ? null : <GroupFooter group={group.id} label={t(group.labelKey)} onReset={state.reset} />}
            </div>
            </Fragment>
            );
          })}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 lg:justify-start">
          {stacked || (activeGroup !== "account" && activeGroup !== "privacy") ? (<>
          <Button
            variant="link"
            size="sm"
            className="bg-transparent p-0 text-primary hover:underline px-3 py-1.5 text-xs text-muted max-w-full whitespace-normal!"
            type="button"
            aria-describedby="settings-restore-scope"
            onClick={() => toastWithUndo(t, t("settings.restoreDone"), state.reset())}
          >
            <RotateCcw className="text-base mr-1" />
            {t("settings.restoreDefaults")}
          </Button>
          <Link href="/history?backup" className="inline-flex items-center px-3 py-1.5 coarse:min-h-11 text-xs font-medium text-primary hover:underline">
            {t("settings.backupLink")}
          </Link>
          <p id="settings-restore-scope" className="m-0 basis-full px-3 text-xs leading-relaxed text-muted max-lg:text-center">{t("settings.restoreScope")}</p>
          </>) : null}
          </div>
        </div>
      </div>
      </PageSplit>
    </div>
  );
}
