import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpenCheck,
  Calendar3,
  Camera,
  GraduationCap,
  Globe,
  LayoutGrid,
  History,
  Play,
  Puzzle,
  Swords,
  Timer,
} from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { LayoutSheet } from "@/components/common/LayoutSheet";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { CubeFaceNav, type CubeFaceTile } from "@/components/common/CubeFaceNav";
import { pageContainerClass } from "@/components/ui/StudioLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { readExperience, writeExperience, type Experience } from "@/lib/experience";
import { useTRPC } from "@/lib/trpc";
import { effectiveTime, formatSolveTime, readSolveHistory } from "@/lib/solveHistory";
import { rollingAverage } from "@/lib/timerRecords";
import { DEFAULT_TIMER_EVENT, normalizeTimerEventId } from "@/lib/timerEvents";
import { dailyDigest } from "@/features/timer/lib/dailyDigest";
import { nextLesson, readLearnProgress } from "@/features/learn/lib/progress";
import { lessonsOfTrack } from "@/features/learn/lib/curriculum";
import { cn } from "@/lib/utils";

const CENTER_INDEX = 4;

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
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [experience, setExperience] = useState<Experience | null>(readExperience);
  const choose = (value: Experience) => {
    writeExperience(value);
    setExperience(value);
  };
  const fast = experience === "fast";

  const stats = useMemo(() => {
    const entries = readSolveHistory().filter(entry => normalizeTimerEventId(entry.eventId) === DEFAULT_TIMER_EVENT);
    const valid = entries.map(effectiveTime).filter((value): value is number => value !== null);
    return {
      count: entries.length,
      best: valid.length ? Math.min(...valid) : null,
      ao5: entries.length >= 5 ? rollingAverage(entries.slice(0, 5)) : null,
      streak: dailyDigest(entries).streak,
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

  const name = shortName(account.data?.displayName, language);
  const today = new Date().toLocaleDateString(language === "vi" ? "vi-VN" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const ao5Text = stats.ao5 === null ? null : `Ao5 ${formatSolveTime(stats.ao5).replace(/^00:/, "")}`;

  const center: CubeFaceTile = fast
    ? { href: "/timer", title: t("welcome.tile.keepTiming"), detail: ao5Text ?? t("welcome.tile.timerEmpty"), tone: "orange", icon: Timer }
    : {
        href: "/learn",
        title: t("welcome.tile.keepLearning"),
        detail: learn.next ? t(`learn.${learn.next.id}.title`) : t("welcome.tile.learnDone"),
        tone: "orange",
        icon: GraduationCap,
      };
  const corner: CubeFaceTile = fast
    ? { href: "/video", title: t("nav.video"), detail: t("welcome.tile.video"), tone: "red", icon: Camera }
    : { href: "/timer", title: t("nav.timer"), detail: ao5Text ?? t("welcome.tile.timerEmpty"), tone: "red", icon: Timer };
  const tiles: CubeFaceTile[] = [
    corner,
    { href: "/learn", title: t("learn.tabs.path"), detail: t("welcome.tile.lessons", { done: learn.done, total: learn.total }), tone: "white", icon: GraduationCap },
    { href: "/learn/solve", title: t("learn.tabs.solve"), detail: t("welcome.tile.solve"), tone: "green", icon: Puzzle },
    { href: "/daily", title: t("nav.daily"), detail: t("welcome.tile.daily"), tone: "blue", icon: Calendar3 },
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

  const outerTiles = tiles.filter((_, index) => index !== CENTER_INDEX);
  const layoutDefs = useMemo<BlockDef[]>(
    () => [
      ...outerTiles.map(tile => ({ id: tile.href, presets: ["focus", "balanced", "analysis"] as const })),
      { id: "stats", presets: ["balanced", "analysis"] as const },
    ],
    [outerTiles.map(tile => tile.href).join("|")]
  );
  const layoutPrefs = useLayoutPrefs("home", layoutDefs);
  const orderedOuter = layoutPrefs.orderedDefs
    .map(def => outerTiles.find(tile => tile.href === def.id))
    .filter((tile): tile is CubeFaceTile => Boolean(tile));
  const orderedTiles = [...orderedOuter.slice(0, CENTER_INDEX), tiles[CENTER_INDEX], ...orderedOuter.slice(CENTER_INDEX)];
  const showStats = layoutPrefs.isVisible("stats");

  const statItems = [
    { label: t("welcome.stat.best"), value: stats.best === null ? null : formatSolveTime(stats.best).replace(/^00:/, "") },
    { label: "Ao5", value: stats.ao5 === null ? null : formatSolveTime(stats.ao5).replace(/^00:/, "") },
    { label: t("welcome.stat.streak"), value: stats.streak ? t("welcome.stat.days", { count: stats.streak }) : null },
  ].filter((item): item is { label: string; value: string } => item.value !== null);

  return (
    <div
      className={pageContainerClass(
        "wide",
        "max-md:pb-2 grid content-center gap-4 max-sm:gap-3 sm:gap-8 lg:min-h-[calc(100dvh-9rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:grid-rows-[auto_auto] lg:gap-x-16 lg:gap-y-0 short:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] short:grid-rows-[auto_auto] short:gap-x-8 short:gap-y-0"
      )}
    >
      <section className="min-w-0 lg:self-end short:self-end">
        <p className="m-0 text-sm font-semibold text-muted first-letter:uppercase">{today}</p>
        <h1 className="mt-3 text-balance font-display text-4xl font-bold leading-[0.95] tracking-tight text-ink sm:text-7xl xl:text-8xl short:!text-4xl">
          {name ? t("welcome.greeting.named", { name }) : t("welcome.greeting")}
          <span className="block text-muted">{t("welcome.greeting.question")}</span>
        </h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-muted max-sm:hidden sm:text-lg short:hidden">{t("welcome.lead")}</p>
      </section>

      <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-10rem))] max-sm:max-w-[min(100%,calc(100dvh-25rem))] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-w-[min(100%,calc(100dvh-9rem))] lg:-rotate-3 lg:self-center lg:p-4 motion-reduce:rotate-0 short:col-start-2 short:row-span-2 short:row-start-1 short:max-w-[calc(100dvh-6rem)] short:self-center">
        <CubeFaceNav tiles={orderedTiles} label={t("welcome.doors.label")} />
      </div>

      <section className="min-w-0 lg:col-start-1 lg:row-start-2 lg:self-start short:col-start-1 short:row-start-2 short:self-start">

        {!showStats ? null : statItems.length ? (
          <dl className="grid lg:mt-8 short:mt-4 max-w-lg grid-cols-3 gap-4 sm:gap-8">
            {statItems.map(item => (
              <div key={item.label}>
                <dt className="text-xs font-semibold text-muted">{item.label}</dt>
                <dd className="m-0 mt-1 font-display text-2xl font-bold tabular-nums tracking-tight text-ink sm:text-4xl short:!text-2xl">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <div className="max-w-md lg:mt-8">
            <p className="m-0 text-xs font-semibold text-muted">{t("welcome.phases.title")}</p>
            <ol className="m-0 mt-3 grid list-none grid-cols-4 gap-2 p-0">
              {PHASES.map(phase => (
                <li key={phase.id}>
                  <span aria-hidden="true" className={cn("block h-2.5 rounded-full", phase.bar)} />
                  <span className="mt-2 block text-sm font-semibold text-ink">{t(`welcome.phase.${phase.id}`)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-2 short:mt-4 max-sm:mt-3 max-sm:flex-nowrap" role="group" aria-label={t("welcome.paths.label")}>
          {(["new", "fast"] as const).map(id => (
            <Button key={id} variant={experience === id ? "selected" : "soft"} size="sm" aria-pressed={experience === id} onClick={() => choose(id)}>
              {t(`welcome.path.${id}.short`)}
            </Button>
          ))}
          <Button variant="ghost" size="sm" aria-haspopup="dialog" aria-label={t("layout.open")} className="max-sm:ml-auto max-sm:px-2" onClick={() => setLayoutOpen(true)} icon={<LayoutGrid aria-hidden="true" />}>
            <span className="max-sm:sr-only">{t("layout.open")}</span>
          </Button>
        </div>
      </section>
      <LayoutSheet
        open={layoutOpen}
        onOpenChange={setLayoutOpen}
        title={t("welcome.layout.title")}
        preset={layoutPrefs.layout.preset}
        presets={[]}
        blocksLabel={t("welcome.layout.order")}
        blocks={layoutPrefs.orderedDefs
          .filter(def => def.id !== "stats")
          .map(def => ({ id: def.id, label: outerTiles.find(tile => tile.href === def.id)?.title ?? def.id, visible: true, locked: true }))}
        extraToggles={[{ id: "stats", label: t("welcome.layout.stats"), visible: showStats }]}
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
