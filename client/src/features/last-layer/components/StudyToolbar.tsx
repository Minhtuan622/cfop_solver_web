import { useState } from "react";
import { Check, ChevronDown } from "@/components/ui/Icon";
import { OptionsGroup, OptionsSheet } from "@/components/common/OptionsSheet";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { PillTabs } from "@/components/ui/DesignSystem";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import type { LaneProgressMap } from "../lib/studyLaneProgress";
import {
  STUDY_LANE_GROUPS,
  STUDY_LANE_LABEL_KEYS,
  groupOfLane,
  groupProgress,
  type StudyLane,
} from "../lib/studyLaneGroups";

export type { StudyLane } from "../lib/studyLaneGroups";

export type StudyToolbarProps = {
  lane: StudyLane;
  onLaneChange: (lane: StudyLane) => void;
  reviewedToday: number;
  dailyGoal: number;
  goalPercent: number;
  hint?: string;
  queueCount: number;
  masteredCount: number;
  catalogCount: number;
  progress?: LaneProgressMap;
  /** Desktop: render as a fragment of the page header row (group menu, lane pills, goal). */
  inline?: boolean;
};

export function StudyToolbar({
  lane,
  onLaneChange,
  reviewedToday,
  dailyGoal,
  goalPercent,
  queueCount,
  masteredCount,
  catalogCount,
  progress = {},
  inline = false,
}: StudyToolbarProps) {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const [pickerOpen, setPickerOpen] = useState(false);

  const activeGroup = groupOfLane(lane);
  const live =
    catalogCount > 0
      ? { lane, progress: { mastered: masteredCount, total: catalogCount } }
      : undefined;

  const choiceClass = (active: boolean) =>
    cn(
      "flex min-h-12 w-full items-center gap-3 rounded-panel px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
      active ? "bg-primary-soft font-semibold text-primary" : "bg-surface-2 text-ink hover:bg-surface-3"
    );

  const goalLine = (
    <div className="mt-3 flex items-center gap-x-4 sm:mt-4 sm:flex-wrap sm:gap-y-2">
      <p className="mb-0 whitespace-nowrap text-sm tabular-nums text-muted">
        <strong className="font-semibold text-ink">
          {reviewedToday}/{dailyGoal}
        </strong>{" "}
        {t("study.inlineToday")} <span aria-hidden="true">·</span>{" "}
        <strong className="font-semibold text-ink">{queueCount}</strong>{" "}
        {t("study.inlineQueue")}
      </p>
      <div
        className="h-1 min-w-12 flex-1 overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-label={t("study.goalProgress")}
        aria-valuenow={goalPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${goalPercent}%` }} />
      </div>
    </div>
  );

  if (inline && !phone) {
    const known = groupProgress(activeGroup, progress, live);
    return (
      <>
        <Dropdown
          id="study-group-menu"
          label={t("study.groupLabel")}
          variant="soft"
          align="start"
          button={
            <>
              <span className="font-semibold text-ink">{t(activeGroup.labelKey)}</span>
              {known ? (
                <span className="text-xs tabular-nums text-muted">
                  {known.mastered}/{known.total}
                </span>
              ) : null}
            </>
          }
        >
          {STUDY_LANE_GROUPS.map(group => {
            const info = groupProgress(group, progress, live);
            return (
              <DropdownItem
                key={group.id}
                className={MENU_ITEM_CLASS}
                onSelect={() => {
                  if (group.id !== activeGroup.id) onLaneChange(group.lanes[0]!);
                }}
              >
                <span className="min-w-0 flex-1">{t(group.labelKey)}</span>
                {info ? (
                  <span className="text-xs tabular-nums text-muted">
                    {info.mastered}/{info.total}
                  </span>
                ) : null}
                {group.id === activeGroup.id ? <Check className="text-base" aria-hidden="true" /> : null}
              </DropdownItem>
            );
          })}
        </Dropdown>
        {activeGroup.lanes.length > 1 ? (
          <PillTabs<StudyLane>
            variant="soft"
            size="sm"
            label={t("study.laneLabel")}
            value={lane}
            onChange={onLaneChange}
            options={activeGroup.lanes.map(id => ({
              value: id,
              label: t(STUDY_LANE_LABEL_KEYS[id]),
            }))}
          />
        ) : null}
        <div className="flex min-w-0 flex-1 items-center gap-x-3">
          <p className="mb-0 whitespace-nowrap text-sm tabular-nums text-muted">
            <strong className="font-semibold text-ink">
              {reviewedToday}/{dailyGoal}
            </strong>{" "}
            {t("study.inlineToday")} <span aria-hidden="true">·</span>{" "}
            <strong className="font-semibold text-ink">{queueCount}</strong>{" "}
            {t("study.inlineQueue")}
          </p>
          <div
            className="h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-surface-3"
            role="progressbar"
            aria-label={t("study.goalProgress")}
            aria-valuenow={goalPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${goalPercent}%` }} />
          </div>
        </div>
      </>
    );
  }

  if (phone) {
    // Điện thoại: một nút duy nhất thay cho hai hàng chip (nhóm khối + loại luyện).
    const laneLabel = t(STUDY_LANE_LABEL_KEYS[lane]);
    const groupLabel = t(activeGroup.labelKey);
    const summary = activeGroup.lanes.length > 1 ? `${groupLabel} · ${laneLabel}` : groupLabel;
    return (
      <div>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setPickerOpen(true)}
          className="flex w-full items-center justify-between gap-3 rounded-full bg-surface-2 px-4 py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-primary/20"
        >
          <span className="min-w-0 truncate">{summary}</span>
          <ChevronDown className="shrink-0 text-base text-muted" aria-hidden="true" />
        </button>
        <OptionsSheet open={pickerOpen} onOpenChange={setPickerOpen} title={t("study.tab.library")}>
          <OptionsGroup title={t("study.groupLabel")}>
            {STUDY_LANE_GROUPS.map(group => {
              const active = group.id === activeGroup.id;
              const known = groupProgress(group, progress, live);
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (!active) onLaneChange(group.lanes[0]!);
                    if (group.lanes.length === 1) setPickerOpen(false);
                  }}
                  className={choiceClass(active)}
                >
                  <span className="min-w-0 flex-1">{t(group.labelKey)}</span>
                  {known ? (
                    <span className="text-xs tabular-nums text-muted">
                      {known.mastered}/{known.total}
                    </span>
                  ) : null}
                  {active ? <Check className="shrink-0 text-base" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </OptionsGroup>
          {activeGroup.lanes.length > 1 ? (
            <OptionsGroup title={t("study.laneLabel")}>
              {activeGroup.lanes.map(id => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={lane === id}
                  onClick={() => {
                    onLaneChange(id);
                    setPickerOpen(false);
                  }}
                  className={choiceClass(lane === id)}
                >
                  <span className="min-w-0 flex-1">{t(STUDY_LANE_LABEL_KEYS[id])}</span>
                  {lane === id ? <Check className="shrink-0 text-base" aria-hidden="true" /> : null}
                </button>
              ))}
            </OptionsGroup>
          ) : null}
        </OptionsSheet>
        {goalLine}
      </div>
    );
  }

  return (
    <div>
      <div
        className="scroll-fade-x -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:[mask-image:none] sm:grid sm:grid-cols-4 sm:overflow-visible lg:flex lg:flex-wrap lg:gap-2 sm:px-0 sm:pb-0"
        role="group"
        aria-label={t("study.groupLabel")}
      >
        {STUDY_LANE_GROUPS.map(group => {
          const active = group.id === activeGroup.id;
          const known = groupProgress(group, progress, live);
          const percent = known?.total
            ? Math.round((known.mastered / known.total) * 100)
            : 0;
          return (
            <button
              key={group.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (!active) onLaneChange(group.lanes[0]!);
              }}
              className={cn(
                "flex shrink-0 flex-col gap-1.5 rounded-full px-4 py-2.5 text-left sm:rounded-panel sm:py-3 lg:flex-row lg:items-baseline lg:gap-2 lg:rounded-full lg:px-4 lg:py-2 sm:w-auto transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                active
                  ? "bg-primary-soft text-ink"
                  : "bg-surface text-ink hover:bg-surface-2"
              )}
            >
              <span
                className={cn(
                  "text-sm font-semibold",
                  active && "text-primary"
                )}
              >
                {t(group.labelKey)}
              </span>
              <span className="text-xs tabular-nums text-muted max-sm:hidden lg:hidden">
                {known
                  ? t("study.laneProgress", {
                      mastered: known.mastered,
                      total: known.total,
                    })
                  : t("study.laneNotStarted")}
              </span>
              {known ? (
                <span className="hidden text-xs tabular-nums text-muted lg:inline">
                  {known.mastered}/{known.total}
                </span>
              ) : null}
              <span
                className="h-1 w-full overflow-hidden rounded-full bg-surface-3 max-sm:hidden lg:hidden"
                aria-hidden="true"
              >
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${percent}%` }}
                />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:mt-4">
        <PillTabs<StudyLane>
          className="max-w-full"
          variant="soft"
          size="sm"
          label={t("study.laneLabel")}
          value={lane}
          onChange={onLaneChange}
          options={activeGroup.lanes.map(id => ({
            value: id,
            label: t(STUDY_LANE_LABEL_KEYS[id]),
          }))}
        />
        <div className="flex min-w-0 flex-1 items-center gap-x-4 sm:min-w-[20rem] sm:max-w-xl">
          <p className="mb-0 whitespace-nowrap text-sm tabular-nums text-muted">
            <strong className="font-semibold text-ink">
              {reviewedToday}/{dailyGoal}
            </strong>{" "}
            {t("study.inlineToday")}{" "}
            <span aria-hidden="true">·</span>{" "}
            <strong className="font-semibold text-ink">{queueCount}</strong>{" "}
            {t("study.inlineQueue")}
          </p>
          <div
            className="h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-surface-3"
            role="progressbar"
            aria-label={t("study.goalProgress")}
            aria-valuenow={goalPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${goalPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
