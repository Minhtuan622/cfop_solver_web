import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Calendar3, Layers, Medal, Shuffle, Timer } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { OLL_CASES, PLL_CASES } from "@/features/cfop/lib/cfopCatalogData";
import { CaseDiagramImage } from "@/features/last-layer/components/CaseDiagramImage";
import { formatWcaRecordValue } from "@/features/wca/lib/wcaRecords";
import { effectiveTime, readSolveHistory } from "@/lib/solveHistory";
import { DEFAULT_TIMER_EVENT, isTimerEventId, normalizeTimerEventId, timerEventLabel } from "@/lib/timerEvents";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { formatCubeTime, pickOfTheDay, weekSummary } from "../lib/feedToday";

/** Mỗi thẻ một màu bốn bước CFOP ở ô icon, cùng chất với dải màu của thành tích. */
const TONE = {
  cross: "bg-phase-cross text-on-phase",
  f2l: "bg-phase-f2l text-on-phase",
  oll: "bg-phase-oll text-on-phase-oll",
  pll: "bg-phase-pll text-on-phase",
} as const;

function TodayCard({
  icon,
  tone,
  title,
  action,
  children,
}: {
  icon: ReactNode;
  tone: keyof typeof TONE;
  title: string;
  action?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded-card bg-surface px-4 py-4 sm:px-5">
      <header className="flex flex-wrap items-center gap-2.5">
        <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-base", TONE[tone])}>{icon}</span>
        <h2 className="m-0 min-w-0 flex-1 basis-28 text-sm font-semibold leading-snug text-ink">{title}</h2>
        {action ? (
          <Link href={action.href} className="max-w-full shrink-0 text-sm font-semibold text-primary hover:underline">{action.label}</Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

function eventName(eventId: string, language: Parameters<typeof timerEventLabel>[1]) {
  return isTimerEventId(eventId) ? timerEventLabel(eventId, language) : eventId;
}

/** Thử thách hằng ngày: cả cộng đồng giải chung một scramble 3x3; mình đã giải chưa và chuỗi ngày đang giữ. */
function DailyChallengeCard({ guest = false }: { guest?: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const scramble = useQuery(trpc.daily.scramble.queryOptions({ eventId: "333" }, { staleTime: 5 * 60_000 }));
  const today = useQuery(trpc.daily.today.queryOptions(undefined, { staleTime: 60_000 }));
  const me = useQuery(trpc.daily.me.queryOptions(undefined, { staleTime: 60_000, retry: false, enabled: !guest }));
  if (!scramble.data) return null;
  const mine = today.data?.events.find(item => item.eventId === "333")?.mine ?? null;
  const time = mine ? (mine.penalty === "DNF" ? "DNF" : formatCubeTime(mine.elapsedMs + (mine.penalty === "+2" ? 2000 : 0)) + (mine.penalty === "+2" ? "+" : "")) : null;
  const streak = me.data?.streak ?? 0;
  return (
    <TodayCard icon={<Shuffle />} tone="cross" title={t("feed.today.daily.title")} action={{ href: "/daily", label: t(mine ? "feed.today.daily.board" : "feed.today.daily.action") }}>
      <p className="m-0 rounded-xl bg-surface-2 px-3 py-2.5 font-mono text-sm leading-relaxed text-ink"><ScrambleMoves scramble={scramble.data.scramble} /></p>
      <p className="m-0 text-sm text-muted">
        {time ? t("feed.today.daily.done", { time }) : t(guest ? "feed.today.daily.guest" : "feed.today.daily.todo")}
        {streak > 0 ? ` · ${t("feed.today.daily.streak", { count: streak })}` : ""}
      </p>
    </TodayCard>
  );
}

/** Tổng kết 7 ngày luyện tập từ lịch sử bấm giờ trên máy này, so với 7 ngày trước đó. */
function MyWeekCard() {
  const { t, language } = useLanguage();
  const summary = useMemo(() => {
    const entries = readSolveHistory();
    const all = weekSummary(entries.map(entry => ({ createdAt: entry.createdAt, timeMs: null })), new Date());
    const main = weekSummary(
      entries.filter(entry => normalizeTimerEventId(entry.eventId) === DEFAULT_TIMER_EVENT).map(entry => ({ createdAt: entry.createdAt, timeMs: effectiveTime(entry) })),
      new Date(),
    );
    return { ...all, best: main.best };
  }, []);
  const diff = summary.count - summary.previousCount;
  return (
    <TodayCard icon={<Timer />} tone="f2l" title={t("feed.today.week.title")} action={{ href: "/timer", label: t("feed.today.week.action") }}>
      {summary.count ? (
        <>
          <dl className="m-0 grid grid-cols-3 gap-2">
            <div className="flex flex-col-reverse">
              <dt className="text-xs text-muted">{t("feed.today.week.solves")}</dt>
              <dd className="m-0 font-display text-2xl font-bold tabular-nums text-ink">{summary.count}</dd>
            </div>
            <div className="flex flex-col-reverse">
              <dt className="text-xs text-muted">{t("feed.today.week.days")}</dt>
              <dd className="m-0 font-display text-2xl font-bold tabular-nums text-ink">{summary.activeDays}/7</dd>
            </div>
            <div className="flex flex-col-reverse">
              <dt className="text-xs text-muted">{t("feed.today.week.best", { event: eventName(DEFAULT_TIMER_EVENT, language) })}</dt>
              <dd className="m-0 font-display text-2xl font-bold tabular-nums text-ink">{summary.best !== null ? formatCubeTime(summary.best) : "—"}</dd>
            </div>
          </dl>
          <p className="m-0 text-sm text-muted">
            {diff > 0 ? t("feed.today.week.more", { count: diff }) : diff < 0 ? t("feed.today.week.less", { count: -diff }) : t("feed.today.week.same")}
          </p>
        </>
      ) : (
        <p className="m-0 text-sm text-muted">{t("feed.today.week.empty")}</p>
      )}
    </TodayCard>
  );
}

const DAILY_CASES = [...PLL_CASES, ...OLL_CASES];

/** Công thức của ngày: một case PLL hay OLL đổi mỗi ngày, kèm hình case và công thức. */
function CaseOfTheDayCard() {
  const { t } = useLanguage();
  const item = useMemo(() => pickOfTheDay(DAILY_CASES, new Date()), []);
  if (!item) return null;
  return (
    <TodayCard icon={<Layers />} tone="oll" title={t("feed.today.case.title")} action={{ href: "/learn/catalog", label: t("feed.today.case.action") }}>
      <div className="flex items-center gap-4">
        <div className="w-20 shrink-0">
          <CaseDiagramImage lane="cfop" state={`cfop:${item.id}`} label={item.name} compact fallback={null} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="m-0 font-display text-lg font-bold text-ink">{item.name}</p>
          <p className="m-0 text-xs uppercase tracking-wide text-muted">{item.family.toUpperCase()}</p>
          <p className="m-0 mt-1.5 break-words font-mono text-sm text-ink">{item.algorithm}</p>
        </div>
      </div>
    </TodayCard>
  );
}

const RECORD_PREVIEW = 3;

/** Kỷ lục mới nhất khi giải đang thi (thế giới, châu lục, quốc gia). */
function RecentRecordsCard() {
  const { t, language } = useLanguage();
  const trpc = useTRPC();
  const records = useQuery(trpc.wca.recentRecords.queryOptions(undefined, { staleTime: 10 * 60_000, retry: 0 }));
  const items = (Array.isArray(records.data) ? records.data : []).slice(0, RECORD_PREVIEW);
  if (!items.length) return null;
  return (
    <TodayCard icon={<Medal />} tone="pll" title={t("feed.today.records.title")} action={{ href: "/wca", label: t("feed.today.more") }}>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map(record => (
          <li key={record.id} className="flex items-center gap-3">
            <span className="w-10 shrink-0 rounded-md bg-surface-2 py-0.5 text-center text-xs font-bold text-ink">{record.tag}</span>
            <span className="min-w-0 flex-1">
              {record.wcaId ? (
                <Link href={`/wca/persons/${record.wcaId}`} className="block truncate text-sm font-semibold text-ink hover:underline">{record.personName}</Link>
              ) : (
                <span className="block truncate text-sm font-semibold text-ink">{record.personName}</span>
              )}
              <span className="block truncate text-xs text-muted">
                {eventName(record.eventId, language)} {t(record.type === "single" ? "feed.today.records.single" : "feed.today.records.average")}
              </span>
            </span>
            <span className="shrink-0 font-display text-base font-bold tabular-nums text-ink">
              {formatWcaRecordValue(record.eventId, record.type, record.attemptResult)}
            </span>
          </li>
        ))}
      </ul>
    </TodayCard>
  );
}

const COMPETITION_PREVIEW = 3;

function isoDate(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function shortDate(value: string) {
  const [, month, day] = value.split("-");
  return `${day}/${month}`;
}

/** Giải WCA sắp tới ở Việt Nam trong 3 tháng tới; chưa có giải nào thì lấy giải sắp tới trên thế giới. */
function UpcomingCompetitionsCard() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const range = useMemo(() => {
    const start = new Date();
    const end = new Date(start.getTime() + 90 * 24 * 60 * 60 * 1000);
    const soon = new Date(start.getTime() + 14 * 24 * 60 * 60 * 1000);
    return { start: isoDate(start), end: isoDate(end), soon: isoDate(soon) };
  }, []);
  const local = useQuery(trpc.wca.competitions.queryOptions({ start: range.start, end: range.end, countryIso2: "VN" }, { staleTime: 30 * 60_000, retry: 0 }));
  const localItems = Array.isArray(local.data) ? local.data : [];
  const world = useQuery(trpc.wca.competitions.queryOptions({ start: range.start, end: range.soon }, {
    staleTime: 30 * 60_000,
    retry: 0,
    enabled: local.isSuccess && localItems.length === 0,
  }));
  const worldItems = Array.isArray(world.data) ? world.data : [];
  const items = (localItems.length ? localItems : worldItems).slice(0, COMPETITION_PREVIEW);
  if (!items.length) return null;
  return (
    <TodayCard
      icon={<Calendar3 />}
      tone="cross"
      title={t(localItems.length ? "feed.today.comps.title" : "feed.today.comps.titleWorld")}
      action={{ href: "/wca", label: t("feed.today.comps.action") }}
    >
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map(competition => (
          <li key={competition.id}>
            <Link href={`/wca/competitions/${competition.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-2">
              <span className="w-12 shrink-0 rounded-md bg-surface-2 py-1 text-center text-xs font-bold tabular-nums text-ink">{shortDate(competition.startDate)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{competition.name}</span>
                <span className="block truncate text-xs text-muted">{[competition.cityName, competition.countryName].filter(Boolean).join(", ")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </TodayCard>
  );
}

/**
 * Các thẻ "Hôm nay" chen giữa bài trên bảng tin, để bảng tin có cái đọc ngay cả khi chưa có ai đăng bài:
 * mỗi phần tử là một nhóm thẻ, chen sau một số bài nhất định (xem HomeFeed).
 */
export const TODAY_INTERLUDES: readonly { after: number; node: ReactNode }[] = [
  { after: 1, node: <><DailyChallengeCard /><MyWeekCard /></> },
  { after: 4, node: <CaseOfTheDayCard /> },
  { after: 7, node: <RecentRecordsCard /> },
  { after: 10, node: <UpcomingCompetitionsCard /> },
];

/** Khách chưa đăng nhập cũng thấy scramble hôm nay và giải sắp tới xen giữa bài ở Khám phá. */
export const GUEST_INTERLUDES: readonly { after: number; node: ReactNode }[] = [
  { after: 1, node: <DailyChallengeCard guest /> },
  { after: 4, node: <UpcomingCompetitionsCard /> },
];
