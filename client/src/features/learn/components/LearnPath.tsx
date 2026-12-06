import { pageGutterClass } from "@/components/ui/StudioUI";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Check, ChevronDown, ChevronUp, Target } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { readSolveHistory } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { PillTabs } from "@/components/ui/DesignSystem";
import {
  TRACKS,
  TRACK_STAGES,
  lessonsOfStage,
  lessonsOfTrack,
  stageKey,
  type LearnLesson,
  type TrackId,
} from "../lib/curriculum";
import {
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
export function LearnPath() {
  const { t } = useLanguage();
  const [progress, setProgress] = useState<LearnProgress>(() => readLearnProgress());
  const [track, setTrack] = useState<TrackId>(() => readLearnTrack());
  const history = useMemo(() => readSolveHistory(), []);
  const upNext = nextLesson(progress, track);
  const trackLessons = lessonsOfTrack(track);
  // Điện thoại: không mở sẵn bài nào để danh sách bài nằm gọn trong một màn hình.
  const [openId, setOpenId] = useState<string | null>(() =>
    typeof window !== "undefined" && window.matchMedia?.("(max-width: 639px)").matches ? null : (upNext?.id ?? null)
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

  const chooseTrack = (next: TrackId) => {
    setTrack(next);
    writeLearnTrack(next);
    setOpenId(nextLesson(progress, next)?.id ?? null);
  };

  useEffect(() => {
    writeLearnProgress(progress);
  }, [progress]);

  const openLesson = (lesson: LearnLesson) => {
    setOpenId(lesson.id);
    setOpenStages(current => new Set(current).add(lesson.stage));
    window.requestAnimationFrame(() =>
      document.getElementById(`lesson-${lesson.id}`)?.scrollIntoView({ block: "start", behavior: "smooth" })
    );
  };

  return (
    <div className={pageGutterClass("default", "py-3 pb-24 sm:py-6 lg:pb-12")}>
      <div className="flex max-w-4xl flex-col gap-3 sm:gap-6">
      <header className="flex flex-col gap-2">
        <PillTabs<TrackId>
          variant="soft"
          size="sm"
          label={t("learn.track.label")}
          value={track}
          onChange={chooseTrack}
          options={TRACKS.map(id => ({ value: id, label: t(`learn.track.${id}`) }))}
        />
        <h2 className="m-0 text-2xl font-semibold tracking-tight text-ink max-sm:sr-only">
          {t(track === "333" ? "learn.path.title" : `learn.path.title.${track}`)}
        </h2>
        <p className="m-0 text-sm text-muted max-sm:hidden">
          {t(track === "333" ? "learn.path.subtitle" : `learn.path.subtitle.${track}`)}
        </p>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-primary-soft p-4 sm:gap-4 sm:p-5" aria-label={t("learn.path.next")}>
        {upNext ? (
          <>
            <div className="min-w-0">
              <p className="m-0 text-xs font-semibold tracking-[0.12em] text-primary uppercase">{t("learn.path.next")}</p>
              <p className="m-0 mt-1 text-lg font-semibold text-ink">{t(`learn.${upNext.id}.title`)}</p>
              <p className="m-0 mt-1 text-sm text-muted max-sm:hidden">{t(`learn.${upNext.id}.summary`)}</p>
            </div>
            <Button type="button" onClick={() => openLesson(upNext)}>
              {t("learn.path.continue")}
            </Button>
          </>
        ) : (
          <p className="m-0 text-sm font-medium text-ink">{t("learn.path.allDone")}</p>
        )}
      </section>

      {TRACK_STAGES[track].map(stage => {
        const counts = stageProgress(progress, stage.id, track);
        const milestone = milestoneFor(stage.milestone, progress, history, counts);
        const stageOpen = openStages.has(stage.id);
        return (
          <section key={stage.id} className="rounded-card bg-surface" aria-labelledby={`stage-${stage.id}`}>
            <button
              type="button"
              aria-expanded={stageOpen}
              onClick={() => toggleStage(stage.id)}
              className="flex w-full flex-col gap-2 p-4 text-left sm:pointer-events-none sm:p-6"
            >
              <p className="m-0 flex items-center justify-between gap-2 text-xs font-semibold tracking-[0.12em] text-muted uppercase">
                <span>
                  {t("learn.path.stageLabel", { n: stage.id })} · {t("learn.path.lessonsDone", counts)}
                </span>
                <span className="text-base sm:hidden" aria-hidden="true">
                  {stageOpen ? <ChevronUp /> : <ChevronDown />}
                </span>
              </p>
              <h3 id={`stage-${stage.id}`} className="m-0 text-xl font-semibold tracking-tight text-ink">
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
                    : stage.milestone === "cfop" || stage.milestone === "twoSpeed" || stage.milestone === "fourSpeed" || stage.milestone === "fiveSpeed" || stage.milestone === "sixSpeed" || stage.milestone === "sevenSpeed"
                      ? ""
                      : ` · ${t("learn.path.milestoneProgress", {
                          have: milestone.have,
                          need: milestone.need,
                        })}`}
                </span>
              </p>
            </button>
            <ul className={cn("m-0 flex list-none flex-col p-0", !stageOpen && "max-sm:hidden")}>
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
  );
}
