import { LayoutSheet } from "@/components/common/LayoutSheet";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { IconButton, pageGutterClass } from "@/components/ui/StudioUI";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Check, ChevronDown, ChevronUp, LayoutGrid, Target } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { readSolveHistory } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { PillTabs } from "@/components/ui/DesignSystem";
import { DESK_QUERY, useDesk } from "@/lib/useDesk";
import {
  TRACKS,
  TRACK_GROUPS,
  TRACK_STAGES,
  groupOfTrack,
  lessonsOfStage,
  lessonsOfTrack,
  stageKey,
  type LearnLesson,
  type TrackGroupId,
  type TrackId,
} from "../lib/curriculum";
import {
  isSingleStepMilestone,
  milestoneFor,
  nextLesson,
  readLearnProgress,
  recordQuiz,
  stageProgress,
  toggleLesson,
  writeLearnProgress,
  type LearnProgress,
} from "../lib/progress";
import { LessonBody } from "./LessonBody";

const LEARN_TRACK_KEY = "cfop-learn-track-v1";

function readLearnTrack(): TrackId {
  try {
    const value = window.localStorage.getItem(LEARN_TRACK_KEY);
    return TRACKS.find(id => id === value) ?? "333";
  } catch {
    return "333";
  }
}

function writeLearnTrack(track: TrackId) {
  try {
    window.localStorage.setItem(LEARN_TRACK_KEY, track);
  } catch {
    // Bộ nhớ trình duyệt bị chặn: lựa chọn chỉ giữ trong phiên này.
  }
}

/** Tab Lộ trình: bốn chặng, mỗi chặng vài bài ngắn, mốc qua chặng đo bằng dữ liệu Bấm giờ. */
const LEARN_PRESETS = ["focus", "balanced"] as const;
const LEARN_LAYOUT_BLOCKS: readonly BlockDef[] = [
  { id: "progress", presets: ["balanced", "analysis"] },
  { id: "next", presets: ["focus", "balanced", "analysis"] },
];

export function LearnPath() {
  const { t } = useLanguage();
  const [layoutOpen, setLayoutOpen] = useState(false);
  const layoutPrefs = useLayoutPrefs("learn", LEARN_LAYOUT_BLOCKS);
  const [progress, setProgress] = useState<LearnProgress>(() => readLearnProgress());
  const [track, setTrack] = useState<TrackId>(() => readLearnTrack());
  const history = useMemo(() => readSolveHistory(), []);
  const upNext = nextLesson(progress, track);
  const trackLessons = lessonsOfTrack(track);
  const overallDone = trackLessons.filter(lesson => progress.done.includes(lesson.id)).length;
  // Điện thoại và máy tính: không mở sẵn bài nào để danh sách bài của chặng nằm gọn trong một màn hình.
  const [openId, setOpenId] = useState<string | null>(() =>
    typeof window !== "undefined" && window.matchMedia?.(`(max-width: 639px), ${DESK_QUERY}`).matches ? null : (upNext?.id ?? null)
  );
  /** Điện thoại: chỉ chặng đang học mở sẵn, các chặng khác gập lại cho trang ngắn. Desktop luôn mở. */
  const [openStages, setOpenStages] = useState<Set<number>>(() => new Set(upNext ? [upNext.stage] : [0]));
  const toggleStage = (id: number) =>
    setOpenStages(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** Máy tính: mỗi lần chỉ hiện một chặng, chọn chặng bằng hàng tab để cả trang vừa một màn hình. */
  const desk = useDesk();
  const [deskStage, setDeskStage] = useState<number>(() => upNext?.stage ?? TRACK_STAGES[track][0]?.id ?? 0);
  const stages = TRACK_STAGES[track];
  const activeStage = stages.some(stage => stage.id === deskStage) ? deskStage : (stages[0]?.id ?? 0);
  const shownStages = desk ? stages.filter(stage => stage.id === activeStage) : stages;

  const chooseTrack = (next: TrackId) => {
    setTrack(next);
    writeLearnTrack(next);
    const nextUp = nextLesson(progress, next);
    setOpenId(desk ? null : (nextUp?.id ?? null));
    setDeskStage(nextUp?.stage ?? TRACK_STAGES[next][0]?.id ?? 0);
  };

  useEffect(() => {
    writeLearnProgress(progress);
  }, [progress]);

  const openLesson = (lesson: LearnLesson) => {
    setOpenId(lesson.id);
    setOpenStages(current => new Set(current).add(lesson.stage));
    setDeskStage(lesson.stage);
    window.requestAnimationFrame(() =>
      document.getElementById(`lesson-${lesson.id}`)?.scrollIntoView({ block: "start", behavior: "smooth" })
    );
  };

  return (
    <div className={pageGutterClass("wide", "py-3 pb-24 sm:py-6 lg:pb-12 desk:h-full desk:!pb-0 desk:!pt-4")}>
      <div className="grid gap-3 sm:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 xl:gap-24 desk:h-full desk:grid-rows-[minmax(0,1fr)]">
      <div className="flex flex-col gap-3 sm:gap-6 lg:sticky lg:top-24 lg:self-start desk:!top-0 desk:max-h-full desk:overflow-y-auto desk:scroll-hidden">
      <header className="flex flex-col items-center gap-2 text-center lg:items-start lg:text-left">
        <div className="flex flex-row flex-wrap items-center justify-center gap-2 sm:flex-col lg:items-start short:!flex-row">
        <PillTabs<TrackGroupId>
          variant="soft"
          size="sm"
          phoneLimit={2}
          label={t("learn.group.label")}
          value={groupOfTrack(track)}
          onChange={group => chooseTrack(TRACK_GROUPS.find(item => item.id === group)!.tracks[group === "cube" ? 1 : 0]!)}
          options={TRACK_GROUPS.map(group => ({ value: group.id, label: t(`learn.group.${group.id}`) }))}
        />
        <div className="flex min-w-0 items-center gap-2">
        <PillTabs<TrackId>
          variant="soft"
          size="sm"
          label={t("learn.track.label")}
          value={track}
          onChange={chooseTrack}
          options={TRACK_GROUPS.find(group => group.id === groupOfTrack(track))!.tracks.map(id => ({
            value: id,
            label: t(`learn.track.${id}`),
          }))}
        />
        <IconButton label={t("layout.open")} icon={<LayoutGrid aria-hidden="true" />} onClick={() => setLayoutOpen(true)} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2" />
        </div>
        </div>
        <h2 className="m-0 mt-6 text-balance font-display text-3xl font-bold leading-[1.02] tracking-tight text-ink sm:text-5xl xl:text-6xl desk:!mt-3 desk:!text-5xl max-md:mt-2 max-md:text-xl max-md:leading-tight short:!mt-2 short:!text-xl">
          {t(track === "333" ? "learn.path.title" : `learn.path.title.${track}`)}
        </h2>
        {layoutPrefs.isVisible("progress") ? (
        <div className="mt-4 flex w-full max-w-sm items-center gap-3 max-md:mt-0 max-md:justify-center short:mt-0 short:justify-center">
          <div
            role="progressbar"
            aria-label={t("learn.path.overview")}
            aria-valuemin={0}
            aria-valuemax={trackLessons.length}
            aria-valuenow={overallDone}
            className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3 max-md:hidden short:hidden"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${trackLessons.length ? (overallDone / trackLessons.length) * 100 : 0}%` }} />
          </div>
          <span className="shrink-0 text-sm tabular-nums text-muted">
            {t("learn.path.overallDone", { done: overallDone, total: trackLessons.length })}
          </span>
        </div>
        ) : null}
      </header>

      {layoutPrefs.isVisible("next") ? (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-tile-orange p-4 text-on-tile-light sm:gap-4 sm:p-5 lg:flex-col lg:items-start lg:p-7" aria-label={t("learn.path.next")}>
        {upNext ? (
          <>
            <div className="min-w-0">
              <p className="m-0 text-xs font-semibold">{t("learn.path.next")}</p>
              <p className="m-0 mt-1 font-display text-lg font-bold tracking-tight sm:text-2xl lg:text-4xl">{t(`learn.${upNext.id}.title`)}</p>
              <p className="m-0 mt-1 text-sm max-sm:hidden">{t(`learn.${upNext.id}.summary`)}</p>
            </div>
            <Button type="button" onClick={() => openLesson(upNext)}>
              {t("learn.path.continue")}
            </Button>
          </>
        ) : (
          <p className="m-0 text-sm font-medium">{t("learn.path.allDone")}</p>
        )}
      </section>
      ) : null}
      </div>

      {/* Máy tính: hàng tab chọn chặng đứng yên, bài của chặng đang chọn cuộn trong cột của nó. */}
      <div className="desk:flex desk:min-h-0 desk:flex-col desk:gap-4">
      {desk && stages.length > 1 ? (
        <PillTabs<string>
          variant="soft"
          size="sm"
          className="shrink-0 self-start"
          label={t("learn.path.stagesLabel")}
          value={String(activeStage)}
          onChange={value => setDeskStage(Number(value))}
          options={stages.map(stage => ({ value: String(stage.id), label: t("learn.path.stageLabel", { n: stage.id }) }))}
        />
      ) : null}
      <div className="flex flex-col gap-3 sm:gap-8 desk:min-h-0 desk:overflow-y-auto desk:scroll-hidden desk:pb-6">

      {shownStages.map(stage => {
        const counts = stageProgress(progress, stage.id, track);
        const milestone = milestoneFor(stage.milestone, progress, history, counts);
        const stageOpen = openStages.has(stage.id);
        return (
          <section key={stage.id} aria-labelledby={`stage-${stage.id}`}>
            <button
              type="button"
              aria-expanded={stageOpen}
              onClick={() => toggleStage(stage.id)}
              className="flex w-full flex-col gap-2 rounded-card px-1 py-3 text-left max-sm:bg-surface max-sm:px-4 sm:pointer-events-none sm:pb-4"
            >
              <p className="m-0 flex items-center justify-between gap-2 text-xs font-semibold text-muted">
                <span>
                  {t("learn.path.stageLabel", { n: stage.id })} · {t("learn.path.lessonsDone", counts)}
                </span>
                <span className="text-base sm:hidden" aria-hidden="true">
                  {stageOpen ? <ChevronUp /> : <ChevronDown />}
                </span>
              </p>
              <h3 id={`stage-${stage.id}`} className="m-0 font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                {t(`${stageKey(track, stage.id)}.title`)}
              </h3>
              <p className="m-0 text-sm text-muted max-sm:hidden">{t(`${stageKey(track, stage.id)}.summary`)}</p>
              <p
                className={cn(
                  "m-0 mt-1 inline-flex w-fit max-w-full items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium",
                  !stageOpen && "max-sm:hidden",
                  milestone.met ? "bg-success-soft text-success" : "bg-surface-2 text-ink"
                )}
              >
                {milestone.met ? <Check aria-hidden="true" /> : <Target aria-hidden="true" />}
                <span>
                  {t("learn.path.milestone")}: {t(`learn.milestone.${stage.milestone}`)}
                  {milestone.met
                    ? ` · ${t("learn.path.milestoneMet")}`
                    : isSingleStepMilestone(stage.milestone)
                      ? ""
                      : ` · ${t("learn.path.milestoneProgress", {
                          have: milestone.have,
                          need: milestone.need,
                        })}`}
                </span>
              </p>
            </button>
            <ul className={cn("m-0 flex list-none flex-col overflow-hidden rounded-card bg-surface p-0 max-sm:mt-2", !stageOpen && "max-sm:hidden")}>
              {lessonsOfStage(stage.id, track).map(lesson => {
                const done = progress.done.includes(lesson.id);
                const open = openId === lesson.id;
                return (
                  <li key={lesson.id} id={`lesson-${lesson.id}`} className="scroll-mt-24">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : lesson.id)}
                      className="flex min-h-14 w-full items-center gap-3 bg-surface px-5 py-3 text-left transition hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-primary/20 sm:px-6"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "grid size-7 shrink-0 place-items-center rounded-full text-sm",
                          done ? "bg-success text-on-primary" : "bg-surface-2 text-muted"
                        )}
                      >
                        {done ? <Check aria-hidden="true" /> : trackLessons.indexOf(lesson) + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{t(`learn.${lesson.id}.title`)}</span>
                        <span className="block text-sm text-muted max-sm:hidden">{t(`learn.${lesson.id}.summary`)}</span>
                      </span>
                      {open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
                    </button>
                    {open ? (
                      <div className="px-5 pb-6 sm:px-6">
                        <LessonBody
                          lesson={lesson}
                          done={done}
                          quizBest={progress.quizBest}
                          onToggle={() => setProgress(value => toggleLesson(value, lesson.id))}
                          onQuizFinish={score => setProgress(value => recordQuiz(value, score))}
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      </div>
      </div>
      </div>
      <LayoutSheet
        open={layoutOpen}
        onOpenChange={setLayoutOpen}
        title={t("learn.layout.title")}
        preset={layoutPrefs.layout.preset}
        presets={LEARN_PRESETS}
        blocks={[]}
        extraToggles={layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`learn.layout.${def.id}`), visible: layoutPrefs.isVisible(def.id) }))}
        onPreset={layoutPrefs.setPreset}
        onToggle={layoutPrefs.setVisible}
        onReorder={layoutPrefs.setOrder}
        onReset={layoutPrefs.reset}
        custom={layoutPrefs.custom}
        device={layoutPrefs.device}
      />
    </div>
  );
}
