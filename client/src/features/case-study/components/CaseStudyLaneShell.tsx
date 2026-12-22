import type { ReactNode } from "react";
import { Download, FileUp } from "@/components/ui/Icon";
import { StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { StudySchedulePanel } from "@/features/last-layer/components/StudySchedulePanel";
import { PillTabs } from "@/components/ui/DesignSystem";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import type { CaseStudyLane } from "../useCaseStudyLane";

function download(name: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export type CaseStudySetPicker<Family extends string> = {
  label: string;
  options: readonly { value: Family; label: string }[];
  value: Family;
  onChange: (value: Family) => void;
};

export function CaseStudyLaneShell<Family extends string>({
  lane,
  setPicker,
  summary,
  backupFileName,
  exportBackup,
  casePanel,
  catalogPanel,
}: {
  lane: Pick<
    CaseStudyLane,
    | "backupRef"
    | "onImport"
    | "resetActiveCase"
    | "importError"
    | "weeklySchedule"
    | "weeklyTotal"
    | "weakCaseCount"
    | "reviewWeakest"
    | "celebrated"
    | "dismissCelebration"
    | "study"
    | "setDailyGoal"
    | "caseName"
    | "pickCase"
  >;
  setPicker?: CaseStudySetPicker<Family>;
  summary: ReactNode;
  backupFileName: string;
  exportBackup: () => unknown;
  casePanel: ReactNode;
  catalogPanel: ReactNode;
}) {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");

  const backupActions = (
    <div className="flex shrink-0 items-center gap-2 sm:flex-wrap">
      <input
        ref={lane.backupRef}
        onChange={lane.onImport}
        accept="application/json,.json"
        type="file"
        className="hidden"
        aria-label={t("study.importProgress")}
      />
      <Button
        variant="secondary"
        size="sm"
        type="button"
        onClick={() => lane.backupRef.current?.click()}
      >
        <FileUp className="text-base sm:mr-1" />
        <span className="max-sm:sr-only">{t("study.importProgress")}</span>
      </Button>
      <Button
        variant="secondary"
        size="sm"
        type="button"
        onClick={() => download(backupFileName, exportBackup())}
      >
        <Download className="text-base sm:mr-1" />
        <span className="max-sm:sr-only">{t("study.exportBackup")}</span>
      </Button>
    </div>
  );

  return (
    <div>
      {setPicker ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 max-sm:hidden">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label={setPicker.label}>
              {setPicker.options.map(option => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={setPicker.value === option.value}
                  onClick={() => {
                    setPicker.onChange(option.value);
                    lane.resetActiveCase();
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition focus-visible:ring-4 focus-visible:ring-primary/20 ${
                    setPicker.value === option.value
                      ? "bg-primary text-on-primary hover:bg-primary-hover"
                      : "bg-surface-2 text-ink hover:bg-surface-3"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 sm:flex-wrap max-sm:hidden">
            <div className="min-w-0 text-sm text-muted">{summary}</div>
            {backupActions}
          </div>
          {phone ? (
            <div className="flex items-center justify-between gap-3">
              <PillTabs
                variant="soft"
                label={setPicker.label}
                value={setPicker.value}
                onChange={value => {
                  setPicker.onChange(value);
                  lane.resetActiveCase();
                }}
                options={setPicker.options.map(option => ({
                  value: option.value,
                  label: option.label,
                }))}
              />
              {backupActions}
            </div>
          ) : null}
        </>
      ) : (
        <div className="flex items-center justify-between gap-3 sm:flex-wrap">
          <div className="min-w-0 text-sm text-muted max-sm:truncate">{summary}</div>
          {backupActions}
        </div>
      )}

      {lane.importError ? (
        <div className="mt-4">
          <StatusFeedback tone="danger" title={t("study.importErrorTitle")}>
            {lane.importError}
          </StatusFeedback>
        </div>
      ) : null}

      <div className="mt-3 grid grid-cols-12 gap-4 sm:mt-4 sm:gap-6">
        <div className="col-span-12">{casePanel}</div>
        <div className="col-span-12">
          <PhoneCollapse title={t("study.scheduleLabel")} summary={t("study.schedule.dueSummary", { count: lane.weeklyTotal })}>
          <StudySchedulePanel
            schedule={lane.weeklySchedule}
            totalDue={lane.weeklyTotal}
            dailyGoal={lane.study.dailyGoal}
            onDailyGoalChange={lane.setDailyGoal}
            caseName={lane.caseName}
            onPickCase={lane.pickCase}
            weakCaseCount={lane.weakCaseCount}
            onReviewWeakest={lane.reviewWeakest}
            celebration={lane.celebrated}
            onDismissCelebration={lane.dismissCelebration}
          />
          </PhoneCollapse>
        </div>
      </div>

      <div className="mt-6">{catalogPanel}</div>
    </div>
  );
}
