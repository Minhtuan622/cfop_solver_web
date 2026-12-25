import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { readLearnProgress } from "@/features/learn/lib/progress";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useCaseStudyLane } from "@/features/case-study";
import { cfopLaneStore } from "@/features/cfop/lib/cfopStudy";
import { caseStudyKey, todayReviewCount } from "@/lib/caseStudy";
import { cn } from "@/lib/utils";
import { reviewStreak } from "@/features/case-study/reviewStreak";
import { summarizeSession, type SessionSummary } from "@/features/case-study/sessionSummary";
import { formatTimerReadout } from "@/lib/solveHistory";
import {
  STUDY_PATH,
  pathProgress,
  startStepId,
  stepCases,
  todayPlan,
  type StudyPathStepId,
} from "../lib/studyPath";
import type { CfopCatalogCase } from "@/features/cfop/lib/cfopCatalog";
import { CaseDiagramImage } from "./CaseDiagramImage";
import { CasePickerSheet } from "./CasePickerSheet";
import { OpenCasePickerContext } from "@/features/case-study/casePickContext";
import { StudyPracticeCard } from "./StudyPracticeCard";
import { Sheet } from "@/components/ui/Sheet";
import { OptionsChoices } from "@/components/common/OptionsSheet";
import { STUDY_LANE_GROUPS, laneName, type StudyLane } from "../lib/studyLaneGroups";
import { Badge } from "@/components/ui/Badge";

export type StudyHomeProps = {
  /** Báo khi vào hay thoát buổi luyện, để màn hẹp giấu đầu trang. */
  onPracticingChange?: (practicing: boolean) => void;
  onOpenLibrary: () => void;
  /** Chọn bộ của khối khác: mở bộ đó cùng bảng chọn trường hợp. */
  onPickOtherLane: (lane: StudyLane) => void;
};

/** Phần Luyện của trang Học thêm: một việc tiếp theo, một nút, kèm lộ trình PLL → OLL → F2L. */
export function StudyHome({ onOpenLibrary, onPickOtherLane, onPracticingChange }: StudyHomeProps) {
  const { t } = useLanguage();
  const [stepId, setStepId] = useState<StudyPathStepId>(() => {
    // Bài học trong Lộ trình mở thẳng bộ của mình bằng `?path=`.
    const requested = new URLSearchParams(window.location.search).get("path");
    const fromLesson = STUDY_PATH.find(item => item.family && item.id === requested);
    if (fromLesson) return fromLesson.id;
    const study = cfopLaneStore.read();
    return startStepId(pathProgress(cfopLaneStore.readMasteredKeys(), study.records));
  });
  // Giữ ở đây vì đổi bước sẽ gắn lại phần bên trong.
  const [pickingId, setPickingId] = useState<StudyPathStepId | null>(null);
  const [picked, setPicked] = useState<CfopCatalogCase | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const pickingStep = STUDY_PATH.find(item => item.id === pickingId);
  return (
    <>
      <StudyStepSession
        summary={summary}
        onSummary={setSummary}
        key={stepId}
        stepId={stepId}
        onStepChange={setStepId}
        picked={picked}
        onPickedUsed={() => setPicked(null)}
        onChooseCase={setPickingId}
        onOpenLibrary={onOpenLibrary}
        onPickOtherLane={onPickOtherLane}
        onPracticingChange={onPracticingChange}
      />
      <CasePickerSheet
        open={Boolean(pickingStep)}
        setLabel={pickingStep ? t(pickingStep.labelKey) : ""}
        cases={pickingId ? stepCases(pickingId) : []}
        masteredKeys={pickingId ? cfopLaneStore.readMasteredKeys() : new Set()}
        onClose={() => setPickingId(null)}
        onPick={item => {
          setStepId(pickingId!);
          setPicked(item);
          setPickingId(null);
        }}
      />
    </>
  );
}

function StudyStepSession({
  stepId,
  onStepChange,
  onOpenLibrary,
  onPickOtherLane,
  onPracticingChange,
  summary,
  onSummary,
  picked,
  onPickedUsed,
  onChooseCase,
}: StudyHomeProps & {
  stepId: StudyPathStepId;
  onStepChange: (id: StudyPathStepId) => void;
  /** Case vừa chọn trong bảng: mở thẳng thẻ luyện của nó. */
  picked: CfopCatalogCase | null;
  onPickedUsed: () => void;
  onChooseCase: (id: StudyPathStepId) => void;
  summary: SessionSummary | null;
  onSummary: (summary: SessionSummary | null) => void;
}) {
  const { t } = useLanguage();
  const [otherOpen, setOtherOpen] = useState(false);
  const step = STUDY_PATH.find(item => item.id === stepId)!;
  const catalog = useMemo(() => stepCases(stepId), [stepId]);
  const lane = useCaseStudyLane({
    store: cfopLaneStore,
    catalog,
    family: step.family ?? undefined,
    reviewFirst: true,
  });
  const [practicing, setPracticing] = useState(false);
  useEffect(() => onPracticingChange?.(practicing), [practicing, onPracticingChange]);

  const progress = useMemo(
    () => pathProgress(lane.masteredKeys, lane.study.records),
    [lane.masteredKeys, lane.study.records]
  );
  const current = progress.find(item => item.id === stepId)!;
  const plan = useMemo(
    () => todayPlan(catalog, lane.study.records, lane.masteredKeys),
    [catalog, lane.study.records, lane.masteredKeys]
  );
  const props = lane.casePanelProps;
  const activeCase = props.activeCase as (typeof catalog)[number] | null;
  const nextIsReview = Boolean(activeCase && lane.masteredKeys.has(caseStudyKey(activeCase)));
  const setLabel = t(step.labelKey);

  const startedAt = useRef(0);
  // Bấm "Bắt đầu học" bằng phím thì nút biến mất; đưa tiêu điểm vào thẻ luyện để Tab đi tiếp từ đó.
  const practiceRef = useRef<HTMLDivElement>(null);
  // Thoát buổi luyện thì trả tiêu điểm về nút học tiếp, không để rơi về đầu trang.
  const continueRef = useRef<HTMLDivElement>(null);
  const wasPracticing = useRef(practicing);
  useEffect(() => {
    if (practicing) practiceRef.current?.focus({ preventScroll: true });
    else if (wasPracticing.current) continueRef.current?.querySelector("button")?.focus({ preventScroll: true });
    wasPracticing.current = practicing;
  }, [practicing]);
  const startPractice = () => {
    startedAt.current = Date.now();
    onSummary(null);
    setPracticing(true);
  };
  const selectCase = lane.catalogPanelProps.onSelect;
  useEffect(() => {
    if (!picked) return;
    selectCase(picked);
    // Đổi trường hợp giữa buổi thì giữ nguyên buổi đang đếm.
    if (!practicing) startPractice();
    onPickedUsed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);
  const exitPractice = () => {
    setPracticing(false);
    onSummary(summarizeSession(lane.study.records, startedAt.current));
    const next = startStepId(pathProgress(lane.masteredKeys, lane.study.records));
    if (next !== stepId) onStepChange(next);
  };

  if (practicing && step.family) {
    return (
      <div ref={practiceRef} tabIndex={-1} className="rounded-card">
        <OpenCasePickerContext.Provider value={() => onChooseCase(stepId)}>
        <StudyPracticeCard
          activeCase={activeCase}
          setLabel={setLabel}
          setMastered={current.mastered}
          setTotal={current.total}
          mastered={props.mastered}
          record={props.record}
          showAlgorithm={props.showAlgorithm}
          onToggleAlgorithm={props.onToggleAlgorithm}
          onToggleMastered={props.onToggleMastered}
          lastElapsed={props.lastElapsed}
          onTimerComplete={props.onTimerComplete}
          timerVersion={props.timerVersion}
          onGrade={props.onGrade}
          onChooseNext={props.onChooseNext}
          canChooseNext={props.canChooseNext}
          reviewedToday={todayReviewCount(lane.study.records)}
          onDailyGoalChange={lane.setDailyGoal}
          dailyGoal={lane.study.dailyGoal}
          onExit={exitPractice}
        />
        </OpenCasePickerContext.Provider>
      </div>
    );
  }

  const fresh = current.mastered === 0 && current.due === 0;
  const todayLine =
    plan.due > 0
      ? t("study.home.today", { due: plan.due, fresh: plan.fresh })
      : t("study.home.todayNew", { fresh: plan.fresh });
  const why = !activeCase
    ? ""
    : nextIsReview
      ? plan.overdueDays >= 1
        ? t("study.home.whyOverdue", { days: plan.overdueDays })
        : t("study.home.whyReview")
      : t("study.home.whyNew", { set: setLabel });
  const caseName =
    activeCase && "name" in activeCase && typeof activeCase.name === "string"
      ? activeCase.name
      : activeCase?.id;

  const streak = reviewStreak();
  const done = todayReviewCount(lane.study.records);
  const goal = lane.study.dailyGoal;
  // Nợ nhiều thì nói rõ làm bao nhiêu là đủ, để con số cần ôn không làm người học nản.
  const goalLine =
    done >= goal
      ? t("study.home.goalReached", { done, goal })
      : plan.due > goal - done
        ? t("study.home.goalEnough", { done, goal })
        : null;
  // Người chưa học xong phương pháp cơ bản và chưa ôn công thức nào: chỉ đường về Lộ trình.
  const beginner =
    !lane.masteredKeys.size &&
    !Object.keys(lane.study.records).length &&
    !readLearnProgress().done.includes("s1-topedges");

  return (
    <div className="flex flex-col gap-4 max-sm:gap-3 lg:gap-6">
      {summary || streak > 1 ? (
        <p className="m-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-card bg-success-soft px-4 py-3 text-sm text-ink" role="status">
          {summary ? (
            <span>
              {t("study.session.summary", {
                reviewed: summary.reviewed,
                remembered: summary.remembered,
                average: formatTimerReadout(summary.averageMs),
              })}
            </span>
          ) : null}
          {streak > 1 ? <strong className="font-semibold">{t("study.streak", { days: streak })}</strong> : null}
        </p>
      ) : null}
      {beginner ? (
        <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-card bg-surface px-4 py-3 text-sm text-muted">
          <span>{t("study.home.beginnerHint")}</span>
          <Link href="/learn" className="font-semibold text-primary underline underline-offset-4">
            {t("study.home.beginnerLink")}
          </Link>
        </p>
      ) : null}
      {step.family && activeCase ? (
        <section
          className="grid grid-cols-[min(6rem,28vw)_minmax(0,1fr)] items-center gap-4 rounded-card bg-surface p-4 sm:grid-cols-[minmax(0,13.75rem)_minmax(0,1fr)] sm:gap-8 sm:p-6 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] lg:gap-8 lg:p-8"
          aria-label={t("study.home.nextLabel")}
        >
          <div className="mx-auto w-full max-w-56 rounded-card bg-surface-2 p-2 sm:p-4">
            <CaseDiagramImage
              lane="cfop"
              state={`cfop:${activeCase.id}`}
              label={caseName ?? ""}
              compact={false}
              facelets={activeCase.state}
              caseId={activeCase.id}
              family={activeCase.family}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted">
                {fresh ? t("study.home.startLabel") : t("study.home.nextLabel")}
              </span>
              {nextIsReview ? (
                <Badge tone="warning">
                  {plan.overdueDays >= 1
                    ? t("study.home.overdue", { days: plan.overdueDays })
                    : t("study.home.dueToday")}
                </Badge>
              ) : (
                <Badge tone="soft">
                  {t("study.home.new")}
                </Badge>
              )}
            </div>
            <h2 className="text-xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl lg:text-4xl">
              {setLabel} · {caseName}
            </h2>
            <p className="text-muted max-sm:hidden">{why}</p>
            {goalLine ? <p className="m-0 text-sm text-ink">{goalLine}</p> : null}
            <div ref={continueRef} className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
              <Button type="button" variant="primary" size="lg" className="max-sm:h-auto max-sm:w-full max-sm:whitespace-normal max-sm:py-2" onClick={startPractice}>
                {fresh ? t("study.home.start") : t("study.home.continue")}
              </Button>
              <span className="text-sm text-muted lg:hidden max-sm:hidden">{todayLine}</span>
            </div>
            <dl className="mt-2 hidden grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-3 lg:grid">
              {[
                { label: t("study.home.statDue"), value: plan.due },
                { label: t("study.home.statNew"), value: plan.fresh },
                { label: t("study.home.statMastered"), value: `${current.mastered}/${current.total}` },
              ].map(item => (
                <div key={item.label} className="rounded-panel bg-surface-2 px-4 py-3">
                  <dt className="text-xs text-muted">{item.label}</dt>
                  <dd className="m-0 font-display text-2xl font-semibold tabular-nums text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-card bg-surface p-5 sm:p-6">
          <h2 className="text-xl font-semibold tracking-tight text-ink">{t("study.home.doneTitle")}</h2>
          <p className="text-muted">{t("study.home.doneHint")}</p>
          <div>
            <Button type="button" variant="primary" size="lg" onClick={onOpenLibrary}>
              {t("study.home.openLibrary")}
            </Button>
          </div>
        </section>
      )}

      <section className="rounded-card bg-surface p-4 sm:p-6 lg:p-8" aria-label={t("study.path.label")}>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 max-sm:mb-2 sm:mb-4">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{t("study.path.title")}</h2>
          <p className="text-sm text-muted max-sm:hidden">{t("study.path.hint")}</p>
          <Button type="button" variant="soft" size="sm" className="self-center" onClick={() => setOtherOpen(true)}>
            {t("study.path.otherPuzzle")}
          </Button>
        </div>
        <Sheet open={otherOpen} onOpenChange={setOtherOpen} title={t("study.path.otherPuzzle")} quietOpen>
          <OptionsChoices<string>
            title={t("study.groupLabel")}
            value=""
            columns={2}
            options={STUDY_LANE_GROUPS.filter(group => group.id !== "333").flatMap(group =>
              group.lanes.map(id => ({ value: id as string, label: laneName(group, id, t) }))
            )}
            onChange={id => {
              setOtherOpen(false);
              onPickOtherLane(id as StudyLane);
            }}
          />
        </Sheet>
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2 sm:gap-3 lg:grid-cols-2">
          {STUDY_PATH.map((item, index) => {
            const info = progress.find(entry => entry.id === item.id)!;
            const active = item.id === stepId;
            const percent = info.total ? Math.round((info.mastered / info.total) * 100) : 0;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  onClick={() => {
                    if (!item.family) return onOpenLibrary();
                    onStepChange(item.id);
                    onChooseCase(item.id);
                  }}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-panel p-4 max-sm:p-3 max-md:gap-2 short:gap-2 short:p-3 text-left transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                    active ? "bg-primary-soft" : "bg-surface-2 hover:bg-surface-3"
                  )}
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold max-md:size-6 max-md:text-xs short:size-6 short:text-xs",
                      active ? "bg-ink text-canvas" : "bg-surface-3 text-ink"
                    )}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-sm font-semibold text-ink">
                      {t(item.labelKey)}
                      {item.family ? (
                        // Trên điện thoại (kể cả xoay ngang) và máy tính bảng, dòng "0/21 đã thuộc" bên dưới đã có tổng số, ẩn để khỏi trùng.
                        <span className="font-normal text-muted max-md:hidden short:hidden pad:hidden">
                          {" · "}
                          {t("study.path.cases", { count: info.total })}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-xs text-muted short:hidden">{t(item.descKey)}</span>
                    {item.family ? (
                      <>
                        <ProgressBar value={percent} className="mt-1 w-full max-md:hidden short:hidden pad:hidden" />
                        <span className="flex flex-wrap gap-x-2 text-xs tabular-nums text-muted">
                          <span className="whitespace-nowrap">{t("study.laneProgress", { mastered: info.mastered, total: info.total })}</span>
                          {info.due > 0 ? (
                            <span className="whitespace-nowrap font-semibold text-warning">
                              {t("study.path.dueBadge", { count: info.due })}
                            </span>
                          ) : null}
                        </span>
                      </>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Trên điện thoại tab Thư viện đã nằm ngay trên đầu, thẻ này trùng nên ẩn đi. */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface p-4 sm:p-6 lg:p-8 max-sm:hidden pad:hidden">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-ink">{t("study.home.libraryTitle")}</h2>
          <p className="text-sm text-muted max-sm:hidden">{t("study.home.libraryHint")}</p>
        </div>
        <Button type="button" variant="soft" size="md" onClick={onOpenLibrary}>
          {t("study.home.openLibrary")}
        </Button>
      </section>
    </div>
  );
}
