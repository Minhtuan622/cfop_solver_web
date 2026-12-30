import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { scrollBehavior } from "@/lib/motion";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { pageGutterClass } from "@/components/ui/StudioUI";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Check, ChevronDown, ChevronUp, Target } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatTimerReadout, readSolveHistory } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { readHistoryView, scrollContainerOf, writeHistoryView } from "@/lib/historyViewState";
import { settlePosition } from "@/lib/settlePosition";
import { OptionsChoices } from "@/components/common/OptionsSheet";
import { DESK_QUERY, useDesk } from "@/lib/useDesk";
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
import { toast } from "sonner";
import { lessonXp } from "@/lib/mascotXp";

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

/** Bài đang mở, nhớ trong phiên để từ lời giải mẫu quay lại không phải tìm lại chỗ đang đọc. */
const LEARN_OPEN_KEY = "cfop-learn-open";

function readOpenLesson(track: TrackId): LearnLesson | undefined {
  try {
    const id = window.sessionStorage.getItem(LEARN_OPEN_KEY);
    return lessonsOfTrack(track).find(lesson => lesson.id === id);
  } catch {
    return undefined;
  }
}

function writeOpenLesson(id: string | null) {
  try {
    if (id) window.sessionStorage.setItem(LEARN_OPEN_KEY, id);
    else window.sessionStorage.removeItem(LEARN_OPEN_KEY);
  } catch {
    // Bộ nhớ trình duyệt bị chặn: quay lại thì danh sách bài gập như cũ.
  }
}

/** Máy tính: cột bài tự cuộn; điện thoại: cả trang cuộn. */
function lessonPane(list: HTMLElement): Element {
  return list.scrollHeight > list.clientHeight && /auto|scroll/.test(getComputedStyle(list).overflowY) ? list : scrollContainerOf(list);
}

/** Chỗ đang đọc, cất theo mục lịch sử: bấm Quay lại từ bài tập, thư viện hay bấm giờ thì về đúng dòng cũ. */
const LEARN_VIEW_KEY = "cfopLearnView";
type LearnView = { track: TrackId; lesson: string | null; stages: number[]; deskStage: number; scroll: number };

/** Tab Lộ trình: các chặng theo loại khối, mỗi chặng vài bài ngắn, mốc qua chặng đo bằng dữ liệu Bấm giờ. */
const LEARN_PRESETS = ["focus", "balanced"] as const;
const LEARN_LAYOUT_BLOCKS: readonly BlockDef[] = [
  { id: "progress", presets: ["balanced", "analysis"] },
  { id: "next", presets: ["focus", "balanced", "analysis"] },
];

export function LearnPath() {
  const { t } = useLanguage();
  const layoutPrefs = useLayoutPrefs("learn", LEARN_LAYOUT_BLOCKS);
  const learnLayout: PageLayoutOptions = {
    title: t("learn.layout.title"),
    preset: layoutPrefs.layout.preset,
    presets: LEARN_PRESETS,
    blocks: [],
    extraToggles: layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`learn.layout.${def.id}`), visible: layoutPrefs.isVisible(def.id) })),
    onPreset: layoutPrefs.setPreset,
    onToggle: layoutPrefs.setVisible,
    onReorder: layoutPrefs.setOrder,
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
  };
  const [progress, setProgress] = useState<LearnProgress>(() => readLearnProgress());
  const [track, setTrack] = useState<TrackId>(() => readLearnTrack());
  const history = useMemo(() => readSolveHistory(), []);
  const upNext = nextLesson(progress, track);
  const trackLessons = lessonsOfTrack(track);
  const overallDone = trackLessons.filter(lesson => progress.done.includes(lesson.id)).length;
  // Điện thoại và máy tính: không mở sẵn bài nào để danh sách bài của chặng nằm gọn trong một màn hình.
  const [resumed] = useState(() => readOpenLesson(track));
  const [returned] = useState(() => {
    const view = readHistoryView<LearnView>(LEARN_VIEW_KEY);
    return view.track === track && view.lesson === (resumed?.id ?? null) ? view : null;
  });
  const [openId, setOpenId] = useState<string | null>(() => {
    if (resumed) return resumed.id;
    return typeof window !== "undefined" && window.matchMedia?.(`(max-width: 639px), ${DESK_QUERY}`).matches ? null : (upNext?.id ?? null);
  });
  /** Điện thoại: chỉ chặng đang học mở sẵn, các chặng khác gập lại cho trang ngắn. Desktop luôn mở. */
  const [openStages, setOpenStages] = useState<Set<number>>(
    () => new Set(returned?.stages ?? [upNext?.stage ?? 0, ...(resumed ? [resumed.stage] : [])])
  );
  const toggleStage = (id: number) =>
    setOpenStages(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** Máy tính: mỗi lần chỉ hiện một chặng, chọn chặng trong bảng Tùy chọn để cả trang vừa một màn hình. */
  const desk = useDesk();
  const [deskStage, setDeskStage] = useState<number>(() => returned?.deskStage ?? resumed?.stage ?? upNext?.stage ?? TRACK_STAGES[track][0]?.id ?? 0);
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

  const scrollToLesson = (id: string) =>
    window.requestAnimationFrame(() =>
      document.getElementById(`lesson-${id}`)?.scrollIntoView({ block: "start", behavior: scrollBehavior() })
    );

  useEffect(() => {
    writeOpenLesson(openId);
  }, [openId]);

  const listRef = useRef<HTMLDivElement>(null);
  /** Đang trả về chỗ đọc cũ: chưa ghi chỗ cuộn, kẻo đè mất bằng một chỗ dở dang. */
  const settling = useRef(false);
  useEffect(() => {
    if (!returned && resumed) scrollToLesson(resumed.id);
    const top = returned?.scroll;
    if (!top) return;
    settling.current = true;
    // Khối 3D trong bài hiện sau nên trang chưa đủ dài ngay; thử lại tới khi về đúng dòng cũ.
    return settlePosition(() => {
      if (!listRef.current) return false;
      const pane = lessonPane(listRef.current);
      if (Math.abs(pane.scrollTop - top) > 2) pane.scrollTo?.({ top, behavior: "instant" });
      return Math.abs(pane.scrollTop - top) <= 2;
    }, { onDone: () => { settling.current = false; } });
  }, [resumed, returned]);

  useEffect(() => {
    let timer = 0;
    const save = () => {
      if (!listRef.current || settling.current) return;
      writeHistoryView<LearnView>(LEARN_VIEW_KEY, {
        track,
        lesson: openId,
        stages: Array.from(openStages),
        deskStage,
        scroll: lessonPane(listRef.current).scrollTop,
      });
    };
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, 150);
    };
    later();
    window.addEventListener("scroll", later, { capture: true, passive: true });
    // Rời trang trước khi kịp ghi thì bỏ, để không ghi nhầm vào mục lịch sử của trang mới.
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", later, { capture: true });
    };
  }, [track, openId, openStages, deskStage]);

  const lastToggle = useRef(-Infinity);
  const openLesson = (lesson: LearnLesson) => {
    setOpenId(lesson.id);
    setOpenStages(current => new Set(current).add(lesson.stage));
    setDeskStage(lesson.stage);
    scrollToLesson(lesson.id);
    // Đưa tiêu điểm tới tên bài vừa mở, không phải tự dò lại trong danh sách.
    window.requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`#lesson-${lesson.id} > button`)?.focus({ preventScroll: true })
    );
  };

  return (
    <div className={pageGutterClass("wide", "py-3 pb-24 sm:py-6 lg:pb-12 desk:h-full desk:!pb-0 desk:!pt-4")}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 xl:gap-24 desk:h-full desk:grid-rows-[minmax(0,1fr)]">
      <div className="flex flex-col gap-3 sm:gap-6 lg:sticky lg:top-24 lg:self-start sticky-column desk:!top-0 desk:max-h-full desk:overflow-y-auto desk:scroll-hidden">
      <header className="relative flex flex-col items-start gap-2 pr-12 text-left">
        <PageOptions layout={learnLayout} className="absolute right-0 top-0">
          {close => (
            <>
              {desk && stages.length > 1 ? (
                <OptionsChoices<string>
                  title={t("learn.path.stagesLabel")}
                  columns={stages.length > 4 ? 2 : 1}
                  value={String(activeStage)}
                  options={stages.map(stage => ({ value: String(stage.id), label: t("learn.path.stageLabel", { n: stage.id }) }))}
                  onChange={value => {
                    setDeskStage(Number(value));
                    close();
                  }}
                />
              ) : null}
            </>
          )}
        </PageOptions>
        <h2 className="m-0 min-w-0 max-w-full break-words text-balance font-display text-3xl font-bold leading-[1.02] tracking-tight text-ink sm:text-5xl xl:text-6xl desk:!text-5xl max-md:text-xl max-md:leading-tight short:!text-xl">
          {/* "Square-1" không được gãy đôi ở dấu gạch nối khi xuống dòng. */}
          {t(track === "333" ? "learn.path.title" : `learn.path.title.${track}`)
            .split(/(Square-1)/)
            .map(part => (part === "Square-1" ? <span key={part} className="whitespace-nowrap">{part}</span> : part))}
        </h2>
        <Select
          aria-label={t("learn.track.label")}
          className="w-full max-w-60"
          buttonClassName="h-10"
          value={track}
          onChange={event => chooseTrack(event.target.value as TrackId)}
        >
          {TRACKS.map(id => (
            <option key={id} value={id}>
              {t(`learn.track.${id}`)}
            </option>
          ))}
        </Select>
        {layoutPrefs.isVisible("progress") ? (
        <div className="mt-4 flex w-full max-w-sm items-center gap-3 max-md:mt-0 short:mt-0">
          <ProgressBar value={overallDone} max={trackLessons.length} label={t("learn.path.overview")} valueText={`${overallDone}/${trackLessons.length}`} size="md" className="flex-1 max-md:hidden short:hidden" />
          <span className="shrink-0 text-sm tabular-nums text-muted">
            {t("learn.path.overallDone", { done: overallDone, total: trackLessons.length })}
          </span>
        </div>
        ) : null}
      </header>

      {layoutPrefs.isVisible("next") ? (
      <section className="cfop-feature flex flex-wrap items-center justify-between gap-3 rounded-card bg-tile-orange p-4 text-on-tile-light sm:gap-4 sm:p-5 lg:flex-col lg:items-start lg:p-7" aria-label={t("learn.path.next")}>
        {upNext ? (
          <>
            <div className="min-w-0">
              <p className="m-0 text-xs font-semibold">
                {t(overallDone ? "learn.path.next" : "learn.path.first")} · {t(`learn.track.${track}`)} · {t("learn.path.overallDone", { done: overallDone, total: trackLessons.length })}
              </p>
              <p className="m-0 mt-1 font-display text-lg font-bold tracking-tight sm:text-2xl lg:text-4xl">{t(`learn.${upNext.id}.title`)}</p>
              <p className="m-0 mt-1 text-sm max-sm:hidden">{t(`learn.${upNext.id}.summary`)}</p>
            </div>
            <Button type="button" onClick={() => openLesson(upNext)}>
              {t(overallDone ? "learn.path.continue" : "learn.path.start")}
            </Button>
          </>
        ) : (
          <p className="m-0 text-sm font-medium">{t("learn.path.allDone")}</p>
        )}
      </section>
      ) : null}
      </div>

      {/* Máy tính: bài của chặng đang chọn cuộn trong cột của nó (đổi chặng ở nút Tùy chọn). */}
      <div className="desk:flex desk:min-h-0 desk:flex-col desk:gap-4">
      <div ref={listRef} className="flex flex-col gap-3 sm:gap-8 desk:min-h-0 desk:overflow-y-auto desk:scroll-hidden desk:pb-6">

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
                      ? milestone.currentMs === undefined
                        ? ""
                        : ` · ${t("learn.path.milestoneCurrent", { time: formatTimerReadout(milestone.currentMs) })}`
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
                          hasNext={lesson !== trackLessons[trackLessons.length - 1]}
                          quizBest={progress.quizBest}
                          onToggle={() => {
                            // Bấm đúp: nút của bài kế tiếp vừa hiện đúng chỗ ngón tay, không tính luôn bài đó.
                            if (performance.now() - lastToggle.current < 400) return;
                            lastToggle.current = performance.now();
                            const toggled = toggleLesson(progress, lesson.id);
                            if (!done) toast(t("timer.xp.gain", { xp: lessonXp(track) }), { id: "mascot-xp", duration: 2000 });
                            setProgress(toggled);
                            const following = done ? null : nextLesson(toggled, track);
                            if (following) openLesson(following);
                          }}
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
    </div>
  );
}
