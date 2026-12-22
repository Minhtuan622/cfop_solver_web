import { useEffect, useRef, useState } from "react";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { SolveTimer, type TimerCompletion } from "@/components/common/SolveTimer";
import { Button, buttonClass } from "@/components/ui/Button";
import { Check, ChevronDown, ChevronUp, Flame, Trophy } from "@/components/ui/Icon";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { useDeskLayout, type DeskColumn, type DeskPanelDef } from "@/lib/deskLayout";
import { DeskLayout, type DeskPanel } from "@/components/common/DeskLayout";
import { Select } from "@/components/ui/Select";
import { EmptyState, PageHeader, PendingButton, SectionCard, SkeletonList, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { formatSolveTime } from "@/lib/solveHistory";
import { requestSignIn } from "@/lib/signInRequest";
import { timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { DAILY_EVENTS, isDailyEvent, msUntilNextDailyDay, pastDateKeys, type DailyEventId } from "@shared/dailyChallenge";
import { buildTimerPath } from "@/lib/timerLink";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useAsync } from "@/lib/useAsync";
import { useFitStage } from "@/lib/useFitStage";
import { useSolveDraft } from "@/lib/useSolveDraft";
import { usePenaltyKeys } from "@/lib/usePenaltyKeys";
import { Link, useSearch } from "wouter";
import { PersonAvatar } from "@/features/community";
import { dailyCompareToPrevious, dailyEventHistory, dailyResultOn, dailyRowMs, formatCountdown, isDailyBest, shortDateKey } from "@/lib/dailyHistory";

type Penalty = "none" | "+2" | "DNF";

function resultLabel(elapsedMs: number, penalty: Penalty) {
  if (penalty === "DNF") return "DNF";
  return penalty === "+2" ? `${formatSolveTime(elapsedMs + 2_000)}+` : formatSolveTime(elapsedMs);
}

/** Đếm ngược tới lúc đổi ngày; chỉ dòng chữ này vẽ lại mỗi giây, cả trang không bị vẽ lại. */
function NextChallengeCountdown({ onNewDay }: { onNewDay: () => void }) {
  const { t } = useLanguage();
  const [left, setLeft] = useState(() => msUntilNextDailyDay());
  const onNewDayRef = useRef(onNewDay);
  onNewDayRef.current = onNewDay;
  useEffect(() => {
    let previous = msUntilNextDailyDay();
    const timer = window.setInterval(() => {
      const next = msUntilNextDailyDay();
      // Số còn lại nhảy lên lại nghĩa là vừa qua nửa đêm: tải scramble và bảng của ngày mới.
      if (next > previous) onNewDayRef.current();
      previous = next;
      setLeft(next);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <p className="m-0 mt-1 text-xs tabular-nums text-muted">{t("daily.nextIn", { time: formatCountdown(left) })}</p>;
}

const DAILY_EVENT_KEY = "cfop-daily-event";

function savedDailyEvent(): DailyEventId {
  try {
    const value = localStorage.getItem(DAILY_EVENT_KEY) ?? "";
    return isDailyEvent(value) ? value : "333";
  } catch {
    return "333";
  }
}

const DAILY_PRESETS = ["focus", "balanced"] as const;
const DAILY_LAYOUT_BLOCKS: readonly BlockDef[] = [
  { id: "streak", presets: ["balanced", "analysis"] },
  { id: "board", presets: ["balanced", "analysis"] },
];
const DAILY_DESK_PANELS: readonly DeskPanelDef[] = [
  { id: "scramble", locked: true },
  { id: "attempt", locked: true },
  { id: "streak" },
  { id: "board" },
];
const DAILY_DESK_DEFAULT: readonly DeskColumn[] = [
  { span: 5, ids: ["scramble"] },
  { span: 7, ids: ["attempt", "streak", "board"] },
];

export default function Daily() {
  const { language, t } = useLanguage();
  const queryClient = useQueryClient();
  const [eventId, setEventId] = useState<DailyEventId>(savedDailyEvent);
  useEffect(() => {
    try {
      localStorage.setItem(DAILY_EVENT_KEY, eventId);
    } catch {
      // Trình duyệt chặn bộ nhớ: lần sau mở lại ở 3x3.
    }
  }, [eventId]);
  const [error, setError] = useState("");
  const [copiedEvent, setCopiedEvent] = useState<DailyEventId | null>(null);
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const today = useQuery(trpc.daily.today.queryOptions(undefined, { staleTime: 60_000 }));
  const draftKeyFor = (id: DailyEventId) =>
    account.data && today.data?.dateKey ? `cfop-daily-pending:${account.data.id}:${today.data.dateKey}:${id}` : null;
  const [pending, setPending] = useSolveDraft(draftKeyFor(eventId));
  usePenaltyKeys(Boolean(pending), penalty => pending && setPending({ ...pending, penalty }));
  const scrambleQuery = useQuery(trpc.daily.scramble.queryOptions({ eventId }, { staleTime: 5 * 60_000 }));
  const [period, setPeriod] = useState<"day" | "week">("day");
  /** Ngày đang xem trên bảng xếp hạng; null là hôm nay. */
  const [pastDay, setPastDay] = useState<string | null>(null);
  // /daily?group=12 (từ thẻ trong trang nhóm): mở sẵn bảng của nhóm đó.
  const search = useSearch();
  const linkedGroup = Number(new URLSearchParams(search).get("group"));
  const [scope, setScope] = useState<"all" | "friends" | "group">(Number.isInteger(linkedGroup) && linkedGroup > 0 ? "group" : "all");
  const [groupId, setGroupId] = useState<number | null>(Number.isInteger(linkedGroup) && linkedGroup > 0 ? linkedGroup : null);
  /** Điện thoại: bảng xếp hạng gập lại, bấm mới mở. */
  const [boardOpen, setBoardOpen] = useState(false);
  // Điện thoại: khối xem trước co giãn để cả màn nằm gọn; mở bảng xếp hạng thì cuộn như thường.
  const phone = useMediaQuery("(max-width: 639px)");
  const pageRef = useRef<HTMLDivElement>(null);
  const previewHeight = useFitStage(pageRef, { enabled: phone && !boardOpen, base: 224, min: 112, max: 280 });
  const myGroups = useQuery(trpc.groups.mine.queryOptions(undefined, { enabled: Boolean(account.data), staleTime: 60_000, retry: false }));
  const groups = myGroups.data ?? [];
  const activeGroupId = groupId ?? groups[0]?.id ?? null;
  const boardScope = !account.data ? "all" : scope === "group" && activeGroupId === null ? "all" : scope;
  const pastDays = today.data?.dateKey ? pastDateKeys(today.data.dateKey) : [];
  const viewedDay = period === "day" && pastDay && pastDays.includes(pastDay) ? pastDay : null;
  const board = useQuery(trpc.daily.leaderboard.queryOptions(
    { eventId, period, scope: boardScope, groupId: boardScope === "group" ? activeGroupId ?? undefined : undefined, dateKey: viewedDay ?? undefined },
    { staleTime: viewedDay ? 60_000 : 15_000 },
  ));
  // Trước khi giải: bạn bè đã có bao nhiêu người giải hôm nay, ai nhanh nhất. Dùng chung dữ liệu với bảng "Bạn bè".
  const friendsToday = useQuery(trpc.daily.leaderboard.queryOptions(
    { eventId, period: "day", scope: "friends" },
    { enabled: Boolean(account.data), staleTime: 15_000 },
  ));
  const friendsSolved = (friendsToday.data?.top ?? []).filter(row => row.accountId !== account.data?.id);
  const friendsLead = friendsSolved[0] ?? null;
  const boardTitle = viewedDay ? t("daily.leaderboardPast", { date: shortDateKey(viewedDay) }) : t(period === "week" ? "daily.leaderboardWeek" : "daily.leaderboard");
  const pastScramble = useQuery(trpc.daily.pastScramble.queryOptions({ eventId, dateKey: viewedDay ?? "" }, { enabled: Boolean(viewedDay), staleTime: 10 * 60_000 }));
  const refreshNewDay = () => {
    setPastDay(null);
    void Promise.all([queryClient.invalidateQueries(trpc.daily.today.queryFilter()), queryClient.invalidateQueries(trpc.daily.scramble.queryFilter()), queryClient.invalidateQueries(trpc.daily.leaderboard.queryFilter())]);
  };
  const stats = useQuery(trpc.daily.me.queryOptions(undefined, { enabled: Boolean(account.data), retry: false }));
  const submit = useMutation(trpc.daily.submit.mutationOptions({
    onSuccess: async (_result, variables) => {
      setPending(null, draftKeyFor(variables.eventId));
      setError("");
      await Promise.all([queryClient.invalidateQueries(trpc.daily.today.queryFilter()), queryClient.invalidateQueries(trpc.daily.leaderboard.queryFilter()), queryClient.invalidateQueries(trpc.daily.me.queryFilter())]);
    },
    onError: failure => setError(errorMessage(failure, t)),
  }));

  const sharedKey = `cfop-daily-shared:${today.data?.dateKey ?? ""}:${eventId}`;
  const [sharedTick, setSharedTick] = useState(0);
  const alreadyShared = (() => {
    void sharedTick;
    try {
      return Boolean(today.data?.dateKey) && localStorage.getItem(sharedKey) === "1";
    } catch {
      return false;
    }
  })();
  const share = useMutation(trpc.feed.create.mutationOptions({
    onSuccess: () => {
      try {
        localStorage.setItem(sharedKey, "1");
      } catch {
        // Trình duyệt chặn bộ nhớ: nút vẫn ẩn cho tới khi tải lại trang.
      }
      setSharedTick(tick => tick + 1);
      setError("");
    },
    onError: failure => setError(errorMessage(failure, t)),
  }));

  const layoutPrefs = useLayoutPrefs("daily", DAILY_LAYOUT_BLOCKS);
  const desk = useDeskLayout("daily", DAILY_DESK_PANELS, DAILY_DESK_DEFAULT, layoutPrefs.isVisible);
  const dailyLayout: PageLayoutOptions = {
    title: t("daily.layout.title"),
    preset: layoutPrefs.layout.preset,
    presets: DAILY_PRESETS,
    blocks: layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`daily.layout.${def.id}`), visible: layoutPrefs.isVisible(def.id) })),
    onPreset: layoutPrefs.setPreset,
    onToggle: layoutPrefs.setVisible,
    onReorder: layoutPrefs.setOrder,
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
    desk,
  };

  const wide = useMediaQuery("(min-width: 1024px)");
  const entry = today.data?.events.find(item => item.eventId === eventId);
  const history = stats.data?.history ? dailyEventHistory(stats.data.history, eventId) : null;
  const signedIn = Boolean(account.data);
  const myHistory = stats.data?.history ?? [];
  const compare = today.data?.dateKey ? dailyCompareToPrevious(myHistory, today.data.dateKey, eventId) : null;
  /** Kết quả của mình ở ngày đang xem trên bảng (chỉ bảng theo ngày), để ghim một dòng khi mình nằm ngoài top. */
  const boardDay = viewedDay ?? today.data?.dateKey ?? null;
  const myBoardResult = period === "day" && boardDay ? dailyResultOn(myHistory, boardDay, eventId) : null;

  const leader = period === "day" ? board.data?.top[0] : undefined;
  const leaderMs = leader ? dailyRowMs(leader) : null;
  const myBoardMs = myBoardResult ? dailyRowMs(myBoardResult) : null;
  const gapToLeader = leader && leader.accountId !== account.data?.id && leaderMs !== null && myBoardMs !== null && myBoardMs > leaderMs ? myBoardMs - leaderMs : null;

  /** Phần trăm người cùng giải mà mình nhanh hơn; ít người quá thì con số không có nghĩa. */
  const fasterThan = period === "day" && board.data?.myRank && board.data.total >= 4
    ? Math.round(((board.data.total - board.data.myRank) / (board.data.total - 1)) * 100)
    : null;

  const onComplete = (completion: TimerCompletion) =>
    setPending({
      elapsedMs: completion.elapsedMs,
      inspectionMs: completion.inspectionMs,
      automaticPenalty: completion.automaticPenalty,
      penalty: completion.automaticPenalty,
    });

  const solvedToday = new Set((today.data?.events ?? []).filter(item => item.mine).map(item => item.eventId));
  const copyResult = useAsync(async () => {
    if (!entry?.mine || !scrambleQuery.data) return;
    await navigator.clipboard.writeText(
      [
        `${t("daily.shareText", { date: shortDateKey(today.data?.dateKey ?? "") })} · ${timerEventLabel(eventId as TimerEventId, language)}: ${resultLabel(entry.mine.elapsedMs, entry.mine.penalty)}`,
        scrambleQuery.data.scramble,
        `${window.location.origin}/daily`,
      ].join("\n")
    );
    setCopiedEvent(eventId);
  });

  const scrambleBody = (
    <>
      {scrambleQuery.data ? (
              <>
                <p className="m-0 max-w-2xl text-balance break-words font-mono text-lg font-semibold leading-relaxed tracking-wide text-ink sm:text-2xl sm:max-lg:portrait:text-lg">{scrambleQuery.data.scramble}</p>
                <p className="m-0 mt-2 text-xs text-muted max-sm:hidden pad:hidden desk:hidden sm:max-lg:portrait:hidden">{t("daily.scrambleNote")}</p>
                <NextChallengeCountdown onNewDay={refreshNewDay} />
                <div className="mt-4 h-56 w-full max-w-xs max-sm:mt-2 sm:mt-6 sm:h-64 lg:h-80 lg:max-w-sm desk:lg:mt-2 desk:lg:h-44 sm:max-lg:portrait:mt-4 sm:max-lg:portrait:h-52" style={phone ? { height: previewHeight } : undefined}>
                  <PuzzleScramblePreview eventId={eventId as TimerEventId} scramble={scrambleQuery.data.scramble} language={language} toggleSideOnPhone />
                </div>
              </>
            ) : scrambleQuery.isError ? (
              <StatusFeedback tone="danger" title={t("daily.scrambleFailed")} onRetry={() => void scrambleQuery.refetch()}>{errorMessage(scrambleQuery.error, t)}</StatusFeedback>
            ) : (
              <SkeletonList rows={2} />
            )}
    </>
  );
  const historyNode = history && history.rows.length ? (
              <div className="mx-auto max-w-md">
                <p className="m-0 text-center text-xs font-semibold text-muted">{t("daily.history")}</p>
                <ol className="m-0 mt-3 flex h-20 list-none items-end gap-1 p-0">
                  {history.rows.map(row => {
                    const label = t("daily.historyBar", { date: shortDateKey(row.dateKey), result: resultLabel(row.elapsedMs, row.penalty) });
                    return (
                      <li key={row.dateKey} className="flex h-full min-w-0 flex-1 items-end" title={label} aria-label={label}>
                        <span
                          className={cn("block w-full rounded-t-md", row.ms === null ? "bg-surface-3" : row.best ? "bg-primary" : "bg-ink/25")}
                          style={{ height: `${Math.round(row.height * 100)}%` }}
                        />
                      </li>
                    );
                  })}
                </ol>
                <p className="m-0 mt-2 flex flex-wrap justify-center gap-x-3 text-xs text-muted">
                  {history.best !== null ? <span>{t("daily.historyBest", { time: formatSolveTime(history.best) })}</span> : null}
                  {history.mean !== null ? <span>{t("daily.historyMean", { time: formatSolveTime(history.mean) })}</span> : null}
                  <span>{t("daily.historyDays", { count: history.rows.length })}</span>
                </p>
              </div>
  ) : null;
  const attemptBody = (
    <>
            {!signedIn ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="m-0 text-sm text-muted">{t("daily.signInHint")}</p>
                <Button variant="primary" size="md" type="button" onClick={requestSignIn}>
                  {t("daily.signIn")}
                </Button>
              </div>
            ) : !today.data ? (
              // Chưa biết ngày thì chưa giữ được lượt giải, nên chưa cho giải.
              today.isError ? (
                <StatusFeedback tone="danger" title={t("daily.scrambleFailed")} onRetry={() => void today.refetch()}>{errorMessage(today.error, t)}</StatusFeedback>
              ) : (
                <SkeletonList rows={2} />
              )
            ) : entry?.mine ? (
              <div className="flex flex-col gap-3">
                <div className="rounded-panel bg-success-soft px-4 py-3 text-sm text-ink">
                  {t("daily.submitted", { result: resultLabel(entry.mine.elapsedMs, entry.mine.penalty) })}
                  {/* Một dòng phụ: kỷ lục quan trọng nhất, rồi tới thứ hạng, rồi so với lần trước. */}
                  <span className="mt-0.5 block text-xs text-muted">
                    {today.data?.dateKey && isDailyBest(myHistory, today.data.dateKey, eventId)
                      ? t("daily.personalBest")
                      : friendsToday.data?.myRank && friendsToday.data.total > 1
                        ? t("daily.friendsRank", { rank: friendsToday.data.myRank, total: friendsToday.data.total })
                        : compare?.diffMs !== null && compare?.diffMs !== undefined
                          ? t(compare.diffMs <= 0 ? "daily.compareFaster" : "daily.compareSlower", { date: shortDateKey(compare.previousDateKey), time: (Math.abs(compare.diffMs) / 1000).toFixed(2) })
                          : t("daily.doneToday", { done: solvedToday.size, total: DAILY_EVENTS.length })}
                  </span>
                </div>
                {scrambleQuery.data ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {alreadyShared || share.isSuccess ? (
                      <p className="m-0 text-sm text-muted">{t("daily.shared")}</p>
                    ) : (
                      <PendingButton
                        className={buttonClass("soft", "md")}
                        pending={share.isPending}
                        onClick={() => share.mutate({
                          text: t("daily.shareText", { date: shortDateKey(today.data?.dateKey ?? "") }),
                          images: [],
                          solve: { eventId, elapsedMs: entry.mine!.elapsedMs, penalty: entry.mine!.penalty, scramble: scrambleQuery.data!.scramble },
                          mentions: [],
                        })}
                      >
                        {t("daily.shareShort")}
                      </PendingButton>
                    )}
                    <Link href={buildTimerPath(eventId as TimerEventId, scrambleQuery.data.scramble)} className={buttonClass("ghost", "md")}>
                      {t("daily.practiceShort")}
                    </Link>
                    <Button variant="secondary" size="md" type="button" onClick={() => void copyResult.run()}>
                      {t(copiedEvent === eventId ? "daily.copied" : "daily.copyShort")}
                    </Button>
                  </div>
                ) : null}
                {historyNode ? <div className="mt-2 sm:hidden">{historyNode}</div> : null}
              </div>
            ) : pending ? (
              <div className="flex flex-col gap-3">
                <p className="m-0 text-3xl font-semibold tabular-nums text-ink">{resultLabel(pending.elapsedMs, pending.penalty)}</p>
                <p className="m-0 text-xs text-muted">{t("daily.oneAttempt")}</p>
                <div className="flex flex-wrap gap-2">
                  {(["none", "+2", "DNF"] as const).map(option => (
                    <Button key={option} variant={pending.penalty === option ? "selected" : "secondary"} size="sm" type="button" onClick={() => setPending({ ...pending, penalty: option })}>
                      {option === "none" ? t("timer.noPenalty") : option}
                    </Button>
                  ))}
                </div>
                <p className="m-0 text-xs text-muted max-lg:hidden coarse:hidden">{t("daily.penaltyKeys")}</p>
                <div className="flex flex-wrap gap-2">
                  <PendingButton
                    className={buttonClass("primary", "md")}
                    pending={submit.isPending}
                    onClick={() => submit.mutate({ eventId, elapsedMs: pending.elapsedMs, inspectionMs: pending.inspectionMs, penalty: pending.penalty })}
                  >
                    {t("daily.submit")}
                  </PendingButton>
                  <Button variant="secondary" size="md" type="button" onClick={() => setPending(null)}>
                    {t("daily.discard")}
                  </Button>
                </div>
              </div>
            ) : (
              <SolveTimer
                key={eventId}
                onComplete={onComplete}
                fillOnPhone
                header={friendsLead ? (
                  <p className="m-0 text-xs text-muted">
                    {t("daily.friendsToday", { count: friendsSolved.length, name: friendsLead.displayName, time: resultLabel(friendsLead.elapsedMs, friendsLead.penalty) })}
                  </p>
                ) : undefined}
              />
            )}
            {error ? (
              <div role="alert" className="mt-3 rounded-panel bg-danger-soft px-4 py-3 text-sm text-ink">
                {error}
              </div>
            ) : null}
    </>
  );
  const streakNode = (
          <section aria-label={t("daily.streak")}>
            {signedIn ? (
              <div className="flex justify-center gap-10 text-center">
                {[
                  [t("daily.streakCurrent"), stats.data?.streak ?? 0, true],
                  [t("daily.streakBest"), stats.data?.bestStreak ?? 0, false],
                  [t("daily.daysPlayed"), stats.data?.totalDays ?? 0, false],
                ].map(([label, value, hot]) => (
                  <div key={String(label)} className="min-w-24">
                    <p className={cn("m-0 flex items-center justify-center gap-1 font-display text-4xl font-bold tabular-nums", hot ? "text-primary" : "text-ink")}>
                      {hot ? <Flame className="text-xl" aria-hidden="true" /> : null}
                      {value}
                    </p>
                    <p className="m-0 mt-1 text-xs text-muted">{label}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="m-0 text-center text-sm text-muted">{t("daily.streakSignedOut")}</p>
            )}
            {historyNode ? <div className="mt-6">{historyNode}</div> : null}
          </section>
  );
  const boardNode = (
    <>
          <Button
            variant="soft"
            size="md"
            type="button"
            className="w-full justify-between sm:hidden"
            aria-expanded={boardOpen}
            onClick={() => setBoardOpen(open => !open)}
          >
            {boardTitle}
            {boardOpen ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          </Button>
          <SectionCard
            title={boardTitle}
            className={boardOpen ? "max-sm:[&>div:first-child]:hidden" : "max-sm:hidden"}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div role="tablist" aria-label={t("daily.period")} className="flex gap-2">
                {(["day", "week"] as const).map(option => (
                  <Button key={option} role="tab" aria-selected={period === option} variant={period === option ? "selected" : "secondary"} size="sm" type="button" onClick={() => setPeriod(option)}>
                    {t(option === "day" ? "daily.periodDay" : "daily.periodWeek")}
                  </Button>
                ))}
              </div>
              {signedIn ? (
                <div role="tablist" aria-label={t("daily.scope")} className="flex gap-2">
                  {(groups.length ? (["all", "friends", "group"] as const) : (["all", "friends"] as const)).map(option => (
                    <Button key={option} role="tab" aria-selected={scope === option} variant={scope === option ? "selected" : "secondary"} size="sm" type="button" onClick={() => setScope(option)}>
                      {t(option === "all" ? "daily.scopeAll" : option === "friends" ? "daily.scopeFriends" : "daily.scopeGroup")}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
            {(period === "day" && pastDays.length) || (signedIn && scope === "group" && groups.length) ? (
              <div className="mb-3 flex flex-wrap gap-2">
                {period === "day" && pastDays.length ? (
                  <label className="block min-w-36 flex-1">
                    <span className="sr-only">{t("daily.pickDay")}</span>
                    <Select className="rounded-full px-3.5 py-2" value={viewedDay ?? ""} onChange={event => setPastDay(event.target.value || null)}>
                      <option value="">{t("daily.dayToday")}</option>
                      {pastDays.map((key, index) => (
                        <option key={key} value={key}>{t(index === 0 ? "daily.dayYesterday" : "daily.dayPast", { date: shortDateKey(key) })}</option>
                      ))}
                    </Select>
                  </label>
                ) : null}
                {signedIn && scope === "group" && groups.length ? (
                  <label className="block min-w-36 flex-1">
                    <span className="sr-only">{t("daily.pickGroup")}</span>
                    <Select className="rounded-full px-3.5 py-2" value={String(activeGroupId ?? "")} onChange={event => setGroupId(Number(event.target.value))}>
                      {groups.map(group => (
                        <option key={group.id} value={group.id}>{group.name}</option>
                      ))}
                    </Select>
                  </label>
                ) : null}
              </div>
            ) : null}
            {viewedDay ? (
              <div className="mb-3 rounded-panel bg-surface-2 px-3 py-2.5 text-sm">
                <p className="m-0 text-xs font-semibold text-muted">{t("daily.pastScramble", { date: shortDateKey(viewedDay) })}</p>
                {pastScramble.isLoading ? (
                  <SkeletonList rows={1} />
                ) : pastScramble.data?.scramble ? (
                  <>
                    <p className="m-0 mt-1 break-words font-mono text-sm text-ink">{pastScramble.data.scramble}</p>
                    <p className="m-0 mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <Link href={buildTimerPath(eventId as TimerEventId, pastScramble.data.scramble)} className="font-medium text-primary hover:underline">
                        {t("daily.practicePast")}
                      </Link>
                      <span className="text-xs text-muted">{t("daily.practicePastNote")}</span>
                    </p>
                  </>
                ) : (
                  <p className="m-0 mt-1 text-muted">{t("daily.pastScrambleMissing")}</p>
                )}
              </div>
            ) : null}
            {board.isLoading ? (
              <SkeletonList rows={5} />
            ) : board.isError ? (
              <StatusFeedback tone="danger" title={t("competition.loadFailedTitle")} onRetry={() => void board.refetch()}>
                {errorMessage(board.error, t)}
              </StatusFeedback>
            ) : board.data?.top.length ? (
              <ol className="m-0 flex list-none flex-col gap-1 p-0">
                {board.data.top.map(row => (
                  <li
                    key={row.accountId}
                    className={cn("flex items-center gap-3 rounded-panel px-3 py-2 text-sm", row.accountId === account.data?.id ? "bg-primary-soft" : "bg-surface-2")}
                  >
                    <span className="w-6 shrink-0 text-center font-semibold tabular-nums text-muted">
                      {row.rank === 1 ? <Trophy className="inline text-base text-primary" aria-label="1" /> : row.rank}
                    </span>
                    <Link href={`/community/u/${row.accountId}`} className="flex min-w-0 flex-1 items-center gap-2 rounded-full hover:text-primary">
                      <PersonAvatar name={row.displayName} url={row.avatarUrl} size="xs" />
                      <span className="min-w-0 flex-1 truncate font-medium text-ink">{row.displayName}</span>
                    </Link>
                    {period === "week" ? <span className="shrink-0 text-xs text-muted">{t("daily.daysCount", { count: row.days })}</span> : null}
                    <b className="shrink-0 tabular-nums text-ink">{resultLabel(row.elapsedMs, row.penalty)}</b>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState title={t(viewedDay ? "daily.emptyBoardPast" : scope === "group" && signedIn && groups.length ? "daily.emptyGroup" : scope === "friends" && signedIn ? "daily.emptyFriends" : period === "week" ? "daily.emptyBoardWeek" : "daily.emptyBoard")} />
            )}
            {board.data?.myRank && board.data.myRank > board.data.top.length ? (
              myBoardResult && account.data ? (
                <div className="mt-2 flex items-center gap-3 rounded-panel bg-primary-soft px-3 py-2 text-sm">
                  <span className="w-6 shrink-0 text-center font-semibold tabular-nums text-muted">{board.data.myRank}</span>
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <PersonAvatar name={account.data.displayName} url={account.data.avatarUrl ?? null} size="xs" />
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{t("daily.you")}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{t("daily.ofTotal", { total: board.data.total })}</span>
                  <b className="shrink-0 tabular-nums text-ink">{resultLabel(myBoardResult.elapsedMs, myBoardResult.penalty)}</b>
                </div>
              ) : (
                <p className="m-0 mt-2 text-xs text-muted">{t("daily.myRank", { rank: board.data.myRank, total: board.data.total })}</p>
              )
            ) : null}
            {fasterThan ? (
              <p className="m-0 mt-2 text-xs text-muted">{t("daily.fasterThan", { percent: fasterThan })}</p>
            ) : null}
            {gapToLeader !== null ? (
              <p className="m-0 mt-2 text-xs text-muted">{t("daily.gapToLeader", { time: (gapToLeader / 1000).toFixed(2) })}</p>
            ) : null}
          </SectionCard>
    </>
  );
  const deskPanels: DeskPanel[] = [
    {
      id: "scramble",
      label: t("daily.scramble"),
      locked: true,
      node: (
        <section aria-label={t("daily.scramble")} className="flex flex-col items-center rounded-card bg-surface p-6 text-center">
          <h2 className="sr-only">{t("daily.scramble")}</h2>
          {scrambleBody}
        </section>
      ),
    },
    { id: "attempt", label: t("daily.attempt"), locked: true, node: <SectionCard title={t("daily.attempt")}>{attemptBody}</SectionCard> },
    { id: "streak", label: t("daily.layout.streak"), node: streakNode },
    { id: "board", label: t("daily.layout.board"), node: <div className="flex flex-col gap-4">{boardNode}</div> },
  ];

  return (
    <div ref={pageRef} className={pageContainerClass("wide", "max-md:pb-2 desk:flex desk:h-full desk:flex-col")}>
      <PageHeader quiet compactOnMobile title={t("daily.title")} description={t("daily.description", { date: today.data?.dateKey ?? "" })} />

      <div className="mb-3 flex items-center gap-3 sm:hidden short:!flex short:mx-auto short:max-w-xl">
      <label className="block min-w-0 flex-1">
        <span className="sr-only">{t("daily.events")}</span>
        <Select
          className="rounded-full px-3.5 py-2.5"
          value={eventId}
          onChange={event => {
            setEventId(event.target.value as DailyEventId);
            setError("");
          }}
        >
          {DAILY_EVENTS.map(id => (
            <option key={id} value={id}>
              {solvedToday.has(id) ? "✓ " : ""}
              {timerEventLabel(id as TimerEventId, language)}
            </option>
          ))}
        </Select>
      </label>
      {signedIn ? (
        <p className="m-0 flex shrink-0 items-center gap-3 text-sm text-muted">
          <span className="inline-flex items-center gap-1 font-semibold text-primary">
            <Flame className="text-base" aria-hidden="true" />
            {stats.data?.streak ?? 0}
          </span>
          <span>
            {t("daily.streakBest")} <b className="text-ink">{stats.data?.bestStreak ?? 0}</b>
          </span>
          <span className="short:inline max-[400px]:hidden">
            {t("daily.daysPlayed")} <b className="text-ink">{stats.data?.totalDays ?? 0}</b>
          </span>
        </p>
      ) : null}
      <PageOptions layout={dailyLayout} className="shrink-0" />
      </div>

      <div className="mb-6 flex items-center justify-center gap-2 max-sm:hidden short:!hidden pad:mb-4 desk:mb-4 desk:shrink-0">
      {/* Máy tính bảng: một hàng vuốt ngang thay vì hai, ba hàng nút. */}
      <div role="tablist" aria-label={t("daily.events")} className="flex flex-wrap justify-center gap-2 coarse:min-w-0 coarse:flex-nowrap coarse:justify-start coarse:[&>*]:shrink-0 coarse:overflow-x-auto coarse:scrollbar-none">
        {DAILY_EVENTS.map(id => (
          <Button
            key={id}
            role="tab"
            aria-selected={id === eventId}
            variant={id === eventId ? "selected" : "secondary"}
            size="sm"
            type="button"
            onClick={() => {
              setEventId(id);
              setError("");
            }}
          >
            {solvedToday.has(id) ? <Check aria-label={t("daily.doneMark")} /> : null}
            {timerEventLabel(id as TimerEventId, language)}
          </Button>
        ))}
      </div>
      <PageOptions layout={dailyLayout} className="shrink-0" />
      </div>

      {desk.custom ? (
        <DeskLayout controls={desk} panels={deskPanels} />
      ) : (
      <div className="grid gap-6 max-sm:gap-3 sm:gap-8 lg:grid-cols-12 lg:items-start lg:gap-x-12 desk:lg:min-h-0 desk:lg:flex-1 desk:lg:grid-rows-[auto_minmax(0,1fr)] desk:lg:gap-y-6">
        <div className="flex min-w-0 flex-col gap-6 max-sm:gap-3 sm:gap-8 lg:contents sm:max-lg:portrait:grid sm:max-lg:portrait:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] sm:max-lg:portrait:gap-4">
          <section aria-label={t("daily.scramble")} className="flex flex-col items-center text-center lg:sticky lg:top-24 desk:!top-2 desk:lg:max-h-full desk:lg:overflow-y-auto desk:lg:scroll-hidden lg:col-span-5 lg:row-span-2 lg:rounded-card lg:bg-surface lg:p-8 desk:lg:p-4 sm:max-lg:portrait:justify-center sm:max-lg:portrait:rounded-card sm:max-lg:portrait:bg-surface sm:max-lg:portrait:p-5">
            <h2 className="sr-only">{t("daily.scramble")}</h2>
            {scrambleBody}
            {wide && layoutPrefs.isVisible("streak") ? <div className="mt-8 w-full desk:mt-3">{streakNode}</div> : null}
          </section>

          <SectionCard title={t("daily.attempt")} className={cn("lg:col-span-7 max-sm:[&>div:first-child]:hidden", (entry?.mine || pending) && "max-sm:[&>div:last-child]:pt-4")}>
            {attemptBody}
          </SectionCard>
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7 lg:col-start-6 desk:lg:max-h-full desk:lg:overflow-y-auto desk:lg:pb-2 desk:lg:scroll-hidden">
          {layoutPrefs.orderedDefs.map(def => {
            if (!layoutPrefs.isVisible(def.id)) return null;
            if (def.id === "streak")
              if (wide) return null;
              else
              return (
                <div key="streak" className="max-sm:hidden">
          {streakNode}

                </div>
              );
            return (
              <div key="board" className="flex flex-col gap-4">
          {boardNode}
              </div>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
}
