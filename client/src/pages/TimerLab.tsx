import { isCaseTrendView } from "@/features/timer/lib/caseTrendRoute";
import { isNativeApp } from "@/lib/nativeApp";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { ReportProblemLink } from "@/components/common/ReportProblemLink";
import { formatNumber, formatTime, localeOf } from "@/lib/locale";
import { cn } from "@/lib/utils";
import { SOLVE_HISTORY_LIMIT } from "@shared/solveHistoryLimits";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { pageContainerClass } from "@/components/ui/StudioUI";
import {
  ClipboardCheck,
  BarChart3,
  History,
  Timer,
  RefreshCw,
  Settings,
  Eye,
  Plus,
} from "@/components/ui/Icon";
import { OptionsChoices, OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import { Sheet } from "@/components/ui/Sheet";
import { useLocation, useSearch } from "wouter";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { dailyDigest, dayKey } from "@/features/timer/lib/dailyDigest";
import { SolveTimer, type TimerCompletion } from "@/components/common/SolveTimer";
import { useBluetoothTimer } from "@/features/timer/useBluetoothTimer";
import { useSmartCube } from "@/features/timer/useSmartCube";
import { BluetoothTimerBar } from "@/features/timer/components/BluetoothTimerBar";
import { BluetoothTimerHero } from "@/features/timer/components/BluetoothTimerHero";
import { SmartCubeBar } from "@/features/timer/components/SmartCubeBar";
import { SmartCubeHero } from "@/features/timer/components/SmartCubeHero";
import {
  detectPersonalRecords,
  metricEvidence,
  type PersonalRecord,
  type TimerMetricKey,
} from "@/lib/timerRecords";
import {
  filterTimerEventEntries,
  generateTimerScramble,
  isThreeByThreeEvent,
  isBlindEvent,
  normalizeTimerEventId,
  timerEventLabel,
  timerPreviewPuzzleId,
  type TimerEventId,
  usesMeanOfThree,
} from "@/lib/timerEvents";
import { parseTimerLink } from "@/lib/timerLink";
import { clearCoachTimerRequest, coachTimerOwner, readCoachTimerCase, readCoachTimerRequest } from "@/lib/coachTimerLink";
import { ACCOUNT_DATA_OWNER_CHANGED_EVENT, ACCOUNT_OWNER_KEY, isAccountSwitchBlocked } from "@/lib/accountData";
import { CoachTimerSetupDialog } from "@/features/timer/components/CoachTimerSetupDialog";
import { persistCoachTimerSelection } from "@/features/timer/lib/coachTimerSelection";
import { readFmcAttempt } from "@/features/timer/lib/fmc";
import { multiBlindResult } from "@/lib/multiBlind";
import { solutionEfficiency } from "@/features/timer/lib/timerAnalysis";
import { wcaTimerComparison } from "@/features/wca/lib/wcaTimerComparison";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useShareRecords } from "@/features/community/lib/useShareRecords";
import { readStoredValue, writeStoredValue } from "@/lib/browserStorage";
import { randomThreeByThreeScramble } from "@/lib/cubeScramble";
import { haptic, useWakeLock } from "@/lib/touchFeedback";
import {
  addSolveHistory,
  SolveHistoryStorageError,
  updateSolveHistory,
  formatSolveTime,
  isFmcEntry,
  fmcValueLabel,
  readSolveHistory,
  type SolveHistoryEntry,
  type SolvePenalty,
  type SolveSource,
  reassignSolveSession,
  SOLVE_HISTORY_TRIMMED_EVENT,
  formatSolveResult,
} from "@/lib/solveHistory";
import { AddCubeDialog, CubeSelect, useCubes } from "@/features/cubes";
import { cubePuzzleOf, readActiveCubeId, writeActiveCubeId } from "@/lib/cubes";
import {
  DEFAULT_SESSION_ID,
  SessionCreationError,
  createSession,
  competitiveEntries,
  practiceSessionIdForSave,
  entrySessionId,
  filterBySession,
  readSessions,
  readStoredSessions,
  removeSession,
  renameSession,
  sessionsForEvent,
} from "@/lib/solveSessions";
import { PracticeBar } from "@/features/timer/components/PracticeBar";
import {
  drawPractice,
  isPracticeKind,
  loadPracticeCases,
  practiceTag,
  type PracticeDraw,
  type PracticeSelection,
} from "@/features/timer/lib/practiceScrambles";
import { SessionBar } from "@/features/timer/components/SessionBar";
import { useLanguage } from "@/contexts/LanguageContext";
import { ScrambleSpeakButton } from "@/features/timer/components/ScrambleSpeakButton";
import { CrossLengthStrip } from "@/features/timer/components/CrossLengthStrip";
import { FmcPanel, type FmcSubmission } from "@/features/timer/components/FmcPanel";
import { MultiBlindAttemptPanel } from "@/features/timer/components/MultiBlindAttemptPanel";
import { TimerCubeNetDialog } from "@/features/timer/components/TimerCubeNetDialog";
import { TimerMetricDialog } from "@/features/timer/components/TimerMetricDialog";
import { TimerFocusStats, TimerPhaseStrip, TimerRecentContent, TimerRecentSheet } from "@/features/timer/components/TimerRecentPanel";
import { TypedTimeForm } from "@/features/timer/components/TypedTimeForm";
import { nextAverageRange } from "@/features/timer/lib/ao5Target";
import { ScramblePicker } from "@/features/timer/components/ScramblePicker";
import { readPendingScramble, writePendingScramble } from "@/features/timer/lib/pendingScramble";
import { useCloudStateVersion } from "@/lib/useCloudStateVersion";
import { useScrambleHistory } from "@/features/timer/lib/useScrambleHistory";
import { useSolveReplay } from "@/features/timer/lib/useSolveReplay";
// Đường dẫn cụ thể, không qua barrel: barrel history kéo theo biểu đồ recharts vào trang Bấm giờ.
import { deleteWithUndo } from "@/features/history/lib/deleteWithUndo";
import { useTimerMetrics } from "@/features/timer/lib/useTimerMetrics";
import { solveMilestone } from "@/features/timer/lib/solveMilestone";
import { DAILY_GOAL_OPTIONS, reachesDailyGoal, useDailyGoal } from "@/features/timer/lib/dailyGoal";
import { recordMarks } from "@/features/history/lib/recordMarks";
import { useTimerShortcuts } from "@/features/timer/lib/timerShortcuts";
import { useTimerPreferences } from "@/features/timer/lib/useTimerPreferences";
import { RelayTimer } from "@/features/timer/components/RelayTimer";
import { FullScrambleSheet } from "@/features/timer/components/FullScrambleSheet";
import { useDeviceLostNotice } from "@/features/timer/lib/useDeviceLostNotice";
import { RELAY_OPTION, TimerModeSelect } from "@/features/timer/components/TimerModeSelect";
import { parseRelayId, RELAY_LAST_KEY, RELAY_MODE_KEY } from "@/features/timer/lib/relay";
import { TimerSolveEditDialog } from "@/features/timer/components/TimerSolveEditDialog";
import { useTimerSolveEditor } from "@/features/timer/lib/useTimerSolveEditor";
import { scrambleTextClass } from "@/features/timer/lib/scrambleText";
import { toast } from "sonner";
import { announceXp } from "@/features/timer/lib/announceXp";
import { paceOf } from "@/features/timer/lib/pace";
import { mascotAnimal, mascotState } from "@/lib/mascot";
import { solvesXp, studyXp } from "@/lib/mascotXp";
import { readWardrobe } from "@/lib/wardrobe";
import { readReviewDayKeys } from "@/features/case-study/reviewStreak";
import { storageBlocked } from "@/lib/storageFallback";
import { copyText } from "@/lib/copyText";
import { SOLVE_HISTORY_RESTORED_EVENT } from "@/lib/solveHistoryEvents";
import { Button } from "@/components/ui/Button";

import { Select } from "@/components/ui/Select";

import type { TimerWcaRecord } from "@/features/timer/lib/timerLabTypes";
import { MultiBlindResultCard, MultiBlindScrambleList } from "@/features/timer/components/MultiBlindCards";

// Phần phân tích kéo theo thư viện biểu đồ (~110 KB gzip). Tải sau để đồng hồ hiện ngay.
const TimerAnalyticsPanel = lazy(() =>
  import("@/features/timer/components/TimerAnalyticsPanel").then(module => ({
    default: module.TimerAnalyticsPanel,
  }))
);

const TIMER_LAYOUT_BLOCKS: readonly BlockDef[] = [
  { id: "stats", presets: ["focus", "balanced", "analysis"] },
  // Thanh giai đoạn Cross/F2L/OLL/PLL ẩn mặc định; bật lại trong Bố cục nếu cần.
  { id: "phase", presets: [] },
  { id: "cube", presets: ["balanced", "analysis"] },
  { id: "recent", presets: ["analysis"] },
  { id: "analytics", presets: ["analysis"] },
];

/** Bấm giờ từng khối, hoặc relay khi ô chọn đang ở một bộ relay. Hai chế độ dựng riêng nên không lẫn phím tắt hay lịch sử. */
const PracticeCaseTrendView = lazy(() => import("@/features/timer/components/PracticeCaseTrendView"));

export default function TimerLab() {
  const search = useSearch();
  if (isCaseTrendView(search)) return <Suspense fallback={null}><PracticeCaseTrendView /></Suspense>;
  return <TimerModeScreen />;
}

function TimerModeScreen() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const [relayId, setRelayId] = useState(() => parseRelayId(readStoredValue(RELAY_MODE_KEY)));
  // Link mở sẵn một scramble (luyện case, thử thách nhóm...) luôn vào bấm giờ từng khối.
  const linked = window.location.pathname.startsWith("/timer") && parseTimerLink(search) !== null;
  const select = (value: string) => {
    if (value === RELAY_OPTION && relayId) return;
    const next = parseRelayId(value === RELAY_OPTION ? readStoredValue(RELAY_LAST_KEY) ?? "relay-2-4" : value);
    writeStoredValue(RELAY_MODE_KEY, next ?? "");
    if (next) writeStoredValue(RELAY_LAST_KEY, next);
    if (!next) writeStoredValue("cfop-timer-event", normalizeTimerEventId(value));
    else if (search) navigate("/timer", { replace: true });
    setRelayId(next);
  };
  useEffect(() => {
    if (!linked || !relayId) return;
    writeStoredValue(RELAY_MODE_KEY, "");
    setRelayId(null);
  }, [linked, relayId]);
  const coachSetup = readCoachTimerRequest(search);
  if (relayId && !linked) return (
    <RelayTimer key={relayId} relayId={relayId} onSelect={select} coachSetup={coachSetup}
      onCoachSwitch={() => {
        if (readCoachTimerRequest(search) === coachSetup) select("333");
        else { clearCoachTimerRequest(search); navigate("/timer", { replace: true }); }
      }} onCoachCancel={() => { clearCoachTimerRequest(search); navigate("/timer", { replace: true }); }} />
  );
  return <SingleTimer onSelectRelay={select} />;
}

/** A failed owner-key read is unknown, never an implicit guest identity. */
function verifiedTimerHistoryOwner(): string | null {
  if (isAccountSwitchBlocked()) return null;
  try {
    const raw = window.localStorage.getItem(ACCOUNT_OWNER_KEY);
    if (raw === null) return "guest";
    const owner = Number(raw);
    return Number.isSafeInteger(owner) && owner > 0 ? String(owner) : null;
  } catch {
    return null;
  }
}

function SingleTimer({ onSelectRelay }: { onSelectRelay: (value: string) => void }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const accountQuery = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 30_000,
    retry: false,
  }));
  const shareRecords = useShareRecords(Boolean(accountQuery.data));
  const wcaProfileQuery = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, {
    enabled: Boolean(accountQuery.data?.wcaId),
    staleTime: 10 * 60 * 1000,
    retry: false,
  }));
  const timerLinkSearch = useSearch();
  const [, goTo] = useLocation();
  const coachSetup = readCoachTimerRequest(timerLinkSearch);
  const coachCase = readCoachTimerCase(timerLinkSearch);
  const [targetCase, setTargetCase] = useState<{ id: string; owner: string } | null>(null);
  const activeTargetCase = targetCase?.owner === coachTimerOwner() ? targetCase.id : null;
  const [timerLink] = useState(() =>
    window.location.pathname.startsWith("/timer")
      ? parseTimerLink(window.location.search)
      : null
  );
  const [eventId, setEventId] = useState<TimerEventId>(
    () =>
      timerLink?.eventId ??
      normalizeTimerEventId(readStoredValue("cfop-timer-event"))
  );
  // Scramble đang chờ giải: rời trang rồi quay lại vẫn đúng cái đã xoay lên khối.
  const [pending] = useState(() => {
    const stored = readStoredValue("cfop-timer-practice");
    return timerLink ? null : readPendingScramble(eventId, isPracticeKind(stored) ? stored : "standard");
  });
  // Chỉ 3x3 thường mới có sẵn scramble ngay; loại khác chờ đúng scramble của nó.
  const [needsScramble] = useState(() => {
    const stored = readStoredValue("cfop-timer-practice");
    return !timerLink && !pending && (eventId !== "333" || isPracticeKind(stored));
  });
  const [scramble, setScramble] = useState(
    () => timerLink?.scramble ?? pending?.scramble ?? (needsScramble ? "" : randomThreeByThreeScramble())
  );
  const [scrambleLoading, setScrambleLoading] = useState(needsScramble);
  const [scrambleError, setScrambleError] = useState("");
  const [entries, setEntries] = useState<SolveHistoryEntry[]>(() =>
    readSolveHistory()
  );
  const [allSessions, setAllSessions] = useState(() => readStoredSessions());
  // Lượt và phiên trên cloud về sau khi trang đã mở (vừa đăng nhập trên máy mới) thì đọc lại ngay.
  const cloudVersion = useCloudStateVersion();
  useEffect(() => {
    if (cloudVersion === 0) return;
    setEntries(readSolveHistory().slice(0, SOLVE_HISTORY_LIMIT));
    setAllSessions(readStoredSessions());
  }, [cloudVersion]);
  const [sessionId, setSessionId] = useState(() =>
    readStoredValue(`cfop-timer-session-${normalizeTimerEventId(readStoredValue("cfop-timer-event"))}`) ?? DEFAULT_SESSION_ID
  );
  const [practiceKind, setPracticeKind] = useState<PracticeSelection>(() => {
    const stored = readStoredValue("cfop-timer-practice");
    return isPracticeKind(stored) ? stored : "standard";
  });
  const [practiceDraw, setPracticeDraw] = useState<PracticeDraw | null>(pending?.draw ?? null);
  useEffect(() => {
    if (scramble && eventId !== "333mbf") writePendingScramble({ eventId, practiceKind, scramble, draw: practiceDraw });
    // Đổi loại hay chế độ thì scramble cũ còn hiện một nhịp: chỉ ghi khi chính scramble đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scramble]);
  const scrambleHistory = useScrambleHistory(eventId, scramble, practiceDraw);
  const [dailyGoal, setDailyGoal] = useDailyGoal();
  const baseDigest = useMemo(() => dailyDigest(entries), [entries]);
  const digest = useMemo(() => ({ ...baseDigest, goal: dailyGoal }), [baseDigest, dailyGoal]);
  const recordMarksById = useMemo(() => recordMarks(entries), [entries]);
  const editor = useTimerSolveEditor({
    onSaved: setEntries,
    unfinishedMessage: t("timer.unfinishedSolution"),
    unsupportedMessage: t("timer.unsupportedNotation"),
  });
  const [timerVersion, setTimerVersion] = useState(0);
  // Opt in for this Timer visit; no preference or history schema migration.
  const [manualSplitsEnabled, setManualSplitsEnabled] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState<TimerMetricKey | null>(
    null
  );
  const [expandedMetricCube, setExpandedMetricCube] =
    useState<SolveHistoryEntry | null>(null);
  const {
    inspection,
    holdMs,
    inspectionSound,
    inspectionVoice,
    metronomeEnabled,
    metronomeBpm,
    hideRunningTime,
    paceRunner,
    haptics,
    keepAwake,
    scrambleSize,
  } = useTimerPreferences();
  const [multiBlindAttempted, setMultiBlindAttempted] = useState(2);
  const [multiBlindSolved, setMultiBlindSolved] = useState(0);
  const [multiBlindScrambles, setMultiBlindScrambles] = useState<string[]>([]);
  const [pendingMultiBlind, setPendingMultiBlind] =
    useState<(TimerCompletion & { scrambles: string[] }) | null>(null);
  const [tagFilter, setTagFilter] = useState("all");
  const [noteQuery, setNoteQuery] = useState("");
  const { openReplay, openAnalysis, dialogs: replayDialogs } = useSolveReplay();
  /** Điện thoại: phiên, luyện case và thiết bị gom vào một menu để scramble, đồng hồ và ảnh xem trước gọn trong màn hình. */
  const [moreOpen, setMoreOpen] = useState(false);
  const layoutPrefs = useLayoutPrefs("timer", TIMER_LAYOUT_BLOCKS);
  // Chỉ dựng một bản xem trước 3D: cột phải từ lg, dưới ô bấm giờ khi hẹp hơn.
  const [recentOpen, setRecentOpen] = useState(false);
  useEffect(() => {
    if (storageBlocked)
      toast.warning(t("timer.storageBlocked"), { id: "storage-blocked", duration: Number.POSITIVE_INFINITY });
  }, [t]);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [fullScrambleOpen, setFullScrambleOpen] = useState(false);
  const scrambleRequest = useRef(0);
  const attemptIntent = useRef(0);
  const timerMounted = useRef(false);
  useLayoutEffect(() => {
    timerMounted.current = true;
    // An owner change is a new intent even if the original owner returns.
    const ownerChanged = () => { attemptIntent.current += 1; };
    const storageChanged = (event: StorageEvent) => {
      if (event.key === ACCOUNT_OWNER_KEY || event.key === null) ownerChanged();
    };
    window.addEventListener(ACCOUNT_DATA_OWNER_CHANGED_EVENT, ownerChanged);
    window.addEventListener("storage", storageChanged);
    return () => {
      timerMounted.current = false;
      window.removeEventListener(ACCOUNT_DATA_OWNER_CHANGED_EVENT, ownerChanged);
      window.removeEventListener("storage", storageChanged);
    };
  }, []);

  // Scramble của lượt đang giải: chốt lúc bắt đầu, vì scramble kế có thể về giữa chừng.
  const attemptRef = useRef<{
    scramble: string;
    draw: PracticeDraw | null;
    eventId: TimerEventId;
    sessionId: string;
    practiceKind: PracticeSelection;
    request: number;
    intent: number;
    owner: string | null;
  } | null>(null);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<"ready" | "inspection" | "running" | "completed">("ready");
  useWakeLock(keepAwake && (timerMode === "inspection" || timerMode === "running"));
  // Trang Bấm giờ trên điện thoại vừa đúng một màn hình: khoá cuộn của trang (CSS chỉ áp dụng dưới md).
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scrollLock = "timer";
    return () => {
      if (root.dataset.scrollLock === "timer") delete root.dataset.scrollLock;
    };
  }, []);
  useEffect(() => {
    if (timerRunning) document.body.dataset.timerFocus = "true";
    else delete document.body.dataset.timerFocus;
    return () => {
      delete document.body.dataset.timerFocus;
    };
  }, [timerRunning]);
  const isThreeByThree = isThreeByThreeEvent(eventId);
  const isMultiBlind = eventId === "333mbf";
  const meanOfThreeEvent = usesMeanOfThree(eventId);
  const isFmc = eventId === "333fm";
  const practiceEvent = eventId === "333" || eventId === "333oh";
  const multiBlindReady =
    multiBlindScrambles.length === multiBlindAttempted &&
    multiBlindScrambles.length > 0;
  const eventLabel = timerEventLabel(eventId, language);
  const eventSessions = useMemo(() => sessionsForEvent(allSessions, eventId), [allSessions, eventId]);
  const activeSessionId = eventSessions.some(session => session.id === sessionId) ? sessionId : DEFAULT_SESSION_ID;
  const activeAttemptSelection = useRef({ eventId, sessionId: activeSessionId, practiceKind, scramble });
  activeAttemptSelection.current = { eventId, sessionId: activeSessionId, practiceKind, scramble };
  // Điện thoại ẩn ô chọn phiên, nên tên phiên đang dùng đi kèm tên khối để biết lượt giải vào đâu.
  const sessionSelectHidden = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const activeSessionName = eventSessions.find(session => session.id === activeSessionId && session.id !== DEFAULT_SESSION_ID)?.name;
  // Sổ khối: khối đang cầm nhớ riêng cho từng loại; MBLD và FMC không gắn khối.
  const [cubes, reloadCubes] = useCubes();
  const cubePuzzle = cubePuzzleOf(eventId);
  const puzzleCubes = useMemo(() => cubes.filter(cube => cube.puzzle === cubePuzzle), [cubes, cubePuzzle]);
  const [, setCubePick] = useState(0);
  const activeCubeId = cubePuzzle ? readActiveCubeId(cubePuzzle, puzzleCubes) : "";
  const activeCubeName = puzzleCubes.find(cube => cube.id === activeCubeId)?.name;
  const [addingCube, setAddingCube] = useState(false);
  const chooseCube = (id: string) => {
    if (!cubePuzzle) return;
    writeActiveCubeId(cubePuzzle, id);
    setCubePick(value => value + 1);
  };
  const eventEntries = useMemo(() => {
    const inSession = filterBySession(filterTimerEventEntries(entries, eventId), activeSessionId, eventSessions);
    // Lượt luyện thiếu metadata vẫn còn xem được ở Lịch sử, nhưng không được tính PB của phiên thường.
    return eventSessions.some(session => session.id === activeSessionId && session.kind === "practice")
      ? inSession : competitiveEntries(inSession, allSessions);
  }, [entries, eventId, activeSessionId, eventSessions, allSessions]);
  const sessionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of filterTimerEventEntries(entries, eventId)) {
      const id = entrySessionId(entry, eventSessions);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [entries, eventId, eventSessions]);
  const chooseSession = (nextId: string, forEvent: TimerEventId = eventId) => {
    // Even if the same scramble remains visible, a different session is a new intent.
    if (nextId !== activeSessionId || forEvent !== eventId) attemptIntent.current += 1;
    setSessionId(nextId);
    writeStoredValue(`cfop-timer-session-${forEvent}`, nextId);
  };
  const visibleEntries = useMemo(() => {
    const needle = noteQuery.trim().toLocaleLowerCase();
    return eventEntries.filter(
      entry =>
        (tagFilter === "all" || entry.tags.includes(tagFilter)) &&
        (!needle ||
          entry.note.toLocaleLowerCase().includes(needle) ||
          entry.tags.some(tag => tag.toLocaleLowerCase().includes(needle)))
    );
  }, [eventEntries, noteQuery, tagFilter]);
  // Ở FMC, lượt 333fm bấm giờ kiểu cũ (thời gian thật) không được trộn vào PB và trung bình tính bằng số nước.
  const statEntries = useMemo(
    () => (isFmc ? eventEntries.filter(isFmcEntry) : eventEntries),
    [eventEntries, isFmc]
  );
  const visibleStatEntries = useMemo(
    () => (isFmc ? visibleEntries.filter(isFmcEntry) : visibleEntries),
    [visibleEntries, isFmc]
  );
  const { progress, pb, averages } = useTimerMetrics(visibleStatEntries, isMultiBlind);
  const selectedMetricDetail = useMemo(
    () =>
      selectedMetric ? metricEvidence(visibleStatEntries, selectedMetric) : null,
    [selectedMetric, visibleStatEntries]
  );
  const latestSolution = useMemo(
    () => visibleEntries.find(entry => entry.source !== "video" && entry.solution.trim()),
    [visibleEntries]
  );
  const hasVideoSolution = visibleEntries.some(entry => entry.source === "video" && entry.solution.trim());
  const latestEfficiency = useMemo(
    () => (latestSolution ? solutionEfficiency(latestSolution) : null),
    [latestSolution]
  );
  const timerWcaProfile = wcaProfileQuery.data as
    { personalRecords?: TimerWcaRecord[] } | undefined;
  const eventWcaRecord = useMemo(
    () =>
      timerWcaProfile?.personalRecords?.find(
        record => record.eventId === eventId
      ) ?? null,
    [eventId, timerWcaProfile]
  );
  const eventWcaRows = useMemo(
    () =>
      wcaTimerComparison(
        eventEntries,
        eventWcaRecord ?? {
          singleCentiseconds: null,
          averageCentiseconds: null,
        },
        eventId
      ),
    [eventEntries, eventId, eventWcaRecord]
  );

  // Linh vật chạy đua: chỉ với đề thường, đề luyện case dễ hơn nên so với kỷ lục là vô nghĩa.
  const pace = useMemo(() => {
    if (!paceRunner || practiceKind !== "standard") return null;
    return paceOf(competitiveEntries(filterTimerEventEntries(entries, eventId), allSessions), eventId);
  }, [paceRunner, practiceKind, allSessions, entries, eventId]);
  const runner = useMemo(() => {
    if (!paceRunner) return undefined;
    const days = [...entries.map(entry => dayKey(entry.createdAt)), ...readReviewDayKeys()];
    const state = mascotState(days, solvesXp(entries) + studyXp());
    return { animal: mascotAnimal(new Date()), size: state.size, worn: readWardrobe().worn };
  }, [paceRunner, entries]);

  const metric = (value: number | null | undefined) =>
    value === undefined ? "—" : value === null ? "DNF" : isMultiBlind ? t("timer.points", { score: value }) : isFmc ? fmcValueLabel(value) : formatSolveTime(value);
  const recordLabel = (record: PersonalRecord) =>
    record.key === "single" ? "PB SINGLE" : record.key.toUpperCase();
  // Lượt thứ 100, 1.000... thì chúc mừng một câu; tính trên mọi nội dung đang lưu ở máy này.
  const announceMilestone = () => {
    const milestone = solveMilestone(entries.length + 1);
    if (milestone) toast.success(t("timer.milestone", { count: formatNumber(milestone, localeOf(language)) }));
    // Đếm lại "hôm nay" lúc lưu: trang mở qua nửa đêm thì số đã nhớ vẫn là của hôm qua.
    if (dailyGoal && reachesDailyGoal(dailyDigest(entries).todayCount, dailyGoal)) toast.success(t("timer.dailyGoal.reached", { goal: dailyGoal }));
  };
  const announceRecords = (records: PersonalRecord[]) => {
    if (!records.length) return;
    toast.success(t("timer.recordTitle"), {
      description: records
        .map(
          record =>
            `${isMultiBlind ? t("timer.newScore") : recordLabel(record)} ${isMultiBlind ? `${record.value}\u0111` : isFmc ? fmcValueLabel(record.value) : formatSolveTime(record.value)}`
        )
        .join(" \u00b7 "),
      duration: 5600,
    });
  };
  const generateMultiBlindScrambles = async (
    count = multiBlindAttempted,
    clearSaved = true
  ) => {
    const request = ++scrambleRequest.current;
    setScrambleError("");
    setScramble("");
    setMultiBlindScrambles([]);
    setScrambleLoading(true);
    if (clearSaved) setTimerVersion(value => value + 1);
    try {
      const scrambles = await Promise.all(
        Array.from({ length: count }, () => generateTimerScramble("333"))
      );
      if (request === scrambleRequest.current) {
        setMultiBlindScrambles(scrambles);
        setScramble(scrambles[0] ?? "");
      }
    } catch {
      if (request === scrambleRequest.current)
        setScrambleError(t("timer.multiBlindScrambleFailed"));
    } finally {
      if (request === scrambleRequest.current) setScrambleLoading(false);
    }
  };
  const nextScramble = async (clearSaved = true, selectedEvent = eventId, selectedPractice: PracticeSelection = practiceKind, exactId: string | null = activeTargetCase) => {
    if (selectedEvent === "333mbf") {
      await generateMultiBlindScrambles(multiBlindAttempted, clearSaved);
      return;
    }
    const request = ++scrambleRequest.current;
    const requestOwner = coachTimerOwner();
    setScrambleError("");
    if (clearSaved) setTimerVersion(value => value + 1);
    if (request === scrambleRequest.current && clearSaved) {
      setScramble("");
      setScrambleLoading(true);
    }
    try {
      if (selectedPractice !== "standard" && (selectedEvent === "333" || selectedEvent === "333oh")) {
        const cases = await loadPracticeCases(selectedPractice);
        const draw = drawPractice(selectedPractice, cases, { avoidId: practiceDraw?.caseId, exactId });
        if (request === scrambleRequest.current && (!exactId || requestOwner === coachTimerOwner())) {
          setScramble(draw.scramble);
          setPracticeDraw(draw);
        }
      } else {
        const next = await generateTimerScramble(selectedEvent);
        if (request === scrambleRequest.current) {
          setScramble(next);
          setPracticeDraw(null);
        }
      }
    } catch {
      if (request === scrambleRequest.current)
        setScrambleError(t("timer.scrambleFailed"));
    } finally {
      if (request === scrambleRequest.current && clearSaved)
        setScrambleLoading(false);
    }
  };
  // Scramble cũ hoặc tự nhập: bỏ lượt sinh đang chờ và đặt lại đồng hồ.
  const showScramble = (next: string, draw: PracticeDraw | null) => {
    setTargetCase(null);
    scrambleRequest.current += 1;
    setScramble(next);
    setPracticeDraw(draw);
    setScrambleLoading(false);
    setScrambleError("");
    setTimerVersion(value => value + 1);
    setMoreOpen(false);
  };
  const showSessionCreationError = (error: unknown) => {
    toast.error(t(error instanceof SessionCreationError && error.reason === "limit" ? "timer.session.limitReached" : "timer.session.storageFailed"));
  };
  const getOrCreatePracticeSession = (selection: PracticeSelection, forEvent: TimerEventId) => {
    const name = t(`timer.practice.kind.${selection}`).replace(/^Luyện |^Practise /, "").replace(/ \(.*\)$/, "");
    const label = `${language === "vi" ? "Luyện" : "Practice"} ${name}`;
    const existing = sessionsForEvent(readSessions(), forEvent).find(session => session.kind === "practice" && session.name === label);
    try {
      const session = existing ?? createSession({ name: label, eventId: forEvent, kind: "practice" });
      if (!existing) setAllSessions(readStoredSessions());
      return session;
    } catch (error) {
      showSessionCreationError(error);
      return null;
    }
  };
  const openPracticeSession = (selection: PracticeSelection, forEvent: TimerEventId): boolean => {
    const session = getOrCreatePracticeSession(selection, forEvent);
    if (!session) return false;
    chooseSession(session.id, forEvent);
    return true;
  };
  const choosePractice = (selection: PracticeSelection) => {
    if (selection === "standard") chooseSession(DEFAULT_SESSION_ID);
    else if (!openPracticeSession(selection, eventId)) return;
    setPracticeKind(selection);
    writeStoredValue("cfop-timer-practice", selection);
    setTargetCase(null);
    void nextScramble(true, eventId, selection, null);
  };
  const selectTimerEvent = (nextEventId: TimerEventId) => {
    setEventId(nextEventId);
    writeStoredValue("cfop-timer-event", nextEventId);
    setSessionId(readStoredValue(`cfop-timer-session-${nextEventId}`) ?? DEFAULT_SESSION_ID);
    // Đang luyện case mà đổi giữa 3x3 và OH thì lượt luyện vẫn vào phiên luyện, không lẫn vào phiên thường.
    let nextPractice = practiceKind;
    if (practiceKind !== "standard" && (nextEventId === "333" || nextEventId === "333oh") && !openPracticeSession(practiceKind, nextEventId)) {
      nextPractice = "standard";
      setPracticeKind(nextPractice);
      writeStoredValue("cfop-timer-practice", nextPractice);
      chooseSession(DEFAULT_SESSION_ID, nextEventId);
    }
    setPendingMultiBlind(null);
    setMultiBlindScrambles([]);
    setSelectedMetric(null);
    setTagFilter("all");
    setNoteQuery("");
    setTargetCase(null);
    void nextScramble(true, nextEventId, nextPractice, null);
  };
  const bluetooth = useBluetoothTimer();
  const bleTimer =
    !isMultiBlind && bluetooth.status === "connected" ? bluetooth.timer : null;
  const bleSolveRef = useRef<{ at: number; ms: number } | null>(null);
  const pendingCubeRef = useRef<{ save: (ms?: number) => void; timeout: number } | null>(null);
  const flushPendingCube = (ms?: number) => {
    const pending = pendingCubeRef.current;
    if (!pending) return false;
    pendingCubeRef.current = null;
    window.clearTimeout(pending.timeout);
    pending.save(ms);
    return true;
  };
  useEffect(() => {
    const timer = bluetooth.timer;
    if (!timer) return;
    const onStop = (event: Event) => {
      const ms = (event as CustomEvent<{ currentTime?: number }>).detail
        ?.currentTime;
      if (typeof ms === "number" && Number.isFinite(ms) && ms > 0) {
        // Đã ghép vào lượt của khối đang chờ thì không để lượt sau dùng lại.
        bleSolveRef.current = flushPendingCube(ms) ? null : { at: Date.now(), ms };
      }
    };
    timer.addEventListener("stop", onStop);
    return () => timer.removeEventListener("stop", onStop);
  }, [bluetooth.timer]);
  const smartCube = useSmartCube({
    enabled: isThreeByThree && !isMultiBlind && !isFmc,
    targetScramble: scramble,
    onSolveComplete: ({ elapsedMs, moves, moveTimes, phaseSplits }) => {
      const solve = {
        elapsedMs,
        inspectionMs: 0,
        automaticPenalty: "none" as const,
        phaseSplits: phaseSplits ?? [],
        moves: moves?.length ?? 0,
        solution: moves?.join(" ") ?? "",
        moveTimes,
      };
      const stop = bleSolveRef.current;
      if (stop && Date.now() - stop.at < 5_000) {
        recordSolveRef.current({ ...solve, elapsedMs: stop.ms }, "smartcube");
      } else if (bluetooth.status === "connected") {
        // Khối xong trước khi tay chạm đồng hồ: chờ đồng hồ dừng rồi mới lưu, quá 5 giây thì lấy giờ của khối.
        pendingCubeRef.current = {
          save: ms => recordSolveRef.current({ ...solve, elapsedMs: ms ?? elapsedMs }, "smartcube"),
          timeout: window.setTimeout(() => flushPendingCube(), 5_000),
        };
      } else {
        recordSolveRef.current(solve, "smartcube");
      }
    },
  });
  const recordSolveRef = useRef<(completion: Parameters<typeof recordSolve>[0], source: SolveSource) => void>(() => {});
  const smartCubeActive =
    isThreeByThree && !isMultiBlind && !isFmc && smartCube.status === "connected";
  // Device connection replaces the keyboard/touch attempt context. Record a
  // committed transition as well as explicit connect intent so disconnecting
  // again cannot revive a stale retry's right to advance the scramble.
  useLayoutEffect(() => {
    if (bluetooth.status === "connecting" || bluetooth.status === "connected" ||
        smartCube.status === "connecting" || smartCube.status === "connected") {
      attemptIntent.current += 1;
    }
  }, [bluetooth.status, smartCube.status]);
  // Never apply a linked setup while a solve/device or an unsaved result is active.
  const coachSetupBlocked = timerMode === "inspection" || timerMode === "running" ||
    attemptRef.current !== null || pendingCubeRef.current !== null || pendingMultiBlind !== null || smartCube.status === "connected" || smartCube.status === "connecting" ||
    bluetooth.status === "connected" || bluetooth.status === "connecting" ||
    (isFmc && Boolean(readFmcAttempt()));
  const applyCoachSetup = () => {
    if (!coachSetup || coachSetupBlocked) return;
    if (readCoachTimerRequest(timerLinkSearch) !== coachSetup || readCoachTimerCase(timerLinkSearch) !== coachCase) {
      clearCoachTimerRequest(timerLinkSearch);
      navigate("/timer", { replace: true });
      return;
    }
    const selection: PracticeSelection = coachSetup === "remeasure" || coachSetup === "baseline" ? "standard" : coachSetup;
    const session = selection === "standard" ? null : getOrCreatePracticeSession(selection, "333");
    if (selection !== "standard" && !session) return;
    const nextSession = session?.id ?? DEFAULT_SESSION_ID;
    if (readCoachTimerRequest(timerLinkSearch) !== coachSetup || readCoachTimerCase(timerLinkSearch) !== coachCase) {
      clearCoachTimerRequest(timerLinkSearch);
      navigate("/timer", { replace: true });
      return;
    }
    if (!persistCoachTimerSelection(selection, nextSession)) {
      toast.error(t("timer.coachSetup.storageFailed"));
      return;
    }
    bleSolveRef.current = null; // no stale device timing carried into the requested setup
    setEventId("333");
    setSessionId(nextSession);
    setPracticeKind(selection);
    setManualSplitsEnabled(coachSetup === "remeasure");
    setPendingMultiBlind(null);
    setMultiBlindScrambles([]);
    setSelectedMetric(null);
    setTagFilter("all");
    setNoteQuery("");
    setMoreOpen(false);
    setTargetCase(coachCase ? { id: coachCase, owner: coachTimerOwner() } : null);
    void nextScramble(true, "333", selection, coachCase);
    clearCoachTimerRequest(timerLinkSearch);
    navigate("/timer", { replace: true });
  };
  const manualSplitsAvailable =
    eventId === "333" && practiceKind === "standard" && !practiceDraw &&
    !activeSessionId.startsWith("practice:") &&
    !eventSessions.some(session => session.id === activeSessionId && session.kind === "practice") &&
    !smartCubeActive && !bleTimer;
  const persistNewSolve = (
    input: Parameters<typeof addSolveHistory>[0],
    keepForRetry = false,
    afterRetry?: () => void,
    owner = verifiedTimerHistoryOwner(),
  ) => {
    const queue = (ownerMismatch = false) => {
      unsavedSolves.current.push({ input, afterRetry, owner });
      warnUnsaved(ownerMismatch);
    };
    // Keep the captured reading in memory rather than persisting it against
    // a different or unreadable owner, including ownership changes at stop.
    if (keepForRetry && (owner === null || owner !== verifiedTimerHistoryOwner())) {
      queue(true);
      return null;
    }
    try {
      return addSolveHistory(input);
    } catch (error) {
      if (!(error instanceof SolveHistoryStorageError)) throw error;
      if (keepForRetry) queue();
      else toast.error(t("timer.historySaveFailed"));
      return null;
    }
  };
  // Lượt vừa đo mà bộ nhớ không nhận: giữ trong trang, thông báo ở lại tới khi lưu lại được.
  const unsavedSolves = useRef<{
    input: Parameters<typeof addSolveHistory>[0];
    afterRetry?: () => void;
    owner: string | null;
  }[]>([]);
  const retryingUnsaved = useRef(false);
  const retryUnsaved = () => {
    if (retryingUnsaved.current || !unsavedSolves.current.length) return;
    const owner = verifiedTimerHistoryOwner();
    if (owner === null || !unsavedSolves.current.some(pending => pending.owner === owner)) {
      warnUnsaved(true);
      return;
    }
    retryingUnsaved.current = true;
    let saved = false;
    try {
      // Keep other owners' entries queued; the active storage key belongs
      // only to the verified owner. Recheck before each synchronous write.
      for (const pending of [...unsavedSolves.current]) {
        if (pending.owner !== owner) continue;
        if (verifiedTimerHistoryOwner() !== owner) {
          warnUnsaved(true);
          return;
        }
        try {
          addSolveHistory(pending.input);
        } catch (error) {
          if (!(error instanceof SolveHistoryStorageError)) throw error;
          warnUnsaved();
          return;
        }
        unsavedSolves.current = unsavedSolves.current.filter(item => item !== pending);
        saved = true;
        pending.afterRetry?.();
      }
      if (unsavedSolves.current.length) warnUnsaved(true);
      else toast.success(t("timer.retrySaveDone"));
    } finally {
      if (saved && verifiedTimerHistoryOwner() === owner) setEntries(readSolveHistory());
      retryingUnsaved.current = false;
    }
  };
  const warnUnsaved = (ownerMismatch = false) => {
    toast.error(t(ownerMismatch ? "timer.retryOwnerMismatch" : "timer.historySaveFailed"), {
      id: "solve-unsaved",
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: t("timer.retrySave"),
        onClick: event => {
          retryUnsaved();
          // Sonner normally dismisses an action toast after clicking, even if
          // reissued with the same id. Keep this retry reachable until saved.
          if (unsavedSolves.current.length) event?.preventDefault();
        },
      },
    });
  };
  /** Mở Bấm giờ từ "Giải cùng" của một bài: giải đúng scramble đó xong thì mời quay lại bài để gửi. */
  const announceSolveReply = (scrambleSolved: string) => {
    const search = window.location.search;
    const post = new URLSearchParams(search).get("post");
    const link = parseTimerLink(search);
    if (!post || !/^\d+$/.test(post) || !link || !accountQuery.data) return;
    if (link.eventId !== eventId || link.scramble !== scrambleSolved.replace(/\s+/g, " ").trim()) return;
    toast.success(t("feed.reply.ready"), {
      duration: 20_000,
      action: { label: t("feed.reply.back"), onClick: () => goTo(`/community/p/${post}`) },
    });
  };
  const recordSolve = (
    completion: TimerCompletion & {
      moves?: number;
      solution?: string;
      moveTimes?: number[];
    },
    source: SolveSource = "manual",
    // Gõ tay: ô nhập còn nguyên để bấm lại, không xếp hàng chờ lưu (tránh lưu trùng).
    typed = false
  ): boolean => {
    const captured = attemptRef.current;
    attemptRef.current = null;
    if (isMultiBlind) {
      setPendingMultiBlind({ ...completion, scrambles: multiBlindScrambles });
      setMultiBlindSolved(0);
      return false;
    }
    const attempt = (source === "manual" && captured) || { scramble, draw: practiceDraw };
    const solve: Parameters<typeof addSolveHistory>[0] = {
      elapsedMs: completion.elapsedMs,
      inspectionMs: completion.inspectionMs,
      penalty: completion.automaticPenalty,
      phaseSplits: completion.phaseSplits,
      input: attempt.scramble,
      inputKind: "scramble",
      moves: completion.moves ?? 0,
      ...(completion.solution
        ? { solution: completion.solution, moveTimes: completion.moveTimes }
        : {}),
      tags: attempt.draw ? [practiceTag(attempt.draw)] : [],
      eventId,
      source,
      // Đề luyện case ngắn hơn đề thường nên không tính cho ao của con khối.
      ...(activeCubeId && !attempt.draw ? { cubeId: activeCubeId } : {}),
      ...(attempt.draw ? { sessionId: practiceSessionIdForSave(activeSessionId, allSessions) } : activeSessionId !== DEFAULT_SESSION_ID ? { sessionId: activeSessionId } : {}),
    };
    // Advance only if retry completes this exact keyboard/touch attempt and
    // the user has not selected a different scramble/session or started again.
    // The toast callback may run much later than the failed persistence.
    const afterRetry = source === "manual" && captured && !typed ? () => {
      const current = activeAttemptSelection.current;
      if (!timerMounted.current || captured.owner === null || captured.owner !== verifiedTimerHistoryOwner() ||
          captured.intent !== attemptIntent.current || captured.request !== scrambleRequest.current ||
          captured.eventId !== current.eventId || captured.sessionId !== current.sessionId ||
          captured.practiceKind !== current.practiceKind || captured.scramble !== current.scramble) return;
      writePendingScramble(null);
      void nextScramble(false);
    } : undefined;
    const owner = source === "manual" && captured && !typed ? captured.owner : verifiedTimerHistoryOwner();
    const item = persistNewSolve(solve, !typed, afterRetry, owner);
    if (!item) return false;
    // Nếu phiên luyện vừa biến mất, lượt vẫn được giữ trong Lịch sử nhưng không báo PB của phiên mặc định.
    const records = attempt.draw && item.sessionId !== activeSessionId ? [] : detectPersonalRecords(statEntries, item);
    announceRecords(records);
    // Lượt luyện tập (chỉ cross, chỉ F2L...) có trộn riêng nên không tính là PB thật.
    shareRecords(eventId, statEntries.length, records, Boolean(attempt.draw));
    announceSolveReply(item.input);
    announceMilestone();
    announceXp(item, entries, t);
    setEntries(readSolveHistory());
    writePendingScramble(null); // đã giải xong scramble này
    void nextScramble(false);
    return true;
  };
  recordSolveRef.current = recordSolve;
  const saveFmc = (submission: FmcSubmission) => {
    const item = persistNewSolve({
      // Như csTimer: số nước × 1000 nằm ở elapsedMs để thống kê dùng chung; thời gian thật nằm trong `fmc`.
      elapsedMs: (submission.moves ?? 0) * 1000,
      inspectionMs: 0,
      penalty: submission.moves === null ? "DNF" : "none",
      phaseSplits: [],
      input: submission.scramble,
      inputKind: "scramble",
      moves: submission.moves ?? 0,
      solution: submission.solution,
      tags: [],
      eventId,
      fmc: { timeUsedMs: submission.timeUsedMs, notes: submission.notes },
      ...(activeSessionId !== DEFAULT_SESSION_ID ? { sessionId: activeSessionId } : {}),
    });
    if (!item) return false;
    announceRecords(detectPersonalRecords(statEntries, item));
    announceMilestone();
    announceXp(item, entries, t);
    setEntries(readSolveHistory());
    return true;
  };
  const saveMultiBlind = () => {
    if (!pendingMultiBlind || !pendingMultiBlind.scrambles.length) return;
    const attempted = pendingMultiBlind.scrambles.length;
    const multiBlind = {
      attempted,
      solved: Math.min(attempted, Math.max(0, multiBlindSolved)),
    };
    const result = multiBlindResult(multiBlind, pendingMultiBlind.elapsedMs);
    const penalty: SolvePenalty =
      pendingMultiBlind.automaticPenalty === "DNF" || !result.valid
        ? "DNF"
        : pendingMultiBlind.automaticPenalty;
    const item = persistNewSolve({
      elapsedMs: pendingMultiBlind.elapsedMs,
      inspectionMs: pendingMultiBlind.inspectionMs,
      penalty,
      phaseSplits: [],
      input: pendingMultiBlind.scrambles[0] ?? scramble,
      inputKind: "scramble",
      moves: 0,
      tags: [],
      eventId,
      multiBlind,
      multiBlindScrambles: pendingMultiBlind.scrambles,
      ...(activeSessionId !== DEFAULT_SESSION_ID ? { sessionId: activeSessionId } : {}),
    });
    if (!item) return;
    announceRecords(detectPersonalRecords(statEntries, item));
    announceMilestone();
    announceXp(item, entries, t);
    setEntries(readSolveHistory());
    setPendingMultiBlind(null);
    void nextScramble(false);
  };
  useEffect(() => {
    if (!timerLink && !pending) void nextScramble(needsScramble);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const appliedLink = useRef(timerLink ? `${timerLink.eventId}|${timerLink.scramble}` : "");
  useEffect(() => {
    const link = parseTimerLink(timerLinkSearch);
    if (!link) return;
    const key = `${link.eventId}|${link.scramble}`;
    if (appliedLink.current === key) return;
    appliedLink.current = key;
    scrambleRequest.current += 1;
    setEventId(link.eventId);
    setScramble(link.scramble);
    setScrambleLoading(false);
    setScrambleError("");
    setPendingMultiBlind(null);
    setMultiBlindScrambles([]);
    setSelectedMetric(null);
    setTimerVersion(value => value + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerLinkSearch]);
  const saveHistoryChange = (save: () => SolveHistoryEntry[]) => {
    try {
      setEntries(save());
      return true;
    } catch (error) {
      if (!(error instanceof SolveHistoryStorageError)) throw error;
      toast.error(t("timer.historySaveFailed"));
      return false;
    }
  };
  // Đổi phạt nói rõ lượt nào và cho hoàn tác; một id nên đổi liên tiếp không chồng thông báo.
  const changePenalty = (entry: SolveHistoryEntry, next: SolvePenalty) => {
    if (!saveHistoryChange(() => updateSolveHistory(entry.id, { penalty: next }))) return;
    const penalty = next === "none" ? t("timer.shortcut.ok") : next;
    toast(t("timer.penaltyChanged", { time: formatSolveResult({ ...entry, penalty: next }).replace(/^00:/, ""), penalty }), {
      id: "timer-penalty",
      duration: 8000,
      action: { label: t("history.undo"), onClick: () => saveHistoryChange(() => updateSolveHistory(entry.id, { penalty: entry.penalty })) },
    });
  };
  const recentPenalty = (entry: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) => {
    haptic("penalty", haptics);
    changePenalty(entry, entry.penalty === penalty ? "none" : penalty);
  };
  const removeSolve = (entry: SolveHistoryEntry) => {
    haptic("remove", haptics);
    deleteWithUndo(entry, setEntries, t);
  };
  // Máy tính: Alt+1/2/3 đổi phạt của lượt vừa giải (bỏ phạt, +2, DNF), Alt+Z xoá lượt đó (có Hoàn tác).
  useTimerShortcuts(!timerRunning, shortcut => {
    const latest = visibleEntries[0];
    if (!latest || latest.multiBlind || isFmcEntry(latest)) return;
    if (shortcut.kind === "delete") {
      removeSolve(latest);
      return;
    }
    if (latest.penalty === shortcut.penalty) return;
    changePenalty(latest, shortcut.penalty);
  });
  // Bộ nhớ trình duyệt đầy nên phải bỏ bớt lượt cũ nhất: báo để người dùng xuất bản lưu nếu cần.
  useEffect(() => {
    const onTrimmed = (event: Event) => toast(t("timer.historyTrimmed", { count: String((event as CustomEvent<number>).detail) }));
    // Hoàn tác xoá có thể chạy sau khi đã đổi trang (thông báo vẫn còn): đọc lại lịch sử để thấy lượt vừa khôi phục.
    const onRestored = () => setEntries(readSolveHistory().slice(0, SOLVE_HISTORY_LIMIT));
    window.addEventListener(SOLVE_HISTORY_TRIMMED_EVENT, onTrimmed);
    window.addEventListener(SOLVE_HISTORY_RESTORED_EVENT, onRestored);
    return () => {
      window.removeEventListener(SOLVE_HISTORY_TRIMMED_EVENT, onTrimmed);
      window.removeEventListener(SOLVE_HISTORY_RESTORED_EVENT, onRestored);
    };
  }, [t]);
  useDeviceLostNotice(bluetooth.lostConnection, t("timer.ble.lost"), () => setMoreOpen(true));
  useDeviceLostNotice(smartCube.status === "lost", t("timer.smartCube.lost"), () => setMoreOpen(true));
  // Trình duyệt không kết nối được cả hai thì nói một câu, không chiếm hai khối.
  const deviceBars = isNativeApp() ? null : smartCube.status === "unsupported" && bluetooth.status === "unsupported" ? (
    <p className="m-0 px-1 text-xs text-muted">{t("timer.devicesUnsupported")}</p>
  ) : (
    <>
                <SmartCubeBar
                  status={smartCube.status}
                  cubeName={smartCube.cubeName}
                  batteryPercent={smartCube.batteryPercent}
                  errorKey={smartCube.errorKey}
                  lowBattery={smartCube.lowBattery}
                  onConnect={kind => { attemptIntent.current += 1; void smartCube.connect(kind); }}
                  onDisconnect={smartCube.disconnect}
                  onResync={smartCube.resync}
                />
                <BluetoothTimerBar
                  status={bluetooth.status}
                  deviceName={bluetooth.deviceName}
                  errorKey={bluetooth.errorKey}
                  lostConnection={bluetooth.lostConnection}
                  onConnect={() => { attemptIntent.current += 1; void bluetooth.connect(); }}
                  onDisconnect={bluetooth.disconnect}
                />
    </>
  );
  const renderSessionBar = (className?: string, manage = true, list = false) => (
    <SessionBar
      list={list}
      className={className}
      manage={manage}
                  sessions={eventSessions}
                  sessionId={activeSessionId}
                  counts={sessionCounts}
                  actions={{
                    // Chọn hay tạo phiên xong là tập tiếp ngay, không phải tự đóng bảng Tùy chọn.
                    onSelect: id => {
                      chooseSession(id);
                      setMoreOpen(false);
                    },
                    onCreate: name => {
                      try {
                        const created = createSession({ name, eventId });
                        setAllSessions(readStoredSessions());
                        chooseSession(created.id);
                        setMoreOpen(false);
                        return true;
                      } catch (error) {
                        showSessionCreationError(error);
                        return false;
                      }
                    },
                    onRename: (id, name) => {
                      try { renameSession(id, name); setAllSessions(readStoredSessions()); return true; }
                      catch (error) { showSessionCreationError(error); return false; }
                    },
                    onMergeInto: (fromId, targetId) => {
                      if (!saveHistoryChange(() => reassignSolveSession(fromId, targetId === DEFAULT_SESSION_ID ? undefined : targetId))) return false;
                      try {
                        removeSession(fromId);
                        setAllSessions(readStoredSessions());
                        chooseSession(targetId);
                        return true;
                      } catch (error) { showSessionCreationError(error); return false; }
                    },
                  }}
                />
  );
  const renderPracticeBar = (list = false) => (
    <>
    <PracticeBar list={list} selection={practiceKind} draw={practiceKind === "standard" ? null : practiceDraw} loading={scrambleLoading} onSelect={choosePractice} />
    {activeTargetCase && <p className="m-0 text-xs text-muted">{t("timer.coachSetup.caseActive", { id: activeTargetCase })}</p>}
    </>
  );
  const practiceBar = renderPracticeBar();
  const renderAnalytics = (defaultOpen = false, bare = false) => (
    <Suspense
      fallback={
        <div
          data-focus-hide
          aria-busy="true"
          className={defaultOpen ? "rounded-card bg-surface" : "mt-6 rounded-card bg-surface"}
        >
          <p className="m-0 px-5 py-4 text-base font-semibold tracking-tight sm:px-6">
            {t("timer.analyticsTitle")}
          </p>
        </div>
      }
    >
      <TimerAnalyticsPanel
        defaultOpen={defaultOpen}
        bare={bare}
        isMultiBlind={isMultiBlind}
        eventId={eventId}
        eventLabel={eventLabel}
        eventEntries={statEntries}
        progress={progress}
        eventWcaRows={eventWcaRows}
        hasWcaId={Boolean(accountQuery.data?.wcaId)}
        wcaLoading={wcaProfileQuery.isLoading}
        wcaUnavailable={wcaProfileQuery.isError}
        hasWcaRecord={Boolean(eventWcaRecord)}
        pb={pb}
        averages={averages}
        totalCount={visibleEntries.length}
        formatMetric={metric}
        latestSolution={latestSolution}
        latestEfficiency={latestEfficiency}
        hasVideoSolution={hasVideoSolution}
      />
    </Suspense>
  );
  const stageScramble = !isMultiBlind && !isFmc && !scrambleLoading && !smartCubeActive && !bleTimer;
  const scrambleBlock = (
              <div
                data-focus-hide
                className="mx-auto max-w-4xl text-center lg:max-w-[min(64rem,calc(100%-24rem))] short:max-w-2xl short:[&>p]:mb-1 short:max-h-[30dvh] short:overflow-y-auto short:[&>p]:!text-sm short:[&>p]:leading-snug"
              >
                {isMultiBlind ? (
                  <MultiBlindScrambleList
                    scrambles={multiBlindScrambles}
                    loading={scrambleLoading}
                  />
                ) : (
                  <p
                    className={scrambleTextClass(scrambleSize, scrambleLoading ? "" : scramble)}
                    aria-live="polite"
                  >
                    {scrambleLoading
                      ? t("timer.generating", { event: eventLabel })
                      : <ScrambleMoves scramble={scramble} />}
                  </p>
                )}
                {isThreeByThree &&
                !isMultiBlind &&
                !scrambleLoading &&
                scramble ? (
                  <CrossLengthStrip
                    scramble={scramble}
                    className="justify-center short:hidden max-md:[@media(max-height:600px)]:hidden"
                  />
                ) : null}
                {scrambleError ? (
                  <div role="alert" className="rounded-panel px-4 py-3 text-sm bg-warning-soft text-ink mb-4">
                    <p className="m-0">{scrambleError}</p>
                    <div className="mt-2 flex justify-center">
                      <ReportProblemLink context="timer" />
                    </div>
                  </div>
                ) : null}
              </div>
  );

  const previewBlock = (
  <div data-focus-hide className={`timer-preview-slot mt-6 pad:mt-3 max-md:mt-2 max-md:min-h-0 max-md:flex-[2_1_0%] lg:absolute lg:right-0 lg:top-0 lg:mt-0 lg:w-44 short:hidden${layoutPrefs.isVisible("cube") ? "" : " hidden"}`}>
    {!isMultiBlind &&
    timerPreviewPuzzleId(eventId) &&
    scramble &&
    !scrambleLoading ? (
      <div
        className={
          scrambleSize === "sm"
            ? "mx-auto h-44 max-w-44 max-md:!h-full max-md:!max-h-64 sm:max-md:!max-h-96 max-md:!max-w-full"
            : scrambleSize === "lg"
              ? "mx-auto h-80 max-w-sm max-md:!h-full max-md:!max-h-64 sm:max-md:!max-h-96 max-md:!max-w-full"
              : "mx-auto h-40 max-w-40 sm:h-56 sm:max-w-52 pad:portrait:!h-80 pad:portrait:!max-w-80 max-md:!h-full max-md:!max-h-64 sm:max-md:!max-h-96 max-md:!max-w-full"
        }

      >
        <PuzzleScramblePreview
          eventId={eventId}
          scramble={scramble}
          language={language}
          toggleSideOnPhone
        />
      </div>
    ) : (
      <div className="mx-auto max-w-xs rounded-card bg-surface p-5 sm:p-6 flex flex-col items-center justify-center text-center max-md:hidden">
        <Timer className="text-4xl text-muted mb-4" />
        <p className="font-semibold mb-1">{eventLabel}</p>
        <p className="text-sm text-muted mb-0">
          {isMultiBlind
            ? t("timer.multiBlindHint")
            : t("timer.eventHint")}
        </p>
      </div>
    )}
  </div>
  );
  const latestEntry = isMultiBlind ? undefined : visibleEntries[0];
  const [, navigate] = useLocation();
  const timerOptions = (
    <>
      {/* Điện thoại không có danh sách lượt cạnh đồng hồ: phạt hoặc xóa lượt vừa giải ngay đầu bảng, khỏi đi qua "Lượt gần đây". */}
      {latestEntry ? (
        <div className="md:hidden">
          <OptionsGroup title={t("timer.last.title", { time: `${formatSolveResult(latestEntry).replace(/^00:/, "")} · ${formatTime(latestEntry.createdAt, localeOf(language), { hour: "2-digit", minute: "2-digit" })}` })}>
            <div className="flex flex-wrap gap-2">
              {(["+2", "DNF"] as const).map(penalty => (
                <Button
                  key={penalty}
                  type="button"
                  size="sm"
                  variant={latestEntry.penalty === penalty ? "primary" : "secondary"}
                  className={cn("min-w-20", latestEntry.penalty !== penalty && "bg-surface-2")}
                  aria-pressed={latestEntry.penalty === penalty}
                  onClick={() => recentPenalty(latestEntry, penalty)}
                >
                  {penalty}
                </Button>
              ))}
              <Button type="button" size="sm" variant="ghost" className="ml-auto text-danger" onClick={() => removeSolve(latestEntry)}>
                {t("timer.last.delete")}
              </Button>
            </div>
          </OptionsGroup>
        </div>
      ) : null}
      {sessionSelectHidden ? (
        renderSessionBar(undefined, true, true)
      ) : (
        <OptionsGroup title={t("timer.session.label")}>{renderSessionBar("w-full")}</OptionsGroup>
      )}
      {cubePuzzle ? (
        <div className="flex flex-col gap-2">
          {puzzleCubes.length ? (
            <OptionsChoices
              title={t("cubes.cube")}
              value={activeCubeId}
              options={[{ value: "", label: t("cubes.none") }, ...puzzleCubes.map(cube => ({ value: cube.id, label: cube.name }))]}
              onChange={id => {
                chooseCube(id);
                setMoreOpen(false);
              }}
            />
          ) : null}
          <OptionsRow
            icon={<Plus aria-hidden="true" />}
            label={t("cubes.add")}
            onClick={() => {
              setMoreOpen(false);
              setAddingCube(true);
            }}
          />
        </div>
      ) : null}
      {practiceEvent ? (
        sessionSelectHidden ? renderPracticeBar(true) : <OptionsGroup title={t("timer.practice.label")}>{practiceBar}</OptionsGroup>
      ) : null}
      {manualSplitsAvailable ? (
        <OptionsChoices
          title={t("timer.manualSplits.option")}
          columns={2}
          value={manualSplitsEnabled ? "on" : "off"}
          options={[
            { value: "off", label: t("timer.manualSplits.off") },
            { value: "on", label: t("timer.manualSplits.on") },
          ]}
          onChange={value => {
            setManualSplitsEnabled(value === "on");
            setMoreOpen(false);
          }}
        />
      ) : null}
      {!isMultiBlind && !scrambleLoading && scramble ? (
        <OptionsGroup title={t("timer.scrambleTools")}>
          <div className="flex flex-col items-start gap-3">
            {isFmc ? <ScrambleSpeakButton scramble={scramble} /> : (
              <ScramblePicker
                extra={<ScrambleSpeakButton scramble={scramble} />}
                canGoBack={Boolean(scrambleHistory.previous)}
                onBack={() => {
                  const step = scrambleHistory.back();
                  if (step) showScramble(step.scramble, step.extra);
                }}
                onUse={own => showScramble(own, null)}
                squareOne={eventId === "sq1"}
              />
            )}
          </div>
        </OptionsGroup>
      ) : null}
      {!isMultiBlind && !isFmc && !scrambleLoading && scramble ? (
        <OptionsGroup title={t("timer.typed.title")}>
          <TypedTimeForm
            onAdd={({ elapsedMs, dnf }) => {
              attemptRef.current = null;
              const saved = recordSolve({ elapsedMs, inspectionMs: 0, automaticPenalty: dnf ? "DNF" : "none", phaseSplits: [] }, "manual", true);
              // Không mất số đo nhập tay nếu ghi lịch sử thất bại.
              if (saved) setMoreOpen(false);
              return saved;
            }}
          />
        </OptionsGroup>
      ) : null}
      {sessionSelectHidden ? (
        <OptionsChoices
          title={t("timer.dailyGoal.title")}
          columns={2}
          value={String(dailyGoal)}
          options={DAILY_GOAL_OPTIONS.map(value => ({ value: String(value), label: value ? t("timer.dailyGoal.option", { count: value }) : t("timer.dailyGoal.off") }))}
          onChange={value => setDailyGoal(Number(value))}
        />
      ) : (
        <OptionsGroup title={t("timer.dailyGoal.title")}>
          <Select
            id="timer-daily-goal"
            aria-label={t("timer.dailyGoal.title")}
            value={String(dailyGoal)}
            onChange={event => setDailyGoal(Number(event.target.value))}
          >
            {DAILY_GOAL_OPTIONS.map(value => (
              <option key={value} value={String(value)}>
                {value ? t("timer.dailyGoal.option", { count: value }) : t("timer.dailyGoal.off")}
              </option>
            ))}
          </Select>
        </OptionsGroup>
      )}
      <OptionsGroup title={t("timer.options.data")}>
        <OptionsRow
          icon={<ClipboardCheck aria-hidden="true" />}
          label={t("timer.copy")}
          onClick={() => {
            setMoreOpen(false);
            void copyText(
              isMultiBlind
                ? multiBlindScrambles.map((item, index) => `${index + 1}. ${item}`).join("\n")
                : scramble
            ).then(copied => (copied ? toast.success(t("timer.scrambleCopied")) : toast.error(t("timer.copyFailed"))));
          }}
        />
        <OptionsRow
          icon={<History aria-hidden="true" />}
          label={t("timer.recent.title")}
          hint={t("timer.digestAo5", { value: metric(averages.ao5) })}
          onClick={() => {
            setMoreOpen(false);
            setRecentOpen(true);
          }}
        />
        <OptionsRow
          icon={<BarChart3 aria-hidden="true" />}
          label={t("timer.analyticsTitle")}
          onClick={() => {
            setMoreOpen(false);
            setAnalyticsOpen(true);
          }}
        />
        {eventId === "333" || eventId === "333bf" ? (
          <OptionsRow icon={<Eye aria-hidden="true" />} label={t("timer.openBldMemo")} onClick={() => navigate("/learn/review?lane=bld&memo")} />
        ) : null}
        <OptionsRow icon={<Settings aria-hidden="true" />} label={t("timer.openSettings")} hint={t("timer.openSettingsHint")} onClick={() => navigate("/settings?group=timer")} />
      </OptionsGroup>
      {!isMultiBlind && !scrambleLoading && scramble ? (
        <OptionsGroup title={t("timer.clock.scrambleView")}>
          <OptionsRow
            icon={<Eye aria-hidden="true" />}
            label={t("timer.clock.viewScramble")}
            onClick={() => {
              setMoreOpen(false);
              setFullScrambleOpen(true);
            }}
          />
        </OptionsGroup>
      ) : null}
      {!isMultiBlind && !isNativeApp() ? <OptionsGroup title={t("timer.devices")}>{deviceBars}</OptionsGroup> : null}
      {!isMultiBlind ? (
        <div className="max-lg:hidden">
        <OptionsGroup title={t("timer.shortcut.title")}>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-panel bg-surface-2 px-3.5 py-3 text-sm">
            {(["ok", "plus2", "dnf", "delete"] as const).map(id => (
              <div key={id} className="contents">
                <dt className="font-mono text-xs font-semibold text-ink">{t(`timer.shortcut.key.${id}`)}</dt>
                <dd className="m-0 text-muted">{t(`timer.shortcut.do.${id}`)}</dd>
              </div>
            ))}
          </dl>
        </OptionsGroup>
        </div>
      ) : null}
    </>
  );
  const timerLayout: PageLayoutOptions = {
    title: t("layout.title"),
    preset: layoutPrefs.layout.preset,
    blocks: layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`layout.block.${def.id}`), visible: layoutPrefs.isVisible(def.id) })),
    onPreset: layoutPrefs.setPreset,
    onToggle: layoutPrefs.setVisible,
    onReorder: layoutPrefs.setOrder,
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
  };
  return (
    <div>
      <div className={pageContainerClass("wide", "lg:pb-6 pad:lg:pb-2 desk:!pb-0")}>
        {
          <>
            <h1 className="sr-only">{t("timer.title")}</h1>
            <div className="mt-1 sm:mt-4 short:mt-0 pad:mt-0 desk:!mt-0">
              <section
                aria-label={t("timer.title")}
                className={cn(
                  "relative isolate flex w-full flex-col lg:min-h-[calc(100dvh-13.5rem)] desk:!min-h-[calc(100dvh-7.5rem)] max-md:timer-phone-frame max-md:fixed max-md:inset-x-0 max-md:overflow-hidden short:max-md:!overflow-y-auto max-md:px-4",
                  // Lúc quan sát hay đang giải, đồng hồ phủ cả màn hình nên khung này phải nổi trên thanh tab.
                  (timerMode === "inspection" || timerMode === "running") && "z-50"
                )}
              >
              <div
                data-focus-hide
                // Thanh điều hướng đặt dọc ăn mất bề ngang: chừa chỗ cho ô xem trước khối ở góc phải.
                className="flex flex-wrap items-center justify-center gap-2 [body:has(nav[data-app-nav])_&]:lg:max-xl:pr-48"
              >
                <TimerModeSelect
                  value={eventId}
                  onChange={value => (value === RELAY_OPTION ? onSelectRelay(value) : selectTimerEvent(value as TimerEventId))}
                  suffix={sessionSelectHidden ? [activeSessionName, activeCubeName].filter(Boolean).join(" · ") || undefined : undefined}
                />
                {renderSessionBar("max-sm:hidden short:hidden", false)}
                {puzzleCubes.length ? <CubeSelect className="max-sm:hidden short:hidden" cubes={puzzleCubes} value={activeCubeId} onChange={chooseCube} /> : null}
                <PageOptions layout={timerLayout} open={moreOpen} onOpenChange={setMoreOpen}>
                  {timerOptions}
                </PageOptions>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={scrambleLoading}
                  onClick={() => void nextScramble()}
                  icon={<RefreshCw aria-hidden="true" />}
                  title={t("timer.newCase")}
                >
                  <span className="sr-only">{t("timer.newCase")}</span>
                </Button>
              </div>
              {practiceEvent && practiceKind !== "standard" && !moreOpen ? (
                <div data-focus-hide className="mt-3 flex justify-center">
                  {practiceBar}
                </div>
              ) : null}
              {stageScramble || isFmc ? null : (
                <div className="mt-6 pad:mt-3 short:mt-2 desk:!mt-3 max-md:mt-3 max-md:max-h-[30dvh] max-md:shrink-0 max-md:overflow-y-auto">{scrambleBlock}</div>
              )}
              <div className="scrollbar-none mt-5 pad:mt-2 short:mt-1 desk:!mt-0 max-md:mt-1 max-md:flex max-md:min-h-0 short:max-md:!min-h-24 max-md:flex-[0_1_auto] max-md:flex-col max-md:overflow-y-auto">
                <div className="max-md:flex max-md:min-h-0 max-md:flex-1 max-md:flex-col">
                  <div data-focus-hide>
                    {isMultiBlind && (
                      <MultiBlindAttemptPanel
                        attempted={multiBlindAttempted}
                        onAttemptedChange={value => {
                          setMultiBlindAttempted(value);
                          setMultiBlindScrambles([]);
                          setScramble("");
                        }}
                        loading={scrambleLoading}
                        onGenerate={() => void generateMultiBlindScrambles()}
                      />
                    )}
                  </div>
                  {isFmc ? (
                    <FmcPanel
                      scramble={scramble}
                      loading={scrambleLoading}
                      entries={statEntries}
                      onSubmit={saveFmc}
                      onNextScramble={() => void nextScramble(false)}
                    />
                  ) : scrambleLoading ? (
                    <div className="rounded-card bg-surface p-5 sm:p-6 text-center">
                      <span className="block h-3 rounded-full bg-surface-3 w-8/12 mx-auto" />
                      <span className="block h-3 rounded-full bg-surface-3 w-5/12 mx-auto mt-4" />
                    </div>
                  ) : isMultiBlind && !multiBlindReady ? (
                    <div className="rounded-panel px-4 py-3 text-sm bg-info-soft text-ink mb-0">
                      {t("timer.multiBlindMissing")}
                    </div>
                  ) : smartCubeActive ? (
                    <SmartCubeHero
                      smartCube={smartCube}
                      onDisconnect={smartCube.disconnect}
                      externalTimer={
                        bleTimer
                          ? {
                              deviceName: bluetooth.deviceName ?? "GAN Timer",
                              timer: bleTimer,
                            }
                          : undefined
                      }
                    />
                  ) : bleTimer ? (
                    <BluetoothTimerHero
                      timer={bleTimer}
                      deviceName={bluetooth.deviceName ?? "GAN Timer"}
                      onDisconnect={bluetooth.disconnect}
                      onSolveComplete={elapsedMs =>
                        recordSolve(
                          {
                            elapsedMs,
                            inspectionMs: 0,
                            automaticPenalty: "none",
                            phaseSplits: [],
                          },
                          "bluetooth"
                        )
                      }
                    />
                  ) : (
                    <SolveTimer
                      key={timerVersion}
                      header={stageScramble ? scrambleBlock : undefined}
                      onExpandHeader={() => setFullScrambleOpen(true)}
                      fillOnPhone
                      hideTouchHint={entries.length >= 5}
                      keepTouchHint={entries.length === 0}
                      onComplete={recordSolve}
                      onModeChange={mode => {
                        if (mode === "ready") attemptRef.current = null;
                        else if (mode !== "completed" && !attemptRef.current) {
                          attemptRef.current = {
                            scramble, draw: practiceDraw, eventId, sessionId: activeSessionId,
                            practiceKind, request: scrambleRequest.current,
                            intent: ++attemptIntent.current, owner: verifiedTimerHistoryOwner(),
                          };
                        }
                        setTimerRunning(mode === "running");
                        setTimerMode(mode);
                        if (mode === "running") haptic("start", haptics);
                        if (mode === "completed") haptic("stop", haptics);
                      }}
                      inspectionEnabled={inspection && !isBlindEvent(eventId)}
                      holdMs={holdMs}
                      soundEnabled={inspectionSound}
                      voiceEnabled={inspectionVoice}
                      metronomeEnabled={metronomeEnabled}
                      metronomeBpm={metronomeBpm}
                      hideRunningTime={hideRunningTime}
                      capturePhaseSplits={manualSplitsAvailable && manualSplitsEnabled}
                      pace={pace}
                      runner={runner}
                    />
                  )}
                  {pendingMultiBlind && (
                    <MultiBlindResultCard
                      completion={pendingMultiBlind}
                      attempted={pendingMultiBlind.scrambles.length || multiBlindAttempted}
                      solved={multiBlindSolved}
                      onSolvedChange={setMultiBlindSolved}
                      onSave={saveMultiBlind}
                    />
                  )}
                </div>
              </div>
                {layoutPrefs.orderedDefs.map(def => {
                  if (!layoutPrefs.isVisible(def.id)) return null;
                  switch (def.id) {
                    case "stats":
                      return (
                        <TimerFocusStats
                          key="stats"
                          isMultiBlind={isMultiBlind}
                          meanOfThree={meanOfThreeEvent}
                          pb={pb}
                          averages={averages}
                          count={visibleEntries.length}
                          formatMetric={metric}
                          onSelectMetric={setSelectedMetric}
                          entries={visibleEntries}
                          onEditEntry={entry => editor.open(entry)}
                          onMore={() => setRecentOpen(true)}
                          dailyGoal={{ count: digest.todayCount, goal: dailyGoal }}
                        />
                      );
                    case "phase":
                      return timerRunning ? null : <TimerPhaseStrip key="phase" entry={visibleEntries[0]} />;
                    case "recent":
                      return (
                        <div key="recent" data-focus-hide className="mx-auto w-full max-w-3xl max-md:hidden">
                          <h2 className="mb-2 px-1 text-base font-semibold tracking-tight">{t("timer.recent.title")}</h2>
                          <TimerRecentContent
                            marks={recordMarksById}
                            entries={visibleEntries}
                            isMultiBlind={isMultiBlind}
                            meanOfThree={meanOfThreeEvent}
                            pb={pb}
                            averages={averages}
                            formatMetric={metric}
                            digest={digest}
                            onSelectMetric={setSelectedMetric}
                            onPenalty={recentPenalty}
                            onEdit={entry => editor.open(entry)}
                            onDelete={removeSolve}
                          />
                        </div>
                      );
                    case "analytics":
                      return (
                        <div key="analytics" data-focus-hide className="mx-auto w-full max-w-3xl max-md:hidden">
                          {renderAnalytics(true)}
                        </div>
                      );
                    default:
                      return null;
                  }
                })}
                {previewBlock}
              </section>
            </div>
            <FullScrambleSheet
              open={fullScrambleOpen}
              onOpenChange={setFullScrambleOpen}
              eventId={eventId}
              scramble={scramble}
            />
            <TimerRecentSheet
              marks={recordMarksById}
              open={recentOpen}
              onOpenChange={setRecentOpen}
              entries={visibleEntries}
              isMultiBlind={isMultiBlind}
              meanOfThree={meanOfThreeEvent}
              pb={pb}
              averages={averages}
              formatMetric={metric}
              digest={digest}
              onSelectMetric={setSelectedMetric}
              onPenalty={recentPenalty}
              onEdit={entry => editor.open(entry)}
              onDelete={removeSolve}
            />

            <Sheet open={analyticsOpen} onOpenChange={setAnalyticsOpen} title={t("timer.analyticsTitle")}>
              {renderAnalytics(true, true)}
            </Sheet>

            <TimerMetricDialog
              selectedMetric={selectedMetric}
              selectedMetricDetail={selectedMetricDetail}
              isThreeByThree={isThreeByThree}
              formatMetric={metric}
              onClose={() => setSelectedMetric(null)}
              onExpandCube={setExpandedMetricCube}
              onReplay={entry => void openReplay(entry)}
              onAnalyze={openAnalysis}
              nextRange={!isFmc && !isMultiBlind && (selectedMetric === "ao5" || selectedMetric === "ao12") ? nextAverageRange(visibleStatEntries, selectedMetric === "ao5" ? 5 : 12) : null}
            />
            <TimerCubeNetDialog
              entry={expandedMetricCube}
              onClose={() => setExpandedMetricCube(null)}
            />
            <TimerSolveEditDialog editor={editor} onDelete={removeSolve} />
            {cubePuzzle ? (
              <AddCubeDialog
                open={addingCube}
                onOpenChange={setAddingCube}
                puzzle={cubePuzzle}
                onAdded={cube => {
                  writeActiveCubeId(cube.puzzle, cube.id);
                  reloadCubes();
                }}
              />
            ) : null}

            {coachSetup && timerMode !== "inspection" && timerMode !== "running" ? (
              <CoachTimerSetupDialog setup={coachSetup} caseId={coachCase} blocked={coachSetupBlocked} onConfirm={applyCoachSetup}
                onCancel={() => { clearCoachTimerRequest(timerLinkSearch); navigate("/timer", { replace: true }); }} />
            ) : null}
            {replayDialogs}
          </>
        }
      </div>
    </div>
  );
}
