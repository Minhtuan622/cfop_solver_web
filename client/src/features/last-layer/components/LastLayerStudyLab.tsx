import { FilePicker } from "@/components/common/FilePicker";
import { GoalDoneNotice } from "@/features/case-study/components/GoalDoneNotice";
import { useStoredStudyReload } from "@/lib/useStoredStudyReload";
import { downloadJson } from "@/lib/browserDownload";
import { Download, FileUp } from "@/components/ui/Icon";
import { PageHeader, StatusFeedback } from "@/components/ui/StudioUI";
import type { TimerCompletion } from "@/components/common/SolveTimer";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { StudySidebar } from "./StudySidebar";
import { BldStudyLab } from "@/features/bld";
import { CfopStudyLab } from "@/features/cfop";
import { TwoByTwoStudyLab } from "@/features/twoByTwo";
import { PyraminxStudyLab } from "@/features/pyraminx";
import { SkewbStudyLab } from "@/features/skewb";
import { RouxStudyLab } from "@/features/roux";
import { SquareOneStudyLab } from "@/features/squareOne";
import { FourByFourParityStudyLab } from "@/features/fourByFourParity";
import { FiveByFiveL2EStudyLab } from "@/features/fiveByFiveL2E";
import { FtoL3tStudyLab } from "@/features/ftoL3t";
import { Fto2LookL3tStudyLab } from "@/features/fto2LookL3t";
import { useCaseView } from "@/features/case-study/useCaseView";
import { ToolbarSetContext } from "@/features/case-study/components/ToolbarSetContext";
import type { ViewGroup } from "@/components/common/ViewPicker";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  listLastLayerCasesInBrowser,
  type LastLayerCatalogCase,
} from "@/lib/solverRuntime";
import {
  caseKey,
  dueAndWeakCases,
  exportLastLayerStudy,
  gradeCase,
  importLastLayerStudy,
  prioritizeStudyQueue,
  readLastLayerStudy,
  readMasteredCaseKeys,
  todayReviewCount,
  weeklyReviewSchedule,
  writeLastLayerStudy,
  writeMasteredCaseKeys,
  type StudyGrade,
  type StudyState,
} from "@/features/last-layer";
import { StudyCasePanel } from "./StudyCasePanel";
import { useCasePicker } from "@/features/case-study/useCasePicker";
import { LastLayerExplorer } from "./LastLayerExplorer";
import { nextIntervalLabel, restoreGrade, useGradeUndoToast } from "@/features/case-study/gradeSupport";
import { PhoneCollapse } from "@/components/common/PhoneCollapse";
import { StudySchedulePanel } from "./StudySchedulePanel";
import { StudyToolbar, type StudyLane } from "./StudyToolbar";
import { StudyHome } from "./StudyHome";
import { LAST_LAYER_CASE_ALIASES } from "../lib/caseAliases";
import { PageOptions } from "@/components/common/PageOptions";
import { OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import {
  readLaneProgress,
  writeLaneProgress,
  type LaneProgressMap,
} from "../lib/studyLaneProgress";

export const studyLaneForQuery = (lane: string | null): StudyLane =>
  lane === "bld"
    ? "bld"
    : lane === "cfop"
      ? "cfop"
      : lane === "2x2" || lane === "twobytwo"
        ? "twoByTwo"
        : lane === "pyraminx" || lane === "pyram"
          ? "pyraminx"
          : lane === "skewb"
            ? "skewb"
            : lane === "roux"
              ? "roux"
            : lane === "sq1" || lane === "square1" || lane === "square-1"
              ? "sq1"
              : lane === "4x4" || lane === "444" || lane === "parity"
                ? "parity"
                : lane === "5x5" || lane === "555" || lane === "l2e"
                  ? "l2e"
                  : lane === "fto2" || lane === "2look" || lane === "l3t2"
                    ? "l3t2"
                  : lane === "fto" || lane === "l3t"
                    ? "l3t"
                    : "lastLayer";

type StudyView = "train" | "library";

function opensLibrary(params: URLSearchParams) {
  return params.has("lane") || params.has("case") || params.get("tab") === "library";
}
const initialStudyView = (): StudyView =>
  typeof window !== "undefined" && opensLibrary(new URLSearchParams(window.location.search))
    ? "library"
    : "train";

export function LastLayerStudyLab({ language }: { language: "vi" | "en" }) {
  const { t } = useLanguage();
  const [location] = useLocation();
  const search = useSearch();
  const [family, setFamily] = useState<"all" | "zbll" | "1lll">("all");
  const [catalog, setCatalog] = useState<LastLayerCatalogCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [study, setStudy] = useState<StudyState>(() => readLastLayerStudy());
  const [masteredKeys, setMasteredKeys] = useState<Set<string>>(() =>
    readMasteredCaseKeys()
  );
  const [activeCase, setActiveCase] = useState<LastLayerCatalogCase | null>(
    null
  );
  const [timerVersion, setTimerVersion] = useState(0);
  const [lastElapsed, setLastElapsed] = useState<number | null>(null);
  const [showAlgorithm, setShowAlgorithm] = useState(false);
  const [caseView, setCaseView] = useCaseView();
  const [celebrated, setCelebrated] = useState(false);
  const [importError, setImportError] = useState("");
  const [studyLane, setStudyLane] = useState<StudyLane>("lastLayer");
  // Vào /learn/review là phần Luyện; link có ?lane=, ?case= hoặc ?tab=library mở thẳng Thư viện.
  const [studyView, setStudyView] = useState<StudyView>(initialStudyView);
  const [cfopStats, setCfopStats] = useState({
    reviewedToday: 0,
    dailyGoal: 12,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [twoByTwoStats, setTwoByTwoStats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [bldStats, setBldStats] = useState<{
    reviewedToday: number;
    dailyGoal: number;
    goalPercent: number;
    queueCount: number;
    masteredCount: number;
    catalogCount: number;
    catalogPending?: "loading" | "failed";
  }>({
    reviewedToday: 0,
    dailyGoal: 12,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
    catalogPending: "loading",
  });
  const [pyraminxStats, setPyraminxStats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [rouxStats, setRouxStats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [skewbStats, setSkewbStats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [sq1Stats, setSq1Stats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [parityStats, setParityStats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [l2eStats, setL2EStats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [l3t2Stats, setL3T2Stats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const [l3tStats, setL3TStats] = useState({
    reviewedToday: 0,
    dailyGoal: 10,
    goalPercent: 0,
    queueCount: 0,
    masteredCount: 0,
    catalogCount: 0,
  });
  const backupRef = useRef<HTMLInputElement>(null);
  const wide = useMediaQuery("(min-width: 1024px) and (min-height: 541px)");
  const [setGroup, setSetGroup] = useState<ViewGroup | null>(null);

  const requestedCase = useMemo(() => {
    const params = new URLSearchParams(
      search || location.split("?")[1] || ""
    );
    const family = params.get("family");
    const id = params.get("case");
    return (family === "zbll" || family === "1lll") && id
      ? { family: family as "zbll" | "1lll", id: LAST_LAYER_CASE_ALIASES[id] ?? id }
      : null;
  }, [location, search]);
  const requestedLane = useMemo(
    () =>
      new URLSearchParams(
        search || location.split("?")[1] || ""
      ).get("lane"),
    [location, search]
  );

  useEffect(() => {
    let live = true;
    listLastLayerCasesInBrowser({ family: "all", limit: 2000 })
      .then(cases => {
        if (live) {
          setCatalog(cases);
          setLoading(false);
        }
      })
      .catch(() => {
        if (live) {
          setCatalog([]);
          setLoading(false);
        }
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!requestedCase || !catalog.length) return;
    const match = catalog.find(
      item =>
        item.family === requestedCase.family && item.id === requestedCase.id
    );
    if (!match) return;
    setStudyLane("lastLayer");
    setFamily(requestedCase.family);
    selectCase(match);
  }, [catalog, requestedCase]);
  useEffect(() => {
    setStudyLane(studyLaneForQuery(requestedLane));
    if (requestedLane !== null) setStudyView("library");
  }, [requestedLane]);
  useEffect(() => {
    setStudyView(opensLibrary(new URLSearchParams(search)) ? "library" : "train");
  }, [search]);
  const chooseLane = (lane: StudyLane) => {
    setStudyLane(lane);
    const url = new URL(window.location.href);
    url.searchParams.delete("case");
    url.searchParams.delete("family");
    url.searchParams.delete("memo");
    const canonical = { lastLayer: "lastlayer", twoByTwo: "2x2", l3t2: "fto2", l3t: "fto" } as Partial<Record<StudyLane, string>>;
    url.searchParams.set("lane", canonical[lane] ?? lane);
    window.history.replaceState(window.history.state, "", url);
  };
  const chooseStudyView = (view: StudyView) => {
    setStudyView(view);
    const url = new URL(window.location.href);
    if (view === "train") {
      for (const name of ["lane", "case", "family", "memo", "tab"]) url.searchParams.delete(name);
    } else {
      url.searchParams.set("tab", "library");
    }
    window.history.replaceState(window.history.state, "", url);
  };
  useStoredStudyReload(() => {
    setStudy(readLastLayerStudy());
    setMasteredKeys(readMasteredCaseKeys());
  });
  useEffect(() => {
    writeLastLayerStudy(study);
  }, [study]);
  useEffect(() => {
    writeMasteredCaseKeys(masteredKeys);
  }, [masteredKeys]);

  const scope = useMemo(
    () =>
      family === "all"
        ? catalog
        : catalog.filter(item => item.family === family),
    [catalog, family]
  );
  const queue = useMemo(
    () => dueAndWeakCases(scope, study.records, masteredKeys),
    [scope, study.records, masteredKeys]
  );
  const ranked = useMemo(
    () => prioritizeStudyQueue(scope, study.records, masteredKeys),
    [scope, study.records, masteredKeys]
  );
  const reviewedToday = todayReviewCount(study.records);
  const dailyPercent = Math.min(
    100,
    Math.round((reviewedToday / study.dailyGoal) * 100)
  );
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
        masteredKeys.has(caseKey(item)) &&
        (study.records[caseKey(item)]?.attempts ?? 0) > 0
    )
    .slice(0, 5);
  const activeMastered = activeCase
    ? masteredKeys.has(caseKey(activeCase))
    : false;
  const laneStats = {
    cfop: cfopStats,
    twoByTwo: twoByTwoStats,
    bld: bldStats,
    pyraminx: pyraminxStats,
    skewb: skewbStats,
    roux: rouxStats,
    sq1: sq1Stats,
    parity: parityStats,
    l2e: l2eStats,
    l3t: l3tStats,
    l3t2: l3t2Stats,
  } as const;
  const activeLaneStats =
    studyLane === "lastLayer" ? null : laneStats[studyLane];
  const queuePending =
    studyLane === "bld" && bldStats.catalogPending
      ? t(bldStats.catalogPending === "loading" ? "common.loading" : "study.queueUnknown")
      : undefined;

  const [laneProgress, setLaneProgress] = useState<LaneProgressMap>(readLaneProgress);
  const currentMastered = activeLaneStats?.masteredCount ?? masteredKeys.size;
  const currentTotal = activeLaneStats?.catalogCount ?? catalog.length;
  useEffect(() => {
    setLaneProgress(
      writeLaneProgress(studyLane, { mastered: currentMastered, total: currentTotal })
    );
  }, [studyLane, currentMastered, currentTotal]);

  const showUndo = useGradeUndoToast(`${studyLane}:${studyView}`);
  const selectCase = (candidate: LastLayerCatalogCase) => {
    setActiveCase(candidate);
    setLastElapsed(null);
    setShowAlgorithm(false);
    setTimerVersion(value => value + 1);
  };
  const chooseNext = (preferWeak = false) => {
    const candidates = preferWeak ? weakest : queue;
    const fallback = candidates.length ? candidates : ranked;
    if (fallback.length) selectCase(fallback[0]);
  };
  useEffect(() => {
    if (!activeCase && catalog.length) chooseNext();
  }, [activeCase, catalog.length]);
  const toggleMastered = () => {
    if (!activeCase) return;
    const key = caseKey(activeCase);
    setMasteredKeys(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const completeTimer = (completion: TimerCompletion) =>
    setLastElapsed(completion.elapsedMs);
  const grade = (value: StudyGrade) => {
    if (!activeCase || lastElapsed === null) return;
    const key = caseKey(activeCase);
    const record = gradeCase(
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
  const onImport = async (file: File) => {
    try {
      const restored = importLastLayerStudy(JSON.parse(await file.text()));
      setStudy(restored.state);
      setMasteredKeys(restored.masteredKeys);
      setImportError("");
      setCelebrated(false);
    } catch {
      setImportError(t("study.importError"));
    }
  };

  const backupGroup = (close: () => void) => (
                  <OptionsGroup title={t("study.backupMenu")}>
                    <OptionsRow
                      icon={<FileUp aria-hidden="true" />}
                      label={t("study.importProgress")}
                      onClick={() => {
                        close();
                        backupRef.current?.click();
                      }}
                    />
                    <OptionsRow
                      icon={<Download aria-hidden="true" />}
                      label={t("study.exportBackup")}
                      onClick={() => {
                        close();
                        downloadJson("cfop-last-layer-study-backup.json", exportLastLayerStudy(study, masteredKeys));
                      }}
                    />
                  </OptionsGroup>
  );

  const needsBackup = studyView === "library" && studyLane === "lastLayer";
  const backupInput = needsBackup ? (
              <FilePicker ref={backupRef} accept="application/json,.json" label={t("study.importProgress")} onFile={onImport} />
  ) : null;

  const backupMenu =
    needsBackup ? (
      <>
              {backupInput}
              <PageOptions>{backupGroup}</PageOptions>
            </>
    ) : null;

  const picker = useCasePicker(
    <LastLayerExplorer
      catalog={catalog}
      family={family}
      selectedCase={activeCase}
      masteredKeys={masteredKeys}
      onFamily={setFamily}
      onSelect={selectCase}
    />
  );

  // Màn hẹp đang luyện: chỉ còn thẻ luyện, "Thoát" đưa đầu trang trở lại.
  const [practicing, setPracticing] = useState(false);
  const focused = !wide && studyView === "train" && practicing;

  const body = (
    <>
      {wide ? null : <div className={focused ? "hidden" : undefined}><StudyToolbar
        lane={studyLane}
        onLaneChange={chooseLane}
        reviewedToday={activeLaneStats?.reviewedToday ?? reviewedToday}
        dailyGoal={activeLaneStats?.dailyGoal ?? study.dailyGoal}
        goalPercent={activeLaneStats?.goalPercent ?? dailyPercent}
        queueCount={activeLaneStats?.queueCount ?? queue.length}
        queuePending={queuePending}
        masteredCount={activeLaneStats?.masteredCount ?? masteredKeys.size}
        catalogCount={activeLaneStats?.catalogCount ?? catalog.length}
        progress={laneProgress}
        view={studyView}
        onViewChange={chooseStudyView}
        setGroup={setGroup}
      >
        {backupMenu ? backupGroup : undefined}
      </StudyToolbar></div>}
      {wide ? null : backupInput}
      {studyView === "train" ? (
        <div className={focused ? undefined : "mt-6"}>
          <StudyHome onOpenLibrary={() => chooseStudyView("library")} onPracticingChange={setPracticing} />
        </div>
      ) : (
        <>
      {studyLane === "lastLayer" ? (
        <>
          {importError ? (
            <div className="mt-6">
              <StatusFeedback tone="danger" title={t("study.importErrorTitle")}>
                {importError}
              </StatusFeedback>
            </div>
          ) : null}

          <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-6 mt-6">
            <div className="col-span-12">
              {celebrated ? <GoalDoneNotice onDismiss={() => setCelebrated(false)} /> : null}
              {picker.withPicker(
              <StudyCasePanel
                activeCase={activeCase}
                loading={loading}
                mastered={activeMastered}
                record={activeCase ? study.records[caseKey(activeCase)] : undefined}
                view={caseView}
                onViewChange={setCaseView}
                showAlgorithm={showAlgorithm}
                onToggleAlgorithm={() => setShowAlgorithm(value => !value)}
                onToggleMastered={toggleMastered}
                lastElapsed={lastElapsed}
                onTimerComplete={completeTimer}
                timerVersion={timerVersion}
                    onGrade={grade}
                onChooseNext={() => chooseNext()}
                canChooseNext={Boolean(queue.length || ranked.length)}
              />
              )}
              {picker.sheet}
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
                  const found = catalog.find(item => caseKey(item) === key);
                  return found ? ("name" in found && typeof found.name === "string" ? found.name : found.id) : null;
                }}
                onPickCase={key => {
                  const found = catalog.find(item => caseKey(item) === key);
                  if (found) selectCase(found);
                }}
              />
              </PhoneCollapse>
            </div>
          </div>
        </>
      ) : studyLane === "cfop" ? (
        <div className="mt-6">
          <CfopStudyLab language={language} onStatsChange={setCfopStats} />
        </div>
      ) : studyLane === "twoByTwo" ? (
        <div className="mt-6">
          <TwoByTwoStudyLab language={language} onStatsChange={setTwoByTwoStats} />
        </div>
      ) : studyLane === "pyraminx" ? (
        <div className="mt-6">
          <PyraminxStudyLab language={language} onStatsChange={setPyraminxStats} />
        </div>
      ) : studyLane === "skewb" ? (
        <div className="mt-6">
          <SkewbStudyLab language={language} onStatsChange={setSkewbStats} />
        </div>
      ) : studyLane === "roux" ? (
        <div className="mt-6">
          <RouxStudyLab language={language} onStatsChange={setRouxStats} />
        </div>
      ) : studyLane === "sq1" ? (
        <div className="mt-6">
          <SquareOneStudyLab language={language} onStatsChange={setSq1Stats} />
        </div>
      ) : studyLane === "parity" ? (
        <div className="mt-6">
          <FourByFourParityStudyLab language={language} onStatsChange={setParityStats} />
        </div>
      ) : studyLane === "l2e" ? (
        <div className="mt-6">
          <FiveByFiveL2EStudyLab language={language} onStatsChange={setL2EStats} />
        </div>
      ) : studyLane === "l3t" ? (
        <div className="mt-6">
          <FtoL3tStudyLab language={language} onStatsChange={setL3TStats} />
        </div>
      ) : studyLane === "l3t2" ? (
        <div className="mt-6">
          <Fto2LookL3tStudyLab language={language} onStatsChange={setL3T2Stats} />
        </div>
      ) : (
        <div className="mt-6">
          <BldStudyLab language={language} onStatsChange={setBldStats} />
        </div>
      )}
        </>
      )}
    </>
  );

  return (
    <div className="desk:flex desk:h-full desk:min-h-0 desk:flex-col">
      {/* Tiêu đề chỉ để trình đọc màn hình thấy, nên đang tập trung luyện vẫn giữ lại. */}
      <div className="contents">
      <PageHeader
        quiet
        compactOnMobile
        title={t("study.title")}
        description={
          studyView === "train"
            ? t("study.home.subtitle")
            : studyLane === "lastLayer"
            ? t("study.description.lastLayer")
            : studyLane === "bld"
              ? t("study.description.bld")
              : studyLane === "twoByTwo"
                ? t("study.description.twoByTwo")
                : studyLane === "pyraminx"
                  ? t("study.description.pyraminx")
                  : studyLane === "skewb"
                    ? t("study.description.skewb")
                    : studyLane === "roux"
                      ? t("study.description.roux")
                    : studyLane === "sq1"
                      ? t("study.description.sq1")
                      : studyLane === "parity"
                        ? t("study.description.parity")
                        : studyLane === "l2e"
                          ? t("study.description.l2e")
                          : studyLane === "l3t"
                            ? t("study.description.l3t")
                            : studyLane === "l3t2"
                              ? t("study.description.l3t2")
                              : t("study.description.cfop")
        }
      />
      </div>

      {/* Cùng một cây ở cả hai bố cục: xoay iPad qua lại mốc màn hình rộng không gắn lại phần luyện nên không mất phiên đang chạy. */}
      <div
        className={
          wide
            ? "mt-2 grid grid-cols-[16rem_minmax(0,1fr)] items-start gap-6 desk:min-h-0 desk:flex-1 desk:grid-rows-[minmax(0,1fr)] desk:items-stretch"
            : undefined
        }
      >
        {wide ? (
          <div className="desk:min-h-0 desk:overflow-y-auto desk:scroll-hidden">
          <StudySidebar
            view={studyView}
            onViewChange={chooseStudyView}
            lane={studyLane}
            onLaneChange={chooseLane}
            reviewedToday={activeLaneStats?.reviewedToday ?? reviewedToday}
            dailyGoal={activeLaneStats?.dailyGoal ?? study.dailyGoal}
            goalPercent={activeLaneStats?.goalPercent ?? dailyPercent}
            queueCount={activeLaneStats?.queueCount ?? queue.length}
            queuePending={queuePending}
            masteredCount={activeLaneStats?.masteredCount ?? masteredKeys.size}
            catalogCount={activeLaneStats?.catalogCount ?? catalog.length}
            progress={laneProgress}
            footer={backupMenu}
          />
          </div>
        ) : null}
        <div className="min-w-0 desk:min-h-0 desk:overflow-y-auto desk:pb-4 desk:scroll-hidden">
          <ToolbarSetContext.Provider value={wide ? null : setSetGroup}>
            {body}
          </ToolbarSetContext.Provider>
        </div>
      </div>
    </div>
  );
}
