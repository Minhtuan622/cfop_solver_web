import { FilePicker } from "@/components/common/FilePicker";
import { GoalDoneNotice } from "@/features/case-study/components/GoalDoneNotice";
import { useStoredStudyReload } from "@/lib/useStoredStudyReload";
import { downloadJson } from "@/lib/browserDownload";
import { StatusFeedback } from "@/components/ui/StudioUI";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TimerCompletion } from "@/components/common/SolveTimer";
import { useCaseView } from "@/features/case-study/useCaseView";
import { useLanguage } from "@/contexts/LanguageContext";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import { Button } from "@/components/ui/Button";
import { StudyBackupContext } from "@/features/case-study/components/CaseOptionsMenu";
import { useCasePicker } from "@/features/case-study/useCasePicker";
import { StudyCasePanel } from "@/features/last-layer/components/StudyCasePanel";
import { nextIntervalLabel, restoreGrade, useGradeUndoToast } from "@/features/case-study/gradeSupport";
import { StudySchedulePanel } from "@/features/last-layer/components/StudySchedulePanel";
import { BldCatalogPanel } from "./BldCatalogPanel";
import { BldMemoPractice } from "./BldMemoPractice";
import type { BldStudyCase } from "../lib/bldCatalog";
import { useBldCatalog } from "../lib/useBldCatalog";
import { BldCatalogNotice } from "./BldCatalogNotice";
import { bldCaseKey } from "../lib/bldStudy";
import {
  dueAndWeakCases,
  exportBldStudy,
  gradeBldCase,
  importBldStudy,
  prioritizeStudyQueue,
  readBldStudy,
  readMasteredBldCaseKeys,
  todayReviewCount,
  weeklyReviewSchedule,
  writeBldStudy,
  writeMasteredBldCaseKeys,
  type BldStudyGrade,
  type BldStudyState,
} from "../lib/bldStudy";

export function BldStudyLab({
  language,
  onStatsChange,
}: {
  language: "vi" | "en";
  onStatsChange?: (stats: {
    reviewedToday: number;
    dailyGoal: number;
    goalPercent: number;
    queueCount: number;
    masteredCount: number;
    catalogCount: number;
    /** Danh mục chưa nạp được: số phụ thuộc danh mục chưa tính được, không phải bằng 0. */
    catalogPending?: "loading" | "failed";
  }) => void;
}) {
  const { t } = useLanguage();
  const { cases: catalog, loading, failed: catalogFailed, retry: retryCatalog } = useBldCatalog();
  const [study, setStudy] = useState<BldStudyState>(() => readBldStudy());
  const [masteredKeys, setMasteredKeys] = useState<Set<string>>(() =>
    readMasteredBldCaseKeys()
  );
  const [activeCase, setActiveCase] = useState<BldStudyCase | null>(null);
  const [timerVersion, setTimerVersion] = useState(0);
  const [lastElapsed, setLastElapsed] = useState<number | null>(null);
  const [showAlgorithm, setShowAlgorithm] = useState(false);
  const [caseView, setCaseView] = useCaseView();
  const [celebrated, setCelebrated] = useState(false);
  const [importError, setImportError] = useState("");
  const backupRef = useRef<HTMLInputElement>(null);

  useStoredStudyReload(() => {
    setStudy(readBldStudy());
    setMasteredKeys(readMasteredBldCaseKeys());
  });
  useEffect(() => {
    writeBldStudy(study);
  }, [study]);
  useEffect(() => {
    writeMasteredBldCaseKeys(masteredKeys);
  }, [masteredKeys]);

  const queue = useMemo(
    () => dueAndWeakCases(catalog, study.records, masteredKeys),
    [catalog, study.records, masteredKeys]
  );
  const ranked = useMemo(
    () => prioritizeStudyQueue(catalog, study.records, masteredKeys),
    [catalog, study.records, masteredKeys]
  );
  const reviewedToday = todayReviewCount(study.records);
  const weeklySchedule = useMemo(
    () => weeklyReviewSchedule(study.records),
    [study.records]
  );
  const weeklyTotal = weeklySchedule.reduce(
    (sum, day) => sum + day.dueCount,
    0
  );
  const weakest = ranked
    .filter(
      item =>
        masteredKeys.has(bldCaseKey(item)) &&
        (study.records[bldCaseKey(item)]?.attempts ?? 0) > 0
    )
    .slice(0, 5);
  const activeMastered = activeCase
    ? masteredKeys.has(bldCaseKey(activeCase))
    : false;
  const counts = useMemo(
    () => ({
      edge: catalog.filter(item => item.family === "edge").length,
      corner: catalog.filter(item => item.family === "corner").length,
      special: catalog.filter(item => item.family === "special").length,
    }),
    [catalog]
  );

  const showUndo = useGradeUndoToast();
  const selectCase = useCallback((candidate: BldStudyCase) => {
    setActiveCase(candidate);
    setLastElapsed(null);
    setShowAlgorithm(false);
    setTimerVersion(value => value + 1);
  }, []);
  const chooseNext = (preferWeak = false) => {
    const candidates = preferWeak ? weakest : queue;
    const fallback = candidates.length ? candidates : ranked;
    if (fallback.length) selectCase(fallback[0]);
  };
  useEffect(() => {
    if (!activeCase && catalog.length) chooseNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase, catalog.length]);
  // Link từ Thư viện công thức (?lane=bld&case=...) mở thẳng case đó.
  const requestedCase = useRef(
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("case")
  );
  useEffect(() => {
    const id = requestedCase.current;
    if (!id || !catalog.length) return;
    requestedCase.current = null;
    const found = catalog.find(item => item.id === id);
    if (found) selectCase(found);
  }, [catalog, selectCase]);
  const toggleMastered = () => {
    if (!activeCase) return;
    const key = bldCaseKey(activeCase);
    setMasteredKeys(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const grade = (value: BldStudyGrade) => {
    if (!activeCase || lastElapsed === null) return;
    const key = bldCaseKey(activeCase);
    const record = gradeBldCase(
      activeCase,
      study.records[key],
      lastElapsed,
      value
    );
    const graded = activeCase;
    const previous = study.records[key];
    const wasMastered = masteredKeys.has(key);
    showUndo(
      t("study.graded", { when: nextIntervalLabel(t, previous?.intervalDays ?? 0, value) }),
      t("study.undo"),
      () => {
        setStudy(current => restoreGrade(current, key, previous));
        if (!wasMastered)
          setMasteredKeys(current => new Set(Array.from(current).filter(item => item !== key)));
        selectCase(graded);
      }
    );
    setStudy(current => ({
      ...current,
      records: { ...current.records, [key]: record },
    }));
    if (value !== "again")
      setMasteredKeys(current => new Set(Array.from(current).concat(key)));
    setLastElapsed(null);
    setShowAlgorithm(false);
    setTimerVersion(version => version + 1);
    setActiveCase(null);
  };
  useEffect(() => {
    if (reviewedToday >= study.dailyGoal) setCelebrated(true);
  }, [reviewedToday, study.dailyGoal]);

  useEffect(() => {
    onStatsChange?.({
      reviewedToday,
      dailyGoal: study.dailyGoal,
      goalPercent: Math.min(100, Math.round((reviewedToday / study.dailyGoal) * 100)),
      queueCount: queue.length,
      masteredCount: masteredKeys.size,
      catalogCount: catalog.length,
      catalogPending: catalog.length ? undefined : catalogFailed ? "failed" : loading ? "loading" : undefined,
    });
  }, [reviewedToday, study.dailyGoal, queue.length, masteredKeys.size, catalog.length, catalogFailed, loading, onStatsChange]);
  const onImport = async (file: File) => {
    try {
      const restored = importBldStudy(JSON.parse(await file.text()));
      setStudy(restored.state);
      setMasteredKeys(restored.masteredKeys);
      setImportError("");
      setCelebrated(false);
    } catch {
      setImportError(t("study.importError"));
    }
  };

  const catalogPanel = (
        <BldCatalogPanel
          cases={catalog}
          masteredKeys={masteredKeys}
          activeCase={activeCase}
          onSelect={selectCase}
          onMasteredChange={setMasteredKeys}
        />
  );
  const picker = useCasePicker(catalogPanel);

  const backup = {
    onImport: () => backupRef.current?.click(),
    onExport: () => downloadJson("cfop-bld-study-backup.json", exportBldStudy(study, masteredKeys)),
  };

  return (
    <StudyBackupContext.Provider value={backup}>
    <div>
      <FilePicker ref={backupRef} accept="application/json,.json" label={t("study.importProgress")} onFile={onImport} />
      {importError ? (
        <div className="mt-4">
          <StatusFeedback tone="danger" title={t("study.importErrorTitle")}>
            {importError}
          </StatusFeedback>
        </div>
      ) : null}

      <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-4 sm:gap-6">
        <div className="col-span-12">
          {celebrated ? <GoalDoneNotice onDismiss={() => setCelebrated(false)} /> : null}
          <BldCatalogNotice loading={false} failed={catalogFailed} onRetry={retryCatalog} />
          {/* Tải lỗi và chưa có bản nào: chỉ còn thông báo và nút Thử lại, không báo "Hết trường hợp". */}
          {catalogFailed && !catalog.length ? null : picker.withPicker(
          <StudyCasePanel
            scrambleEvent="333bf"
            activeCase={activeCase}
            loading={loading}
            mastered={activeMastered}
            record={activeCase ? study.records[bldCaseKey(activeCase)] : undefined}
            view={caseView}
            onViewChange={setCaseView}
            showAlgorithm={showAlgorithm}
            onToggleAlgorithm={() => setShowAlgorithm(value => !value)}
            onToggleMastered={toggleMastered}
            lastElapsed={lastElapsed}
            onTimerComplete={(completion: TimerCompletion) =>
              setLastElapsed(completion.elapsedMs)
            }
            timerVersion={timerVersion}
            onGrade={grade}
            onChooseNext={() => chooseNext()}
            canChooseNext={Boolean(queue.length || ranked.length)}
          />
          )}
        </div>
        <div className="col-span-12">
          <PhoneCollapse title={t("study.scheduleLabel")} summary={t("study.schedule.dueSummary", { count: weeklyTotal })}>
          <StudySchedulePanel
            schedule={weeklySchedule}
            totalDue={weeklyTotal}
            weakCaseCount={weakest.length}
            onReviewWeakest={() => chooseNext(true)}
            dailyGoal={study.dailyGoal}
            onDailyGoalChange={dailyGoal => {
              setStudy(current => ({ ...current, dailyGoal }));
              setCelebrated(false);
            }}
            caseName={key => {
              const found = catalog.find(item => bldCaseKey(item) === key);
              return found ? ("name" in found && typeof found.name === "string" ? found.name : found.id) : null;
            }}
            onPickCase={key => {
              const found = catalog.find(item => bldCaseKey(item) === key);
              if (found) selectCase(found);
            }}
          />
          </PhoneCollapse>
        </div>
      </div>

      <div className="mt-6">
        <BldMemoPractice />
      </div>

      <div className="mt-6">
        {picker.picking || !catalog.length ? null : catalogPanel}
      </div>
      {picker.sheet}
    </div>
    </StudyBackupContext.Provider>
  );
}
