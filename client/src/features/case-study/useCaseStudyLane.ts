import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import type { TimerCompletion } from "@/components/common/SolveTimer";
import { useLanguage } from "@/contexts/LanguageContext";
import type { LastLayerCatalogCase } from "@/lib/solverRuntime";
import { useStoredStudyReload } from "@/lib/useStoredStudyReload";
import {
  caseStudyKey,
  dueAndWeakCases,
  prioritizeStudyQueue,
  todayReviewCount,
  weeklyReviewSchedule,
  type CaseStudyGrade,
  type CaseStudyRecord,
  type CaseStudyState,
} from "@/lib/caseStudy";
import type { CasePracticeProps } from "./components/CasePracticePanel";
import { nextIntervalLabel, restoreGrade, useGradeUndoToast } from "./gradeSupport";

export type CaseStudyLaneStats = {
  reviewedToday: number;
  dailyGoal: number;
  goalPercent: number;
  queueCount: number;
  masteredCount: number;
  catalogCount: number;
};

export type CaseStudyLaneStore<StudyRecord extends CaseStudyRecord> = {
  read: () => CaseStudyState<StudyRecord["family"]>;
  write: (state: CaseStudyState<StudyRecord["family"]>) => void;
  readMasteredKeys: () => Set<string>;
  writeMasteredKeys: (keys: Set<string>) => void;
  grade: (item: LastLayerCatalogCase, existing: StudyRecord | undefined, elapsedMs: number, grade: CaseStudyGrade) => StudyRecord;
  importStudy: (payload: unknown) => { state: CaseStudyState<StudyRecord["family"]>; masteredKeys: Set<string> };
};

export type UseCaseStudyLaneOptions<Case extends LastLayerCatalogCase, StudyRecord extends CaseStudyRecord> = {
  store: CaseStudyLaneStore<StudyRecord>;
  catalog: Case[];
  family?: string;
  /** Ôn các case đã đến hạn trước, rồi mới tới case chưa học (mặc định: case chưa học trước). */
  reviewFirst?: boolean;
  onStatsChange?: (stats: CaseStudyLaneStats) => void;
};

export function useCaseStudyLane<Case extends LastLayerCatalogCase, StudyRecord extends CaseStudyRecord>({
  store,
  catalog,
  family,
  reviewFirst = false,
  onStatsChange,
}: UseCaseStudyLaneOptions<Case, StudyRecord>) {
  type State = CaseStudyState<StudyRecord["family"]>;
  const { t } = useLanguage();
  const [study, setStudy] = useState<State>(() => store.read());
  const [masteredKeys, setMasteredKeys] = useState<Set<string>>(() =>
    store.readMasteredKeys()
  );
  const [picked, setActiveCase] = useState<Case | null>(null);
  // Lấy lại từ danh mục hiện tại: đổi ngôn ngữ thì tên case đang mở cũng đổi theo.
  const activeCase = useMemo(
    () => picked && (catalog.find(item => caseStudyKey(item) === caseStudyKey(picked)) ?? picked),
    [catalog, picked]
  );
  const [timerVersion, setTimerVersion] = useState(0);
  const [lastElapsed, setLastElapsed] = useState<number | null>(null);
  const [showAlgorithm, setShowAlgorithm] = useState(false);
  const [celebrated, setCelebrated] = useState(false);
  const [importError, setImportError] = useState("");
  const backupRef = useRef<HTMLInputElement>(null);

  useStoredStudyReload(() => {
    setStudy(store.read());
    setMasteredKeys(store.readMasteredKeys());
  });
  useEffect(() => {
    store.write(study);
  }, [study]);
  useEffect(() => {
    store.writeMasteredKeys(masteredKeys);
  }, [masteredKeys]);

  const queue = useMemo(() => {
    const base = dueAndWeakCases(catalog, study.records, masteredKeys);
    if (!reviewFirst) return base;
    const learned = base.filter(item => masteredKeys.has(caseStudyKey(item)));
    const fresh = base.filter(item => !masteredKeys.has(caseStudyKey(item)));
    return [...learned, ...fresh];
  }, [catalog, study.records, masteredKeys, reviewFirst]);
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
        masteredKeys.has(caseStudyKey(item)) &&
        (study.records[caseStudyKey(item)]?.attempts ?? 0) > 0
    )
    .slice(0, 5);
  const masteredCount = useMemo(
    () =>
      family === undefined
        ? masteredKeys.size
        : Array.from(masteredKeys).filter(key => key.startsWith(`${family}:`)).length,
    [masteredKeys, family]
  );
  const activeMastered = activeCase
    ? masteredKeys.has(caseStudyKey(activeCase))
    : false;

  const showUndo = useGradeUndoToast(catalog);
  const selectCase = useCallback((candidate: Case) => {
    setActiveCase(candidate);
    setLastElapsed(null);
    setShowAlgorithm(false);
    setTimerVersion(value => value + 1);
  }, []);
  const resetActiveCase = () => {
    setActiveCase(null);
    setLastElapsed(null);
    setShowAlgorithm(false);
    setTimerVersion(version => version + 1);
  };
  const chooseNext = (preferWeak = false) => {
    const candidates = preferWeak ? weakest : queue;
    const fallback = candidates.length ? candidates : ranked;
    if (fallback.length) selectCase(fallback[0]);
  };
  useEffect(() => {
    if (!activeCase) chooseNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase, ranked, family]);
  const requestedCase = useRef(
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("case")
  );
  useEffect(() => {
    const id = requestedCase.current;
    if (!id) return;
    const found = catalog.find(item => item.id === id);
    if (!found) return;
    requestedCase.current = null;
    selectCase(found);
  }, [catalog, selectCase]);
  const toggleMastered = () => {
    if (!activeCase) return;
    const key = caseStudyKey(activeCase);
    setMasteredKeys(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const grade = (value: CaseStudyGrade) => {
    if (!activeCase || lastElapsed === null) return;
    const key = caseStudyKey(activeCase);
    const record = store.grade(
      activeCase,
      study.records[key] as StudyRecord | undefined,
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
      masteredCount,
      catalogCount: catalog.length,
    });
  }, [reviewedToday, study.dailyGoal, queue.length, masteredCount, catalog.length, onStatsChange]);

  const onImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const restored = store.importStudy(JSON.parse(await file.text()));
      setStudy(restored.state);
      setMasteredKeys(restored.masteredKeys);
      setImportError("");
      setCelebrated(false);
    } catch {
      setImportError(t("study.importError"));
    } finally {
      event.target.value = "";
    }
  };

  const setDailyGoal = (dailyGoal: number) => {
    setStudy(current => ({ ...current, dailyGoal }));
    setCelebrated(false);
  };
  const caseName = (key: string) => {
    const found = catalog.find(item => caseStudyKey(item) === key);
    return found ? ((found as { name?: string }).name ?? found.id) : null;
  };
  const pickCase = (key: string) => {
    const found = catalog.find(item => caseStudyKey(item) === key);
    if (found) selectCase(found);
  };

  const casePanelProps: CasePracticeProps<Case> = {
    activeCase,
    mastered: activeMastered,
    record: activeCase ? study.records[caseStudyKey(activeCase)] : undefined,
    showAlgorithm,
    onToggleAlgorithm: () => setShowAlgorithm(value => !value),
    onToggleMastered: toggleMastered,
    lastElapsed,
    onTimerComplete: (completion: TimerCompletion) =>
      setLastElapsed(completion.elapsedMs),
    timerVersion,
    onGrade: grade,
    onChooseNext: () => chooseNext(),
    canChooseNext: Boolean(queue.length || ranked.length),
  };

  const catalogPanelProps = {
    cases: catalog,
    masteredKeys,
    activeCase,
    onSelect: selectCase,
    onMasteredChange: setMasteredKeys,
  };

  return {
    study,
    masteredKeys,
    weeklySchedule,
    weeklyTotal,
    setDailyGoal,
    caseName,
    pickCase,
    queue,
    weakCaseCount: weakest.length,
    reviewWeakest: () => chooseNext(true),
    celebrated,
    dismissCelebration: () => setCelebrated(false),
    importError,
    backupRef,
    onImport,
    resetActiveCase,
    casePanelProps,
    catalogPanelProps,
  };
}

export type CaseStudyLane = ReturnType<typeof useCaseStudyLane>;

/**
 * Bộ mở đầu của lane nhiều bộ: lấy từ `?family=` nếu hợp lệ (link từ Thư viện công thức trỏ tới
 * một case của bộ đó), không thì dùng bộ mặc định.
 */
export function initialFamilyFromQuery<Family extends string>(
  allowed: readonly Family[],
  fallback: Family
): Family {
  if (typeof window === "undefined") return fallback;
  const requested = new URLSearchParams(window.location.search).get("family");
  return allowed.find(family => family === requested) ?? fallback;
}
