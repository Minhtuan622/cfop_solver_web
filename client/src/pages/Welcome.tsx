import { formatDate, localeOf } from "@/lib/locale";
import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpenCheck,
  BoxIcon,
  Bug,
  Calendar3,
  Camera,
  Check,
  GraduationCap,
  Globe,
  Grid,
  History,
  Info,
  Layers,
  PersonCircle,
  Play,
  Puzzle,
  Settings,
  Sparkles,
  Swords,
  Target,
  Timer,
  Trophy,
} from "@/components/ui/Icon";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { Button, buttonClass } from "@/components/ui/Button";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { OptionsChoices } from "@/components/common/OptionsSheet";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { CubeFaceNav, type CubeFaceTile } from "@/components/common/CubeFaceNav";
import { pageContainerClass } from "@/components/ui/StudioLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { readExperience, writeExperience, type Experience } from "@/lib/experience";
import { useTRPC } from "@/lib/trpc";
import { useFeaturesOff } from "@/lib/siteFeatures";
import { isPageOff } from "@shared/siteFeatures";
import { effectiveTime, readSolveHistory } from "@/lib/solveHistory";
import { formatShortSolveTime } from "@/lib/formatShortSolveTime";
import { rollingAverage } from "@/lib/timerRecords";
import { DEFAULT_TIMER_EVENT, normalizeTimerEventId, timerEventLabel } from "@/lib/timerEvents";
import { pickStatsEvent, statsEvents } from "@/lib/statsEvent";
import { readDailyGoal } from "@/features/timer/lib/dailyGoal";
import { dailyDigest, dayKey } from "@/features/timer/lib/dailyDigest";
import { readReviewDayKeys } from "@/features/case-study/reviewStreak";
import { mascotAnimal, mascotState } from "@/lib/mascot";
import { solvesXp, studyXp } from "@/lib/mascotXp";
import { Mascot } from "@/components/common/mascot/Mascot";
import { nextLesson, readLearnProgress } from "@/features/learn/lib/progress";
import { lessonsOfTrack } from "@/features/learn/lib/curriculum";
import { cn } from "@/lib/utils";
import { featureScores, sortByUsage } from "@/lib/featureUsage";

/** Người lần đầu bấm "Bỏ qua" câu hỏi trình độ; chọn lại được trong nút Tùy chọn. */
const EXPERIENCE_SKIP_KEY = "cfop-experience-skipped-v1";
function readExperienceSkipped() {
  try {
    return window.localStorage.getItem(EXPERIENCE_SKIP_KEY) === "1";
  } catch {
    return false;
  }
}

// A non-solved example, computed by the real shared-input solver on demand.
// Directly open the solver route, avoiding a redirect through the landing page.
const EXAMPLE_SOLVE_HREF = `/learn/solve?${new URLSearchParams({
  k: "cfop",
  s: "R U R' U' L2 D F2 U R2 B' L F'",
})}`;
const CENTER_INDEX = 4;
/** Mặt 4×4 chỉ khi màn đủ rộng và đủ cao để mỗi ô còn to (khoảng 75px); iPhone SE, mini, Safari còn thanh công cụ và điện thoại xoay ngang giữ 3×3. */
const ROOMY_QUERY = "(min-width: 380px) and (min-height: 720px)";

const PHASES = [
  { id: "cross", bar: "bg-phase-cross" },
  { id: "f2l", bar: "bg-phase-f2l" },
  { id: "oll", bar: "bg-phase-oll" },
  { id: "pll", bar: "bg-phase-pll" },
] as const;

/** Tên gọi ngắn: tiếng Việt lấy chữ cuối (tên), tiếng Anh lấy chữ đầu; bỏ qua phần chỉ có số. */
function shortName(displayName: string | undefined, language: string) {
  const parts = displayName?.trim().split(/\s+/).filter(part => /\p{L}/u.test(part)) ?? [];
  if (!parts.length) return null;
  return language === "vi" ? parts[parts.length - 1] : parts[0];
}

/** Trang chủ: lời chào lớn bên trái, một mặt khối 3×3 làm bản đồ đi tới mọi phần của app. */
export default function Welcome() {
  const { t, language } = useLanguage();
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { retry: false, staleTime: 30_000 }));
  const daily = useQuery(trpc.daily.today.queryOptions(undefined, { retry: false, staleTime: 60_000 }));
  const dailyDone = Boolean(daily.data?.events.some(event => event.mine));
  const [, navigate] = useLocation();
  const [experience, setExperience] = useState<Experience | null>(readExperience);
  const [skipped, setSkipped] = useState(readExperienceSkipped);
  const skipExperience = () => {
    try {
      window.localStorage.setItem(EXPERIENCE_SKIP_KEY, "1");
    } catch {
      // Trình duyệt chặn lưu trữ: chỉ ẩn trong phiên này.
    }
    setSkipped(true);
  };
  const choose = (value: Experience) => {
    writeExperience(value);
    setExperience(value);
    // Người chưa học bài nào chọn "mới chơi": đưa thẳng vào lộ trình thay vì đứng yên ở trang chủ.
    if (value === "new" && learn.done === 0) navigate("/learn");
  };
  const stats = useMemo(() => {
    const all = readSolveHistory();
    const event = pickStatsEvent(statsEvents(all));
    const entries = all.filter(entry => normalizeTimerEventId(entry.eventId) === event);
    const valid = entries.map(effectiveTime).filter((value): value is number => value !== null);
    return {
      event,
      count: entries.length,
      best: valid.length ? Math.min(...valid) : null,
      ao5: entries.length >= 5 ? rollingAverage(entries.slice(0, 5)) : null,
      streak: dailyDigest(entries).streak,
      // Mục tiêu ngày đếm mọi loại Rubik, như ở trang Bấm giờ.
      today: dailyDigest(all).todayCount,
      goal: readDailyGoal(),
      mascot: mascotState([...all.map(entry => dayKey(entry.createdAt)), ...readReviewDayKeys()], solvesXp(all) + studyXp()),
    };
  }, []);
  const learn = useMemo(() => {
    const progress = readLearnProgress();
    const lessons = lessonsOfTrack("333");
    return {
      next: nextLesson(progress, "333"),
      done: lessons.filter(lesson => progress.done.includes(lesson.id)).length,
      total: lessons.length,
    };
  }, []);
  // Chưa chọn đường nào mà đã bấm giờ vài lượt, chưa học bài nào: việc nên làm tiếp là bấm giờ, không phải học từ đầu.
  const fast = experience ? experience === "fast" : stats.count >= 5 && learn.done === 0;

  const name = shortName(account.data?.displayName, language);
  const today = formatDate(Date.now(), localeOf(language), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const ao5Text = stats.ao5 === null ? null : `Ao5 ${formatShortSolveTime(stats.ao5)}`;

  const center: CubeFaceTile = fast
    ? { href: "/timer", title: t("welcome.tile.keepTiming"), detail: ao5Text ?? t("welcome.tile.timerEmpty"), tone: "orange", icon: Timer }
    : {
        href: "/learn",
        title: t(learn.done ? "welcome.tile.keepLearning" : "welcome.tile.startLearning"),
        detail: learn.next ? t(`learn.${learn.next.id}.title`) : t("welcome.tile.learnDone"),
        tone: "orange",
        icon: GraduationCap,
      };
  const corner: CubeFaceTile = fast
    ? { href: "/video", title: t("nav.video"), detail: t("welcome.tile.video"), tone: "red", icon: Camera }
    : { href: "/timer", title: t("nav.timer"), detail: ao5Text ?? t("welcome.tile.timerEmpty"), tone: "red", icon: Timer };
  const tiles: CubeFaceTile[] = [
    corner,
    // Ô giữa đã mở lộ trình thì ô này đưa tới Thư viện, tránh hai ô cùng một đích.
    fast
      ? { href: "/learn", title: t("learn.tabs.path"), detail: t("welcome.tile.lessons", { done: learn.done, total: learn.total }), tone: "white", icon: GraduationCap }
      : { href: "/learn/catalog", title: t("study.tab.library"), tone: "white", icon: Layers },
    { href: "/learn/solve", title: t("learn.tabs.solve"), detail: t("welcome.tile.solve"), tone: "green", icon: Puzzle },
    { href: "/daily", title: t("nav.daily"), detail: t(dailyDone ? "welcome.tile.dailyDone" : "welcome.tile.daily"), tone: "blue", icon: dailyDone ? Check : Calendar3 },
    center,
    { href: "/learn/review", title: t("learn.tabs.review"), detail: t("welcome.tile.review"), tone: "yellow", icon: BookOpenCheck },
    { href: "/rooms", title: t("nav.rooms"), detail: t("welcome.tile.rooms"), tone: "green", icon: Swords },
    {
      href: "/history",
      title: t("nav.history"),
      detail: stats.count ? t("welcome.tile.solves", { count: stats.count }) : t("welcome.tile.noSolves"),
      tone: "white",
      icon: History,
    },
    fast
      ? { href: "/wca", title: t("nav.wca"), detail: t("welcome.tile.wca"), tone: "red", icon: Globe }
      : { href: "/play", title: t("nav.play"), detail: t("welcome.tile.play"), tone: "red", icon: Play },
  ];

  // Các ô chỉ hiện trên mặt 4×4; bỏ ô nào đã có trên mặt để không trùng đích.
  const featuresOff = useFeaturesOff();
  const open = (tile: CubeFaceTile) => !isPageOff(tile.href, featuresOff);
  const innerTiles = tiles.filter((_, index) => index !== CENTER_INDEX).filter(open);
  const extraTiles: CubeFaceTile[] = ([
    { href: "/learn/catalog", title: t("study.tab.library"), tone: "blue", icon: Layers },
    { href: "/competition", title: t("nav.rankings"), tone: "yellow", icon: Trophy },
    { href: "/video", title: t("nav.video"), tone: "white", icon: Camera },
    { href: "/wca", title: t("nav.wca"), tone: "green", icon: Globe },
    { href: "/play", title: t("nav.play"), tone: "red", icon: Play },
    { href: "/profile", title: t("account.profile"), tone: "orange", icon: PersonCircle },
    { href: "/settings", title: t("nav.settings"), tone: "white", icon: Settings },
    { href: "/guide", title: t("nav.guide.short"), tone: "blue", icon: Info },
    { href: "/report-bug", title: t("nav.reportBug"), tone: "yellow", icon: Bug },
    // Dự phòng, để mặt 4×4 vẫn đủ ô khi có tính năng đang tắt.
    { href: "/recap", title: t("nav.recap"), tone: "green", icon: Sparkles },
    { href: "/mosaic", title: t("nav.mosaic"), tone: "blue", icon: Grid },
    { href: "/cubes", title: t("nav.cubes"), tone: "white", icon: BoxIcon },
    { href: "/coach", title: t("nav.coach"), tone: "orange", icon: Target },
  ] as CubeFaceTile[]).filter(tile => open(tile) && !tiles.some(used => used.href === tile.href)).slice(0, 15 - innerTiles.length);
  const roomy = useMediaQuery(ROOMY_QUERY);
  const faceSize = roomy ? 4 : 3;
  const centerIndex = roomy ? 5 : CENTER_INDEX;
  const outerTiles = [...innerTiles, ...extraTiles];
  const layoutDefs = useMemo<BlockDef[]>(
    () => [
      ...outerTiles.map(tile => ({ id: tile.href, presets: ["focus", "balanced", "analysis"] as const })),
      { id: "stats", presets: ["balanced", "analysis"] as const },
      { id: "mascot", presets: ["focus", "balanced", "analysis"] as const },
    ],
    [outerTiles.map(tile => tile.href).join("|")]
  );
  const layoutPrefs = useLayoutPrefs("home", layoutDefs);
  const scores = useMemo(() => featureScores(), []);
  const arranged = layoutPrefs.orderedDefs
    .map(def => outerTiles.find(tile => tile.href === def.id))
    .filter((tile): tile is CubeFaceTile => Boolean(tile));
  // Chưa tự xếp thì các ô đổi chỗ theo tính năng dùng nhiều gần đây; đã kéo thả thì giữ đúng thứ tự người dùng chọn.
  const orderedOuter = layoutPrefs.layout.order.length ? arranged : sortByUsage(arranged, tile => tile.href, scores);
  const shownOuter = orderedOuter.slice(0, faceSize * faceSize - 1);
  const orderedTiles = [...shownOuter.slice(0, centerIndex), tiles[CENTER_INDEX], ...shownOuter.slice(centerIndex)];
  const showStats = layoutPrefs.isVisible("stats");
  const showMascot = layoutPrefs.isVisible("mascot");
  // Linh vật nằm góc phải: khung chào chừa thêm khoảng phía trên và hai dòng đầu chừa bên phải; máy tính thì nó đứng riêng.
  const mascotBeside = showMascot ? "pr-28 max-[379px]:pr-24 short:pr-20 lg:landscape:pr-0 @max-[16rem]:!pr-0" : "";
  const mascotRoom = showMascot ? "pt-10 max-[379px]:pt-6 short:pt-0 lg:landscape:pt-0" : "";

  const statItems = [
    { label: t("welcome.stat.best"), value: stats.best === null ? null : formatShortSolveTime(stats.best) },
    { label: "Ao5", value: stats.ao5 === null ? null : formatShortSolveTime(stats.ao5) },
    { label: t("welcome.stat.streak"), value: stats.streak ? t("welcome.stat.days", { count: stats.streak }) : null },
    { label: t("welcome.stat.today"), value: stats.goal ? `${stats.today}/${stats.goal}` : stats.today ? String(stats.today) : null },
  ].filter((item): item is { label: string; value: string } => item.value !== null);

  // Hỏi "đang ở đâu" chỉ cần cho người chưa chọn và chưa dùng gì; sau đó câu trả lời đổi được trong nút Tùy chọn.
  const askExperience = !experience && !skipped && stats.count < 5 && learn.done === 0;
  const showExample = !experience && stats.count === 0 && learn.done === 0;
  const welcomeLayout: PageLayoutOptions = {
    title: t("welcome.layout.title"),
    preset: layoutPrefs.layout.preset,
    presets: [],
    blocksLabel: t("welcome.layout.order"),
    blocks: orderedOuter.map(tile => ({ id: tile.href, label: tile.title, visible: true, locked: true })),
    extraToggles: [
      { id: "stats", label: t("welcome.layout.stats"), visible: showStats },
      { id: "mascot", label: t("mascot.toggle"), visible: showMascot },
    ],
    onPreset: layoutPrefs.setPreset,
    onToggle: layoutPrefs.setVisible,
    onReorder: layoutPrefs.setOrder,
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
  };
  // Không còn câu hỏi thì nút Tùy chọn đứng cạnh các con số, không chiếm riêng một hàng.
  const optionsInStats = !askExperience && showStats && statItems.length > 0;
  const options = (
    <PageOptions layout={welcomeLayout} className={optionsInStats ? "shrink-0" : "ml-auto sm:ml-0"}>
      {askExperience ? undefined : close => (
        <OptionsChoices
          title={t("welcome.paths.label")}
          value={fast ? "fast" : "new"}
          options={(["new", "fast"] as const).map(id => ({ value: id, label: t(`welcome.path.${id}.short`) }))}
          onChange={next => {
            close();
            choose(next as Experience);
          }}
        />
      )}
    </PageOptions>
  );
  return (
    <div
      className={pageContainerClass(
        "wide",
        "max-md:pb-2 grid content-center gap-4 max-sm:gap-3 sm:gap-8 lg:landscape:min-h-[calc(100dvh-9rem-var(--season-space,0px))] lg:landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:landscape:grid-rows-[auto_auto] lg:landscape:gap-x-16 lg:landscape:gap-y-0 sm:portrait:grid-cols-[minmax(min(16rem,100%),1fr)_minmax(min(14rem,100%),auto)] sm:portrait:gap-x-8 sm:portrait:gap-y-6 short:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] short:grid-rows-[auto_auto] short:gap-x-8 short:gap-y-0"
      )}
    >
      {/* Khung chào tự đo bề rộng: chữ phóng to quá thì bỏ linh vật để lời chào và nút bắt đầu dùng đủ chiều ngang. */}
      <section className="@container relative min-w-0 lg:landscape:self-end sm:portrait:self-end short:self-end">
        <div className={cn(mascotRoom, showMascot && "@max-[16rem]:!pt-0")}>
        {showMascot ? (
          <Mascot animal={mascotAnimal(new Date())} state={stats.mascot} className="absolute right-0 top-0 @max-[16rem]:hidden w-28 max-[379px]:w-24 short:w-20 lg:landscape:static lg:landscape:mb-2 lg:landscape:flex lg:landscape:w-[min(12rem,23dvh)]" />
        ) : null}
        {/* Người lần đầu vào (không tên, chưa có lượt giải) cần biết trang này làm gì hơn là biết ngày. */}
        <p className={cn("m-0 text-sm font-semibold text-muted first-letter:uppercase", mascotBeside)}>{!name && !statItems.length ? t("welcome.title") : today}</p>
        <h1 className="mt-3 text-balance font-display text-[min(2.25rem,16vw)] font-bold leading-[0.95] tracking-tight text-ink sm:text-7xl xl:text-8xl sm:portrait:!text-5xl lg:portrait:!text-6xl short:!text-4xl short:max-sm:!text-3xl">
          <span className={cn("block", mascotBeside)}>{name ? t("welcome.greeting.named", { name }) : t("welcome.greeting")}</span>
          <span className="block text-muted">{t("welcome.greeting.question")}</span>
        </h1>
        {showExample ? (
          <div className="mt-3 max-w-md sm:mt-4 short:mt-2">
            <Link
              href={EXAMPLE_SOLVE_HREF}
              className={cn(buttonClass("primary", "md"), "min-h-11 max-w-full !whitespace-normal text-center !leading-snug")}
              aria-describedby="welcome-example-hint"
            >
              <Play aria-hidden="true" className="shrink-0" />
              {t("welcome.example.cta")}
            </Link>
            <p id="welcome-example-hint" className="mb-0 mt-1.5 text-xs text-muted short:sr-only">
              {t("welcome.example.hint")}
            </p>
          </div>
        ) : null}
        {/* Câu hỏi trình độ đứng ngay dưới lời chào để thấy được ở màn đầu, không nằm dưới thanh điều hướng. */}
        {askExperience ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 short:mt-2" role="group" aria-label={t("welcome.paths.label")}>
            {(["new", "fast"] as const).map(id => (
              <Button key={id} variant="soft" size="sm" className="min-h-11 min-w-0 shrink !whitespace-normal text-center !leading-tight max-[359px]:!px-2.5 short:max-sm:!px-2.5" onClick={() => choose(id)}>
                {t(`welcome.path.${id}.short`)}
              </Button>
            ))}
            <Button variant="ghost" size="sm" className="min-h-11" onClick={skipExperience}>
              {t("welcome.path.skip")}
            </Button>
            {options}
          </div>
        ) : null}
        </div>
      </section>

      <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-10rem-var(--season-space,0px)))] max-sm:max-w-[min(100%,max(17rem,calc(100dvh-25rem-var(--season-space,0px))))] sm:portrait:col-span-2 sm:portrait:row-start-2 sm:portrait:max-w-[min(100%,calc(100dvh-16rem-var(--season-space,0px)))] lg:landscape:col-start-2 lg:landscape:row-span-2 lg:landscape:row-start-1 lg:landscape:max-w-[min(100%,calc(100dvh-9rem))] desk:landscape:!max-w-[min(100%,calc(100dvh-11rem-var(--season-space,0px)))] lg:landscape:-rotate-3 lg:landscape:self-center lg:landscape:p-4 motion-reduce:rotate-0 short:col-start-2 short:row-span-2 short:row-start-1 short:max-w-[calc(100dvh-6rem)] short:self-center">
        <CubeFaceNav tiles={orderedTiles} size={faceSize} label={t("welcome.doors.label")} />
      </div>

      <section className="min-w-0 lg:landscape:col-start-1 lg:landscape:row-start-2 lg:landscape:self-start sm:portrait:col-start-2 sm:portrait:row-start-1 sm:portrait:self-end short:col-start-1 short:row-start-2 short:self-start">

        {showStats && statItems.length && stats.event !== DEFAULT_TIMER_EVENT ? (
          <p className="m-0 mb-1 text-xs font-semibold text-muted lg:landscape:mt-8 short:mt-4">{timerEventLabel(stats.event, language)}</p>
        ) : null}
        {!showStats ? null : statItems.length ? (
          <div className="flex max-w-lg items-end gap-4 lg:landscape:mt-8 short:mt-4">
          <dl
            className={cn(
              "min-w-0 flex-1 gap-x-4 gap-y-3 sm:gap-8 sm:portrait:gap-6",
              // Số dài (thời gian từ 1 phút) thì xếp 2×2 thay vì để một ô rớt xuống một mình.
              statItems.some(item => String(item.value ?? "").length > 7) ? "grid grid-cols-2" : "flex flex-wrap justify-between sm:justify-start"
            )}
          >
            {statItems.map(item => (
              <div key={item.label}>
                <dt className="whitespace-nowrap text-xs font-semibold text-muted">{item.label}</dt>
                <dd className="m-0 mt-1 whitespace-nowrap font-display text-2xl font-bold tabular-nums tracking-tight text-ink sm:text-4xl sm:portrait:text-3xl short:!text-2xl">{item.value}</dd>
              </div>
            ))}
          </dl>
          {optionsInStats ? options : null}
          </div>
        ) : (
          <div className="max-w-md lg:landscape:mt-8">
            <p className="m-0 text-xs font-semibold text-muted">{t("welcome.phases.title")}</p>
            <ol className="m-0 mt-3 grid list-none grid-cols-[repeat(auto-fit,minmax(3.25rem,1fr))] gap-2 p-0">
              {PHASES.map(phase => (
                <li key={phase.id}>
                  <span aria-hidden="true" className={cn("block h-2.5 rounded-full", phase.bar)} />
                  <span className="mt-2 block text-sm font-semibold text-ink">{t(`welcome.phase.${phase.id}`)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {optionsInStats || askExperience ? null : (
        <div className="mt-8 flex flex-wrap items-center gap-2 sm:portrait:mt-4 short:mt-4 max-sm:mt-3">
          {options}
        </div>
        )}
      </section>
    </div>
  );
}
