import { FilePicker } from "@/components/common/FilePicker";
import { GoalDoneNotice } from "./GoalDoneNotice";
import { downloadJson } from "@/lib/browserDownload";
import { ViewPicker, viewGroup } from "@/components/common/ViewPicker";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ToolbarSetContext } from "./ToolbarSetContext";
import { StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { StudySchedulePanel } from "@/features/last-layer/components/StudySchedulePanel";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import { StudyBackupContext } from "./CaseOptionsMenu";
import { Sheet } from "@/components/ui/Sheet";
import { OpenCasePickerContext, PickingCaseContext } from "../casePickContext";
import type { CaseStudyLane } from "../useCaseStudyLane";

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
  const [picking, setPicking] = useState(false);

  const backup = {
    onImport: () => lane.backupRef.current?.click(),
    onExport: () => downloadJson(backupFileName, exportBackup()),
  };

  const sendToToolbar = useContext(ToolbarSetContext);
  const setGroup = setPicker
    ? viewGroup(
        setPicker.label,
        setPicker.value,
        setPicker.options.map(option => ({
          ...option,
          heading: option.label.split(" · ")[0],
        })),
        value => {
          setPicker.onChange(value);
          lane.resetActiveCase();
        }
      )
    : null;
  const latestGroup = useRef(setGroup);
  latestGroup.current = setGroup;
  const setSignature = setPicker
    ? JSON.stringify([setPicker.label, setPicker.value, setPicker.options])
    : "";
  useEffect(() => {
    if (!sendToToolbar || !latestGroup.current) return;
    sendToToolbar({
      ...latestGroup.current,
      onChange: next => latestGroup.current?.onChange(next),
    });
    return () => sendToToolbar(null);
  }, [sendToToolbar, setSignature]);
  const ownPicker = setPicker && !sendToToolbar;

  return (
    <StudyBackupContext.Provider value={backup}>
    <div>
      <FilePicker ref={lane.backupRef} accept="application/json,.json" label={t("study.importProgress")} onFile={lane.onImport} />
      {ownPicker ? (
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

      <div className={`grid grid-cols-12 gap-4 sm:gap-6 ${ownPicker ? "mt-3 sm:mt-4" : ""}`}>
        <div className="col-span-12">
          {lane.celebrated ? <GoalDoneNotice onDismiss={lane.dismissCelebration} /> : null}
          <OpenCasePickerContext.Provider value={() => setPicking(true)}>{casePanel}</OpenCasePickerContext.Provider>
        </div>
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
          />
          </PhoneCollapse>
        </div>
      </div>

      <div className="mt-6">{picking ? null : catalogPanel}</div>
      <Sheet open={picking} onOpenChange={setPicking} title={t("study.pickCase")} className="sm:max-w-3xl" quietOpen>
        <div className="pt-1">
          <PickingCaseContext.Provider value={() => setPicking(false)}>{catalogPanel}</PickingCaseContext.Provider>
        </div>
      </Sheet>
    </div>
    </StudyBackupContext.Provider>
  );
}
