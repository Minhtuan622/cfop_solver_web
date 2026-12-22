import { ViewPicker, viewGroup } from "@/components/common/ViewPicker";
import type { ReactNode } from "react";
import { StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { StudySchedulePanel } from "@/features/last-layer/components/StudySchedulePanel";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import { StudyBackupContext } from "./CaseOptionsMenu";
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
  backupFileName: string;
  exportBackup: () => unknown;
  casePanel: ReactNode;
  catalogPanel: ReactNode;
}) {
  const { t } = useLanguage();

  const backup = {
    onImport: () => lane.backupRef.current?.click(),
    onExport: () => download(backupFileName, exportBackup()),
  };

  return (
    <StudyBackupContext.Provider value={backup}>
    <div>
      <input
        ref={lane.backupRef}
        onChange={lane.onImport}
        accept="application/json,.json"
        type="file"
        className="hidden"
        aria-label={t("study.importProgress")}
      />
      {setPicker ? (
        <ViewPicker
          groups={[
            viewGroup(setPicker.label, setPicker.value, setPicker.options, value => {
              setPicker.onChange(value);
              lane.resetActiveCase();
            }),
          ]}
        />
      ) : null}

      {lane.importError ? (
        <div className="mt-4">
          <StatusFeedback tone="danger" title={t("study.importErrorTitle")}>
            {lane.importError}
          </StatusFeedback>
        </div>
      ) : null}

      <div className={`grid grid-cols-12 gap-4 sm:gap-6 ${setPicker ? "mt-3 sm:mt-4" : ""}`}>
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
    </StudyBackupContext.Provider>
  );
}
