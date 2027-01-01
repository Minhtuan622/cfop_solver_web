import { publicOrigin } from "@/lib/nativeApp";
import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { copyText } from "@/lib/copyText";
import { formatSeconds } from "@/lib/formatShortSolveTime";
import { useEffect, useRef, useState } from "react";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { SolveTimer, type TimerCompletion } from "@/components/common/SolveTimer";
import { Button, buttonClass } from "@/components/ui/Button";
import { ChevronDown, ChevronUp, Flame } from "@/components/ui/Icon";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { useDeskLayout, type DeskColumn, type DeskPanelDef } from "@/lib/deskLayout";
import { DeskLayout, type DeskPanel } from "@/components/common/DeskLayout";
import { Select } from "@/components/ui/Select";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { EmptyState, PageHeader, PendingButton, SectionCard, SkeletonList, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { formatSolveTime } from "@/lib/solveHistory";
import { requestSignIn } from "@/lib/signInRequest";
import { timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useFeaturesOff } from "@/lib/siteFeatures";
import { DAILY_EVENTS, isDailyEvent, msUntilNextDailyDay, pastDateKeys, dailySubmitDay, previousDateKey, type DailyEventId } from "@shared/dailyChallenge";
import { buildTimerPath } from "@/lib/timerLink";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useAsync } from "@/lib/useAsync";
import { useFitStage } from "@/lib/useFitStage";
import type { SolveDraft } from "@/lib/solveDraft";
import { useSolveDraft } from "@/lib/useSolveDraft";
import { usePenaltyKeys } from "@/lib/usePenaltyKeys";
import { Link, useSearch } from "wouter";
import { DailyTalk, PersonAvatar } from "@/features/community";
import { dailyCompareToPrevious, dailyEventHistory, dailyResultOn, dailyRowMs, formatCountdown, isDailyBest, shortDateKey } from "@/lib/dailyHistory";
import { RankMark } from "@/components/ui/RankMark";

type Penalty = "none" | "+2" | "DNF";

function resultLabel(elapsedMs: number, penalty: Penalty) {
  if (penalty === "DNF") return "DNF";
  return penalty === "+2" ? `${formatSolveTime(elapsedMs + 2_000)}+` : formatSolveTime(elapsedMs);
}

/** Đếm ngược tới lúc đổi ngày; chỉ dòng chữ này vẽ lại mỗi giây, cả trang không bị vẽ lại. */
function NextChallengeCountdown({ onNewDay, previous }: { onNewDay: () => void; previous?: string }) {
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
  return (
    <p className="m-0 mt-1 text-xs tabular-nums text-muted">
      {previous ? <span className="font-semibold text-ink">{previous} · </span> : null}
      {t("daily.nextIn", { time: formatCountdown(left) })}
    </p>
  );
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

type DailyDraft = SolveDraft & { dateKey?: string };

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
  /** Lỗi gắn với nội dung đã bấm nộp, đổi nội dung không mang theo. */
  const [failure, setFailure] = useState<{ eventId: DailyEventId; message: string } | null>(null);
  const [copiedEvent, setCopiedEvent] = useState<DailyEventId | null>(null);
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const today = useQuery(trpc.daily.today.queryOptions(undefined, { staleTime: 60_000 }));
  const draftKeyFor = (id: DailyEventId) =>
    account.data && today.data?.dateKey ? `cfop-daily-pending:${account.data.id}:${today.data.dateKey}:${id}` : null;
  const [current, setCurrent] = useSolveDraft(draftKeyFor(eventId));
  // Giải xong trước nửa đêm mà chưa kịp nộp: sang ngày mới vẫn hiện lượt đó trong lúc còn hạn.
  const lateDay = today.data?.dateKey && dailySubmitDay(previousDateKey(today.data.dateKey)) ? previousDateKey(today.data.dateKey) : null;
  const [late, setLate] = useSolveDraft(account.data && lateDay ? `cfop-daily-pending:${account.data.id}:${lateDay}:${eventId}` : null);
  // Hôm nay đã nộp thì bản nháp của hôm nay hết chỗ dùng, nhưng lượt hôm qua chưa gửi vẫn phải còn đường nộp.
  const todayDraft = today.data?.events.find(item => item.eventId === eventId)?.mine ? null : current;
  const showLate = !todayDraft && Boolean(late);
  // Lượt do bản web cũ lưu chưa ghi ngày: lấy theo ngày của khóa đang giữ nó.
  const stored = (todayDraft ?? late) as DailyDraft | null;
  const pending = stored ? { ...stored, dateKey: stored.dateKey ?? (todayDraft ? today.data?.dateKey : lateDay ?? undefined) } : null;
  const setPending = showLate ? setLate : setCurrent;
  const pendingKey = showLate && account.data && lateDay ? `cfop-daily-pending:${account.data.id}:${lateDay}:${eventId}` : draftKeyFor(eventId);
  // Lần nộp nhớ đúng bản nháp của nó: đổi nội dung trong lúc đang gửi không được xóa nhầm lượt khác.
  const submitOrigins = useRef(new WeakMap<object, { key: string; clear: () => void }>());
  const inFlight = useRef(new Set<string>());
  /** Ngày của scramble lúc bắt đầu bấm giờ: qua nửa đêm giữa chừng vẫn tính cho ngày đó. */
  const solveDay = useRef<string | null>(null);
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
  // null: tự mở khi đã nộp (lúc đó màn hình còn trống, xem luôn thứ hạng), đóng khi chưa giải.
  const [boardChoice, setBoardOpen] = useState<boolean | null>(null);
  // Điện thoại: khối xem trước co giãn để cả màn nằm gọn; mở bảng xếp hạng thì cuộn như thường.
  const phone = useMediaQuery("(max-width: 639px)");
  const pageRef = useRef<HTMLDivElement>(null);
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
    void Promise.all([queryClient.invalidateQueries(trpc.daily.today.queryFilter()), queryClient.invalidateQueries(trpc.daily.scramble.queryFilter()), queryClient.invalidateQueries(trpc.daily.leaderboard.queryFilter()), queryClient.invalidateQueries(trpc.daily.talk.queryFilter())]);
  };
  const stats = useQuery(trpc.daily.me.queryOptions(undefined, { enabled: Boolean(account.data), retry: false }));
  const refreshResults = () =>
    Promise.all([queryClient.invalidateQueries(trpc.daily.today.queryFilter()), queryClient.invalidateQueries(trpc.daily.leaderboard.queryFilter()), queryClient.invalidateQueries(trpc.daily.me.queryFilter()), queryClient.invalidateQueries(trpc.daily.talk.queryFilter())]);
  const submit = useMutation(trpc.daily.submit.mutationOptions({
    onSuccess: async (_result, variables) => {
      const origin = submitOrigins.current.get(variables);
      if (origin) inFlight.current.delete(origin.key);
      origin?.clear();
      setFailure(null);
      await refreshResults();
    },
    onError: async (next, variables) => {
      const origin = submitOrigins.current.get(variables);
      if (origin) inFlight.current.delete(origin.key);
      setFailure({ eventId: variables.eventId, message: errorMessage(next, t) });
      // Đã nộp ở máy khác, hoặc đã quá hạn của ngày cũ: lượt này không nộp được nữa, bỏ để trang hiện đúng.
      const code = (next as { data?: { code?: string } | null }).data?.code;
      // Lỗi khác (ví dụ thời gian quá ngắn) thì giữ lượt để còn đổi sang DNF.
      if (code === "CONFLICT" || code === "PRECONDITION_FAILED") {
        origin?.clear();
        await refreshResults();
      }
    },
  }));
  const submitPendingDraft = () => {
    if (!pending || !pendingKey || inFlight.current.has(pendingKey)) return;
    const variables = { eventId, elapsedMs: pending.elapsedMs, inspectionMs: pending.inspectionMs, penalty: pending.penalty, dateKey: pending.dateKey };
    const set = setPending;
    inFlight.current.add(pendingKey);
    submitOrigins.current.set(variables, { key: pendingKey, clear: () => set(null, pendingKey) });
    setFailure(null);
    submit.mutate(variables);
  };
  const sending = Boolean(pendingKey && inFlight.current.has(pendingKey));
  const sendPaused = sending && Boolean(submit.isPaused);
  const error = failure?.eventId === eventId ? failure.message : "";

  const sharedKey = `cfop-daily-shared:${account.data?.id ?? ""}:${today.data?.dateKey ?? ""}:${eventId}`;
  const [sharedTick, setSharedTick] = useState(0);
  const featuresOff = useFeaturesOff();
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
      setFailure(null);
    },
    onError: next => setFailure({ eventId, message: errorMessage(next, t) }),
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
  const boardOpen = boardChoice ?? Boolean(entry?.mine);
  // Hạng trong ngày của mình (mọi người), không phụ thuộc bảng đang chọn kỳ hay phạm vi nào.
  const todayBoard = useQuery(trpc.daily.leaderboard.queryOptions(
    { eventId, period: "day", scope: "all" },
    { enabled: Boolean(entry?.mine), staleTime: 15_000 },
  ));
  const todayRank = todayBoard.data?.myRank && todayBoard.data.total > 1 ? t("daily.todayRank", { rank: todayBoard.data.myRank, total: todayBoard.data.total }) : null;
  const fitHeight = useFitStage(pageRef, { enabled: phone && !boardOpen, base: 224, min: 112, max: 280 });
  // Bảng đang mở trên điện thoại: thu khối lại cho thấy được tên và thời gian.
  const previewHeight = boardOpen ? 148 : fitHeight;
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

  const onComplete = (completion: TimerCompletion) => {
    const draft: DailyDraft = {
      elapsedMs: completion.elapsedMs,
      inspectionMs: completion.inspectionMs,
      automaticPenalty: completion.automaticPenalty,
      penalty: completion.automaticPenalty,
      dateKey: solveDay.current ?? today.data?.dateKey,
    };
    solveDay.current = null;
    setCurrent(draft);
  };

  const eventLabel = timerEventLabel(eventId as TimerEventId, language);
  const viewedRange = viewedDay
    ? t("daily.viewingDay", { date: shortDateKey(viewedDay) })
    : period === "week"
      ? t("daily.viewingWeek")
      : t("daily.viewingDay", { date: shortDateKey(today.data?.dateKey ?? "") });
  const viewedScope = boardScope === "group"
    ? groups.find(group => group.id === activeGroupId)?.name ?? t("daily.scopeGroup")
    : t(boardScope === "friends" ? "daily.scopeFriends" : "daily.scopeAll");
  const solvedToday = new Set((today.data?.events ?? []).filter(item => item.mine).map(item => item.eventId));
  const copyResult = useAsync(async () => {
    if (!entry?.mine || !scrambleQuery.data) return;
    const copied = await copyText(
      [
        `${t("daily.shareText", { date: shortDateKey(today.data?.dateKey ?? "") })} · ${timerEventLabel(eventId as TimerEventId, language)}: ${resultLabel(entry.mine.elapsedMs, entry.mine.penalty)}`,
        scrambleQuery.data.scramble,
        `${publicOrigin()}/daily`,
      ].join("\n")
    );
    if (!copied) throw new Error("copy failed");
    setCopiedEvent(eventId);
  });

  // Chưa giải hôm nay: nhắc kết quả lần trước ngay dưới scramble để có mốc mà vượt.
  const last = !entry?.mine && today.data?.dateKey ? history?.rows.filter(row => row.dateKey < today.data!.dateKey).at(-1) : undefined;
  const lastLine = last
    ? t(last.dateKey === pastDays[0] ? "daily.lastYesterday" : "daily.lastOn", { date: shortDateKey(last.dateKey), time: resultLabel(last.elapsedMs, last.penalty) })
    : undefined;

  const scrambleBody = (
    <>
      {scrambleQuery.data ? (
              <>
                {account.isFetched && !account.data ? (
                  <div className="mb-3 max-w-md">
                    <p className="m-0 font-display text-xl font-bold tracking-tight text-ink">{t("daily.title")}</p>
                    <p className="m-0 mt-1 text-balance text-sm text-muted">{t("daily.newcomer")}</p>
                  </div>
                ) : null}
                <p className="m-0 max-w-2xl text-balance break-words font-mono text-lg font-semibold leading-relaxed tracking-wide text-ink sm:text-2xl sm:max-lg:portrait:text-lg"><ScrambleMoves scramble={scrambleQuery.data.scramble} /></p>
                <p className="m-0 mt-2 text-xs text-muted max-sm:hidden pad:hidden desk:hidden sm:max-lg:portrait:hidden">{t("daily.scrambleNote")}</p>
                <NextChallengeCountdown onNewDay={refreshNewDay} previous={lastLine} />
                <div className="mt-4 h-56 w-full max-w-xs max-sm:mt-2 sm:mt-6 sm:h-64 lg:h-80 lg:max-w-sm desk:lg:mt-2 desk:lg:h-44 sm:max-lg:portrait:mt-4 sm:max-lg:portrait:h-52" style={phone ? { height: previewHeight } : undefined}>
                  <PuzzleScramblePreview eventId={eventId as TimerEventId} scramble={scrambleQuery.data.scramble} language={language} toggleSideOnPhone />
                </div>
              </>
            ) : (scrambleQuery.isPaused || today.isPaused) ? (
              <OfflineNotice className="w-full max-w-sm" />
            ) : scrambleQuery.isError ? (
              <StatusFeedback tone="danger" title={t("daily.scrambleFailed")} onRetry={() => { void scrambleQuery.refetch(); void today.refetch(); }}>{errorMessage(scrambleQuery.error, t)}</StatusFeedback>
            ) : (
              /* Giữ sẵn đúng chiều cao của scramble, đồng hồ đếm ngược và khối, để phần dưới không nhảy khi tải xong. */
              <div role="status" aria-label={t("daily.scramble")} aria-busy="true" className="flex w-full animate-pulse flex-col items-center">
                <div className="h-[3.65rem] w-full max-w-sm rounded-panel bg-surface-2 sm:h-20" />
                <div className="mt-2 h-4 w-40 rounded-full bg-surface-2" />
                <div className="mt-4 h-56 w-full max-w-xs rounded-card bg-surface-2 max-sm:mt-2 sm:mt-6 sm:h-64 lg:h-80 lg:max-w-sm desk:lg:mt-2 desk:lg:h-44 sm:max-lg:portrait:mt-4 sm:max-lg:portrait:h-52" style={phone ? { height: previewHeight } : undefined} />
              </div>
            )}
    </>
  );
  const historyNode = history && history.rows.length ? (
              <div className="mx-auto max-w-md">
                <p className="m-0 text-center text-xs font-semibold text-muted">{t("daily.history")}</p>
                <ol className="m-0 mt-3 flex h-20 list-none items-end justify-center gap-1 p-0 lg:mt-2 lg:h-12">
                  {history.rows.map(row => {
                    const label = t("daily.historyBar", { date: shortDateKey(row.dateKey), result: resultLabel(row.elapsedMs, row.penalty) });
                    return (
                      <li key={row.dateKey} className="flex h-full min-w-0 max-w-8 flex-1 items-end" title={label} aria-label={label}>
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
                {/* Cột chỉ hiện số khi rê chuột: bản chữ cho màn cảm ứng và trình đọc. */}
                <details className="mt-2 text-center text-xs text-muted">
                  <summary className="inline-flex cursor-pointer items-center font-semibold coarse:min-h-11">{t("daily.historyList")}</summary>
                  <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0 tabular-nums">
                    {[...history.rows].reverse().map(row => (
                      <li key={row.dateKey}>{t("daily.historyBar", { date: shortDateKey(row.dateKey), result: resultLabel(row.elapsedMs, row.penalty) })}</li>
                    ))}
                  </ul>
                </details>
              </div>
  ) : null;
  const draftNode = pending && today.data ? (
              <div className="flex flex-col gap-3">
                <p className="m-0 text-sm font-semibold text-ink">{t("daily.draftContext", { event: eventLabel, date: shortDateKey(pending.dateKey ?? "") })}</p>
                {pending.dateKey && pending.dateKey !== today.data.dateKey ? (
                  <p className="m-0 rounded-panel bg-surface-2 px-3 py-2 text-xs text-ink">{t("daily.draftLate")}</p>
                ) : null}
                <p className="m-0 text-3xl font-semibold tabular-nums text-ink">{resultLabel(pending.elapsedMs, pending.penalty)}</p>
                <p className="m-0 text-xs text-muted">{t("daily.oneAttempt")}</p>
                <div role="group" aria-label={t("daily.penalty")} className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted">{t("daily.penalty")}</span>
                  {(["none", "+2", "DNF"] as const).map(option => (
                    <Button key={option} variant={pending.penalty === option ? "selected" : "secondary"} size="sm" type="button" aria-pressed={pending.penalty === option} onClick={() => setPending({ ...pending, penalty: option })}>
                      {option === "none" ? t("timer.noPenalty") : option}
                    </Button>
                  ))}
                </div>
                <p className="m-0 text-xs text-muted max-lg:hidden coarse:hidden">{t("daily.penaltyKeys")}</p>
                <div className="flex flex-wrap gap-2">
                  <PendingButton
                    variant="primary" size="md"
                    pending={sending}
                    onClick={submitPendingDraft}
                  >
                    {t("daily.submit")}
                  </PendingButton>
                  <Button variant="secondary" size="md" type="button" disabled={sending} onClick={() => setPending(null)}>
                    {t("daily.discard")}
                  </Button>
                </div>
                {sendPaused ? <p role="status" className="m-0 text-sm text-ink">{t("daily.offlinePending")}</p> : null}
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
                <div className="rounded-panel bg-success-soft px-4 py-3 text-sm text-ink lg:py-6 lg:text-2xl lg:font-semibold">
                  {t("daily.submitted", { result: resultLabel(entry.mine.elapsedMs, entry.mine.penalty) })}
                  {todayRank ? <span className="whitespace-nowrap"> · {todayRank}</span> : null}
                  <span className="mt-0.5 block text-xs font-semibold lg:text-sm">{t("daily.resultContext", { event: eventLabel, date: shortDateKey(today.data?.dateKey ?? "") })}</span>
                  {/* Một dòng phụ: kỷ lục quan trọng nhất, rồi tới thứ hạng, rồi so với lần trước. */}
                  <span className="mt-0.5 block text-xs text-muted lg:mt-2 lg:text-sm lg:font-normal">
                    {today.data?.dateKey && isDailyBest(myHistory, today.data.dateKey, eventId)
                      ? t("daily.personalBest")
                      : friendsToday.data?.myRank && friendsToday.data.total > 1
                        ? t("daily.friendsRank", { rank: friendsToday.data.myRank, total: friendsToday.data.total })
                        : compare?.diffMs !== null && compare?.diffMs !== undefined
                          ? t(compare.diffMs <= 0 ? "daily.compareFaster" : "daily.compareSlower", { date: shortDateKey(compare.previousDateKey), time: formatSeconds(Math.abs(compare.diffMs)) })
                          : t("daily.doneToday", { done: solvedToday.size, total: DAILY_EVENTS.length })}
                  </span>
                </div>
                {scrambleQuery.data ? (
                  <div className="flex flex-wrap items-center gap-2 lg:justify-center">
                    {featuresOff.has("community") ? null : alreadyShared || share.isSuccess ? (
                      <p className="m-0 text-sm text-muted">{t("daily.shared")}</p>
                    ) : (
                      <PendingButton
                        variant="soft" size="md"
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
                {draftNode ? <div className="mt-3">{draftNode}</div> : null}
              </div>
            ) : draftNode ? (
              draftNode
            ) : !scrambleQuery.data ? (
              <p className="m-0 text-center text-sm text-muted">{t("daily.needScramble")}</p>
            ) : (
              <SolveTimer
                key={eventId}
                onModeChange={mode => {
                  if (mode === "ready") solveDay.current = null;
                  else solveDay.current ??= scrambleQuery.data?.dateKey ?? null;
                }}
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
              <ErrorNote boxed as="div" className="mt-3">
                {error}
              </ErrorNote>
            ) : null}
    </>
  );
  const streakNode = (
          <section aria-label={t("daily.streak")}>
            {signedIn ? (
              <div className="flex justify-center gap-10 text-center lg:gap-2">
                {[
                  [t("daily.streakCurrent"), stats.data?.streak ?? "—", true],
                  [t("daily.streakBest"), stats.data?.bestStreak ?? "—", false],
                  [t("daily.daysPlayed"), stats.data?.totalDays ?? "—", false],
                ].map(([label, value, hot]) => (
                  <div key={String(label)} className="min-w-24 lg:min-w-0 lg:flex-1">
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
            {historyNode ? <div className="mt-6 lg:mt-3">{historyNode}</div> : null}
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
            onClick={() => setBoardOpen(!boardOpen)}
          >
            {boardTitle}
            {boardOpen ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          </Button>
          <SectionCard
            title={boardTitle}
            className={boardOpen ? "max-sm:[&>div:first-child]:hidden max-sm:[&>div:last-child]:flex max-sm:[&>div:last-child]:flex-col max-sm:[&>div:last-child]:pt-4" : "max-sm:hidden"}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <Select aria-label={t("daily.period")} className="min-w-28 flex-1" value={period} onChange={event => setPeriod(event.target.value as typeof period)}>
                <option value="day">{t("daily.periodDay")}</option>
                <option value="week">{t("daily.periodWeek")}</option>
              </Select>
              {signedIn ? (
                <Select aria-label={t("daily.scope")} className="min-w-28 flex-1" value={scope} onChange={event => setScope(event.target.value as typeof scope)}>
                  <option value="all">{t("daily.scopeAll")}</option>
                  <option value="friends">{t("daily.scopeFriends")}</option>
                  {groups.length ? <option value="group">{t("daily.scopeGroup")}</option> : null}
                </Select>
              ) : null}
              {period === "day" && pastDays.length ? (
                <label className="block min-w-28 flex-1">
                  <span className="sr-only">{t("daily.pickDay")}</span>
                  <Select value={viewedDay ?? ""} onChange={event => setPastDay(event.target.value || null)}>
                    <option value="">{t("daily.dayToday")}</option>
                    {pastDays.map((key, index) => (
                      <option key={key} value={key}>{t(index === 0 ? "daily.dayYesterday" : "daily.dayPast", { date: shortDateKey(key) })}</option>
                    ))}
                  </Select>
                </label>
              ) : null}
              {signedIn && scope === "group" && groups.length ? (
                <label className="block min-w-28 flex-1">
                  <span className="sr-only">{t("daily.pickGroup")}</span>
                  <Select value={String(activeGroupId ?? "")} onChange={event => setGroupId(Number(event.target.value))}>
                    {groups.map(group => (
                      <option key={group.id} value={group.id}>{group.name}</option>
                    ))}
                  </Select>
                </label>
              ) : null}
            </div>
            {today.data?.dateKey ? (
              <p className="m-0 mb-3 px-1 text-xs text-muted">{t("daily.viewing", { event: eventLabel, range: viewedRange, scope: viewedScope })}</p>
            ) : null}
            {viewedDay ? (
              <div className="mb-3 rounded-panel bg-surface-2 px-3 py-2.5 text-sm">
                <p className="m-0 text-xs font-semibold text-muted">{t("daily.pastScramble", { date: shortDateKey(viewedDay) })}</p>
                {pastScramble.isLoading ? (
                  <SkeletonList rows={1} />
                ) : pastScramble.data?.scramble ? (
                  <>
                    <p className="m-0 mt-1 break-words font-mono text-sm text-ink"><ScrambleMoves scramble={pastScramble.data.scramble} /></p>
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
            {/* Phần nói về mình đứng trước danh sách, khỏi phải cuộn qua cả bảng mới thấy. */}
            {fasterThan || gapToLeader !== null ? (
              <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted">
                {fasterThan ? <p className="m-0">{t("daily.fasterThan", { percent: fasterThan })}</p> : null}
                {gapToLeader !== null ? <p className="m-0">{t("daily.gapToLeader", { time: formatSeconds(gapToLeader) })}</p> : null}
              </div>
            ) : null}
            {board.isLoading ? (
              <SkeletonList rows={5} />
            ) : board.isPaused && !board.data ? (
              <OfflineNotice />
            ) : board.isError ? (
              <StatusFeedback tone="danger" title={t("competition.loadFailedTitle")} onRetry={() => void board.refetch()}>
                {errorMessage(board.error, t)}
              </StatusFeedback>
            ) : board.data?.top.length ? (
              <ol className="m-0 flex list-none flex-col gap-1 p-0">
                {board.data.top.map(row => (
                  <li
                    key={row.accountId}
                    className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-panel px-3 py-2 text-sm", row.accountId === account.data?.id ? "bg-primary-soft" : "bg-surface-2")}
                  >
                    <RankMark rank={row.rank} />
                    <Link href={`/community/u/${row.accountId}`} className="flex min-w-0 flex-1 basis-24 items-center gap-2 rounded-full hover:text-primary">
                      <PersonAvatar name={row.displayName} url={row.avatarUrl} size="xs" />
                      <span className="min-w-0 flex-1 truncate font-medium text-ink">{row.displayName}</span>
                    </Link>
                    {period === "week" ? <span className="shrink-0 text-xs text-muted">{t("daily.daysCount", { count: row.days })}</span> : null}
                    <b className="ml-auto shrink-0 tabular-nums text-ink">{resultLabel(row.elapsedMs, row.penalty)}</b>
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
          </SectionCard>
    </>
  );
  // Chỗ bàn về scramble hôm nay chỉ dành cho người có tài khoản; chưa nộp thì chỉ thấy một dòng mời.
  const talkNode = signedIn && today.data && !featuresOff.has("community") ? <DailyTalk key={`${eventId}:${today.data.dateKey}`} eventId={eventId} submitted={Boolean(entry?.mine)} /> : null;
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
    { id: "attempt", label: t("daily.attempt"), locked: true, node: <div className="flex flex-col gap-4"><SectionCard title={t("daily.attempt")}>{attemptBody}</SectionCard>{talkNode}</div> },
    { id: "streak", label: t("daily.layout.streak"), node: streakNode },
    { id: "board", label: t("daily.layout.board"), node: <div className="flex flex-col gap-4">{boardNode}</div> },
  ];

  return (
    <div ref={pageRef} className={pageContainerClass("wide", "max-md:pb-2 desk:flex desk:h-full desk:flex-col")}>
      <PageHeader quiet compactOnMobile title={t("daily.title")} description={t("daily.description", { date: today.data?.dateKey ?? "" })} />

      <div className="@container mb-3 w-full sm:mx-auto sm:mb-5 sm:max-w-xl desk:mb-4 desk:shrink-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {/* Chữ lớn trên máy hẹp: nút Tùy chọn xuống dòng, tên môn không bị cắt. */}
      <label className="block min-w-0 flex-[1_1_9rem]">
        <span className="sr-only">{t("daily.events")}</span>
        <Select
          aria-label={t("daily.events")}
          className="rounded-full px-3.5 py-2.5"
          value={eventId}
          onChange={event => {
            setEventId(event.target.value as DailyEventId);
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
        <p className={cn("order-last m-0 flex basis-full flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-muted @[34rem]:order-none @[34rem]:basis-auto @[34rem]:shrink-0", layoutPrefs.isVisible("streak") && "sm:hidden")}>
          <span className="inline-flex items-center gap-1 font-semibold text-primary">
            <Flame className="text-base" aria-hidden="true" />
            {t("daily.streakShort")} <b>{stats.data?.streak ?? "—"}</b>
          </span>
          <span>
            {t("daily.streakBest")} <b className="text-ink">{stats.data?.bestStreak ?? "—"}</b>
          </span>
          <span>
            {t("daily.daysPlayed")} <b className="text-ink">{stats.data?.totalDays ?? "—"}</b>
          </span>
        </p>
      ) : null}
      <PageOptions layout={dailyLayout} className="shrink-0" />
      </div>
      </div>

      {desk.custom ? (
        <DeskLayout controls={desk} panels={deskPanels} />
      ) : wide ? (
      <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] items-start gap-6 desk:min-h-0 desk:flex-1 desk:grid-rows-[minmax(0,1fr)]">
        <div className={cn("flex min-w-0 flex-col items-center rounded-card bg-surface p-8 text-center desk:max-h-full desk:overflow-y-auto desk:p-5 desk:scroll-hidden", layoutPrefs.isVisible("board") || layoutPrefs.isVisible("streak") ? "col-span-8" : "col-span-12")}>
          <h2 className="sr-only">{t("daily.scramble")}</h2>
          {scrambleBody}
          {scrambleQuery.isError && today.isError ? null : <div className="mt-4 w-full max-w-xl">{attemptBody}{entry?.mine || !talkNode ? null : <div className="mt-3">{talkNode}</div>}</div>}
        </div>
        <div className="col-span-4 flex min-w-0 flex-col gap-4 desk:max-h-full desk:overflow-y-auto desk:pb-2 desk:scroll-hidden">
          {entry?.mine ? talkNode : null}
          {layoutPrefs.orderedDefs.filter(def => def.id === "board" && layoutPrefs.isVisible(def.id)).map(def => <div key={def.id} className="flex flex-col gap-4">{boardNode}</div>)}
          {layoutPrefs.isVisible("streak") ? <div className="rounded-card bg-surface p-4">{streakNode}</div> : null}
        </div>
      </div>
      ) : (
      <div className="grid gap-6 max-sm:gap-3 sm:gap-8 lg:grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] lg:items-start lg:gap-x-12 desk:lg:min-h-0 desk:lg:flex-1 desk:lg:grid-rows-[auto_minmax(0,1fr)] desk:lg:gap-y-6">
        <div className="flex min-w-0 flex-col gap-6 max-sm:gap-3 sm:gap-8 lg:contents sm:max-lg:portrait:grid sm:max-lg:portrait:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] sm:max-lg:portrait:gap-4">
          <section aria-label={t("daily.scramble")} className="flex flex-col items-center text-center lg:sticky lg:top-24 desk:!top-2 desk:lg:max-h-full desk:lg:overflow-y-auto desk:lg:scroll-hidden lg:col-span-5 lg:row-span-2 lg:rounded-card lg:bg-surface lg:p-8 desk:lg:p-4 sm:max-lg:portrait:justify-center sm:max-lg:portrait:rounded-card sm:max-lg:portrait:bg-surface sm:max-lg:portrait:p-5">
            <h2 className="sr-only">{t("daily.scramble")}</h2>
            {scrambleBody}
          </section>

          {/* Cả hai cùng hỏng thì một thông báo ở trên là đủ. */}
          {scrambleQuery.isError && today.isError ? null : (
            <SectionCard title={t("daily.attempt")} className={cn("lg:col-span-7 max-sm:[&>div:first-child]:hidden", (!signedIn || entry?.mine || pending || !scrambleQuery.data) && "max-sm:[&>div:last-child]:pt-4")}>
              {attemptBody}
            </SectionCard>
          )}
          {talkNode ? <div className="sm:max-lg:portrait:col-span-2">{talkNode}</div> : null}
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7 lg:col-start-6 desk:lg:max-h-full desk:lg:overflow-y-auto desk:lg:pb-2 desk:lg:scroll-hidden">
          {layoutPrefs.orderedDefs.map(def => {
            if (!layoutPrefs.isVisible(def.id)) return null;
            if (def.id === "streak")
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
          {entry?.mine && historyNode ? <div className="rounded-card bg-surface p-4 sm:hidden">{historyNode}</div> : null}
        </div>
      </div>
      )}
    </div>
  );
}
