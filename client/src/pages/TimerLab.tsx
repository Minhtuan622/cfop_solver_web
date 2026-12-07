import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { supportsSolutionInput } from "@/lib/solutionNotation";
import {
  Bluetooth,
  ClipboardCheck,
  BarChart3,
  Dices,
  History,
  MoreHorizontal,
  Timer,
} from "@/components/ui/Icon";
import { OptionsGroup, OptionsRow, OptionsSheet } from "@/components/common/OptionsSheet";
import { Sheet } from "@/components/ui/Sheet";
import { useSearch } from "wouter";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { dailyDigest } from "@/features/timer/lib/dailyDigest";
import { SolveTimer, type TimerCompletion } from "@/components/common/SolveTimer";
import { useBluetoothTimer } from "@/features/timer/useBluetoothTimer";
import { useSmartCube } from "@/features/timer/useSmartCube";
import { BluetoothTimerBar } from "@/features/timer/components/BluetoothTimerBar";
import { BluetoothTimerHero } from "@/features/timer/components/BluetoothTimerHero";
import { SmartCubeBar } from "@/features/timer/components/SmartCubeBar";
import { SmartCubeHero } from "@/features/timer/components/SmartCubeHero";
import { validateRecordedSolution } from "@/lib/fastCube";
import {
  detectPersonalRecords,
  metricEvidence,
  type PersonalRecord,
  type TimerMetricKey,
} from "@/lib/timerRecords";
import {
  TIMER_EVENTS,
  filterTimerEventEntries,
  generateTimerScramble,
  isThreeByThreeEvent,
  normalizeTimerEventId,
  timerEventLabel,
  timerPreviewPuzzleId,
  type TimerEventId,
} from "@/lib/timerEvents";
import { parseTimerLink } from "@/lib/timerLink";
import { multiBlindResult } from "@/lib/multiBlind";
import { solutionEfficiency } from "@/features/timer/lib/timerAnalysis";
import { wcaTimerComparison } from "@/features/wca/lib/wcaTimerComparison";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { readStoredValue, writeStoredValue } from "@/lib/browserStorage";
import { randomThreeByThreeScramble } from "@/lib/cubeScramble";
import { LatestSolveBar } from "@/features/timer/components/LatestSolveBar";
import { haptic, useWakeLock } from "@/lib/touchFeedback";
import {
  addSolveHistory,
  deleteSolveHistory,
  updateSolveHistory,
  formatSolveTime,
  initialStateFor,
  readSolveHistory,
  type SolveHistoryEntry,
  type SolvePenalty,
  type SolveSource,
  reassignSolveSession,
} from "@/lib/solveHistory";
import {
  DEFAULT_SESSION_ID,
  createSession,
  entrySessionId,
  filterBySession,
  readSessions,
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
import { MultiBlindAttemptPanel } from "@/features/timer/components/MultiBlindAttemptPanel";
import { TimerAnalyticsPanel } from "@/features/timer/components/TimerAnalyticsPanel";
import { TimerCubeNetDialog } from "@/features/timer/components/TimerCubeNetDialog";
import { TimerMetricDialog } from "@/features/timer/components/TimerMetricDialog";
import { TimerRecentAside, TimerRecentSheet } from "@/features/timer/components/TimerRecentPanel";
import { useSolveReplay } from "@/features/timer/lib/useSolveReplay";
import { TimerResultsTabs } from "@/components/common/TimerResultsTabs";
import { ConfirmDeleteDialog } from "@/features/history";
import { useTimerMetrics } from "@/features/timer/lib/useTimerMetrics";
import { useTimerPreferences } from "@/features/timer/lib/useTimerPreferences";
import { TimerSolveEditDialog } from "@/features/timer/components/TimerSolveEditDialog";
import { useTimerSolveEditor } from "@/features/timer/lib/useTimerSolveEditor";
import { RoundButton } from "@/components/ui/DesignSystem";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";

import { Select } from "@/components/ui/Select";

import type { TimerWcaRecord } from "@/features/timer/lib/timerLabTypes";
import { MultiBlindResultCard, MultiBlindScrambleList } from "@/features/timer/components/MultiBlindCards";

export default function TimerLab() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const accountQuery = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 30_000,
    retry: false,
  }));
  const wcaProfileQuery = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, {
    enabled: Boolean(accountQuery.data?.wcaId),
    staleTime: 10 * 60 * 1000,
    retry: false,
  }));
  const timerLinkSearch = useSearch();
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
  const [scramble, setScramble] = useState(
    () => timerLink?.scramble ?? randomThreeByThreeScramble()
  );
  const [scrambleLoading, setScrambleLoading] = useState(false);
  const [scrambleError, setScrambleError] = useState("");
  const [entries, setEntries] = useState<SolveHistoryEntry[]>(() =>
    readSolveHistory()
  );
  const [allSessions, setAllSessions] = useState(() => readSessions());
  const [sessionId, setSessionId] = useState(() =>
    readStoredValue(`cfop-timer-session-${normalizeTimerEventId(readStoredValue("cfop-timer-event"))}`) ?? DEFAULT_SESSION_ID
  );
  const [practiceKind, setPracticeKind] = useState<PracticeSelection>(() => {
    const stored = readStoredValue("cfop-timer-practice");
    return isPracticeKind(stored) ? stored : "standard";
  });
  const [practiceDraw, setPracticeDraw] = useState<PracticeDraw | null>(null);
  const digest = useMemo(() => dailyDigest(entries), [entries]);
  const editor = useTimerSolveEditor({
    onSaved: setEntries,
    unfinishedMessage: t("timer.unfinishedSolution"),
    unsupportedMessage: t("timer.unsupportedNotation"),
  });
  const [timerVersion, setTimerVersion] = useState(0);
  const [saved, setSaved] = useState(false);
  const [latestRecorded, setLatestRecorded] =
    useState<SolveHistoryEntry | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<TimerMetricKey | null>(
    null
  );
  const [expandedMetricCube, setExpandedMetricCube] =
    useState<SolveHistoryEntry | null>(null);
  const {
    inspectionSound,
    inspectionVoice,
    metronomeEnabled,
    metronomeBpm,
    hideRunningTime,
    haptics,
    keepAwake,
    scrambleSize,
  } = useTimerPreferences();
  const [multiBlindAttempted, setMultiBlindAttempted] = useState(2);
  const [multiBlindSolved, setMultiBlindSolved] = useState(0);
  const [multiBlindScrambles, setMultiBlindScrambles] = useState<string[]>([]);
  const [pendingMultiBlind, setPendingMultiBlind] =
    useState<TimerCompletion | null>(null);
  const [tagFilter, setTagFilter] = useState("all");
  const [noteQuery, setNoteQuery] = useState("");
  const { openReplay, openAnalysis, dialogs: replayDialogs } = useSolveReplay();
  const [devicesOpen, setDevicesOpen] = useState(false);
  /** Điện thoại: phiên, luyện case và thiết bị gom vào một menu để scramble, đồng hồ và ảnh xem trước gọn trong màn hình. */
  const [moreOpen, setMoreOpen] = useState(false);
  // Chỉ dựng một bản xem trước 3D: cột phải từ lg, dưới ô bấm giờ khi hẹp hơn.
  const wide = useMediaQuery("(min-width: 1024px)");
  const [recentOpen, setRecentOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SolveHistoryEntry | null>(null);
  const scrambleRequest = useRef(0);

  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<"ready" | "inspection" | "running" | "completed">("ready");
  useWakeLock(keepAwake && (timerMode === "inspection" || timerMode === "running"));
  useEffect(() => {
    if (timerRunning) document.body.dataset.timerFocus = "true";
    else delete document.body.dataset.timerFocus;
    return () => {
      delete document.body.dataset.timerFocus;
    };
  }, [timerRunning]);
  const isThreeByThree = isThreeByThreeEvent(eventId);
  const isMultiBlind = eventId === "333mbf";
  const practiceEvent = eventId === "333" || eventId === "333oh";
  const multiBlindReady =
    multiBlindScrambles.length === multiBlindAttempted &&
    multiBlindScrambles.length > 0;
  const eventLabel = timerEventLabel(eventId, language);
  const eventSessions = useMemo(() => sessionsForEvent(allSessions, eventId), [allSessions, eventId]);
  const activeSessionId = eventSessions.some(session => session.id === sessionId) ? sessionId : DEFAULT_SESSION_ID;
  const eventEntries = useMemo(
    () => filterBySession(filterTimerEventEntries(entries, eventId), activeSessionId, eventSessions),
    [entries, eventId, activeSessionId, eventSessions]
  );
  const sessionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of filterTimerEventEntries(entries, eventId)) {
      const id = entrySessionId(entry, eventSessions);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [entries, eventId, eventSessions]);
  const chooseSession = (nextId: string, forEvent: TimerEventId = eventId) => {
    setSessionId(nextId);
    writeStoredValue(`cfop-timer-session-${forEvent}`, nextId);
    setLatestRecorded(null);
    setSaved(false);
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
  const { progress, pb, averages } = useTimerMetrics(visibleEntries, isMultiBlind);
  const selectedMetricDetail = useMemo(
    () =>
      selectedMetric ? metricEvidence(visibleEntries, selectedMetric) : null,
    [selectedMetric, visibleEntries]
  );
  const latestSolution = useMemo(
    () => visibleEntries.find(entry => entry.solution.trim()),
    [visibleEntries]
  );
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

  const metric = (value: number | null | undefined) =>
    value === undefined ? "—" : value === null ? "DNF" : formatSolveTime(value);
  const recordLabel = (record: PersonalRecord) =>
    record.key === "single" ? "PB SINGLE" : record.key.toUpperCase();
  const announceRecords = (records: PersonalRecord[]) => {
    if (!records.length) return;
    toast.success(t("timer.recordTitle"), {
      description: records
        .map(
          record =>
            `${isMultiBlind ? t("timer.newScore") : recordLabel(record)} ${isMultiBlind ? `${record.value}\u0111` : formatSolveTime(record.value)}`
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
    if (clearSaved) setSaved(false);
  };
  const nextScramble = async (clearSaved = true, selectedEvent = eventId, selectedPractice: PracticeSelection = practiceKind) => {
    if (selectedEvent === "333mbf") {
      await generateMultiBlindScrambles(multiBlindAttempted, clearSaved);
      return;
    }
    const request = ++scrambleRequest.current;
    setScrambleError("");
    if (clearSaved) setTimerVersion(value => value + 1);
    if (request === scrambleRequest.current && clearSaved) {
      setScramble("");
      setScrambleLoading(true);
    }
    try {
      if (selectedPractice !== "standard" && (selectedEvent === "333" || selectedEvent === "333oh")) {
        const cases = await loadPracticeCases(selectedPractice);
        const draw = drawPractice(selectedPractice, cases, { avoidId: practiceDraw?.caseId });
        if (request === scrambleRequest.current) {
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
    if (clearSaved) setSaved(false);
  };
  const choosePractice = (selection: PracticeSelection) => {
    setPracticeKind(selection);
    writeStoredValue("cfop-timer-practice", selection);
    if (selection === "standard") {
      chooseSession(DEFAULT_SESSION_ID);
    } else {
      const name = t(`timer.practice.kind.${selection}`).replace(/^Luyện |^Practise /, "").replace(/ \(.*\)$/, "");
      const label = `${language === "vi" ? "Luyện" : "Practice"} ${name}`;
      const existing = eventSessions.find(session => session.kind === "practice" && session.name === label);
      const session = existing ?? createSession({ name: label, eventId, kind: "practice" });
      if (!existing) setAllSessions(readSessions());
      chooseSession(session.id);
    }
    void nextScramble(true, eventId, selection);
  };
  const selectTimerEvent = (nextEventId: TimerEventId) => {
    setEventId(nextEventId);
    writeStoredValue("cfop-timer-event", nextEventId);
    setSessionId(readStoredValue(`cfop-timer-session-${nextEventId}`) ?? DEFAULT_SESSION_ID);
    setPendingMultiBlind(null);
    setMultiBlindScrambles([]);
    setSelectedMetric(null);
    setLatestRecorded(null);
    setTagFilter("all");
    setNoteQuery("");
    void nextScramble(true, nextEventId);
  };
  const bluetooth = useBluetoothTimer();
  const bleTimer =
    !isMultiBlind && bluetooth.status === "connected" ? bluetooth.timer : null;
  const bleSolveRef = useRef<{ at: number; ms: number } | null>(null);
  useEffect(() => {
    const timer = bluetooth.timer;
    if (!timer) return;
    const onStop = (event: Event) => {
      const ms = (event as CustomEvent<{ currentTime?: number }>).detail
        ?.currentTime;
      if (typeof ms === "number" && Number.isFinite(ms) && ms > 0) {
        bleSolveRef.current = { at: Date.now(), ms };
      }
    };
    timer.addEventListener("stop", onStop);
    return () => timer.removeEventListener("stop", onStop);
  }, [bluetooth.timer]);
  const smartCube = useSmartCube({
    enabled: isThreeByThree && !isMultiBlind,
    targetScramble: scramble,
    onSolveComplete: ({ elapsedMs, moves, moveTimes, phaseSplits }) => {
      const stop = bleSolveRef.current;
      const finalMs =
        stop && Date.now() - stop.at < 5_000 ? stop.ms : elapsedMs;
      recordSolve(
        {
          elapsedMs: finalMs,
          inspectionMs: 0,
          automaticPenalty: "none",
          phaseSplits: phaseSplits ?? [],
          moves: moves?.length ?? 0,
          solution: moves?.join(" ") ?? "",
          moveTimes,
        },
        "smartcube"
      );
    },
  });
  const smartCubeActive =
    isThreeByThree && !isMultiBlind && smartCube.status === "connected";
  const recordSolve = (
    completion: TimerCompletion & {
      moves?: number;
      solution?: string;
      moveTimes?: number[];
    },
    source: SolveSource = "manual"
  ) => {
    if (isMultiBlind) {
      setPendingMultiBlind(completion);
      setMultiBlindSolved(0);
      setSaved(false);
      return;
    }
    const item = addSolveHistory({
      elapsedMs: completion.elapsedMs,
      inspectionMs: completion.inspectionMs,
      penalty: completion.automaticPenalty,
      phaseSplits: completion.phaseSplits,
      input: scramble,
      inputKind: "scramble",
      moves: completion.moves ?? 0,
      ...(completion.solution
        ? { solution: completion.solution, moveTimes: completion.moveTimes }
        : {}),
      tags: practiceDraw && practiceKind !== "standard" && practiceEvent ? [practiceTag(practiceDraw)] : [],
      eventId,
      source,
      ...(activeSessionId !== DEFAULT_SESSION_ID ? { sessionId: activeSessionId } : {}),
    });
    announceRecords(detectPersonalRecords(eventEntries, item));
    setEntries(previous => [item, ...previous].slice(0, 500));
    setLatestRecorded(item);
    setSaved(true);
    void nextScramble(false);
  };
  const saveMultiBlind = () => {
    if (!pendingMultiBlind || !multiBlindReady) return;
    const multiBlind = {
      attempted: multiBlindAttempted,
      solved: Math.min(multiBlindAttempted, Math.max(0, multiBlindSolved)),
    };
    const result = multiBlindResult(multiBlind, pendingMultiBlind.elapsedMs);
    const penalty: SolvePenalty =
      pendingMultiBlind.automaticPenalty === "DNF" || !result.valid
        ? "DNF"
        : pendingMultiBlind.automaticPenalty;
    const item = addSolveHistory({
      elapsedMs: pendingMultiBlind.elapsedMs,
      inspectionMs: pendingMultiBlind.inspectionMs,
      penalty,
      phaseSplits: [],
      input: multiBlindScrambles[0] ?? scramble,
      inputKind: "scramble",
      moves: 0,
      tags: [],
      eventId,
      multiBlind,
      multiBlindScrambles,
      ...(activeSessionId !== DEFAULT_SESSION_ID ? { sessionId: activeSessionId } : {}),
    });
    announceRecords(detectPersonalRecords(eventEntries, item));
    setEntries(previous => [item, ...previous].slice(0, 500));
    setLatestRecorded(item);
    setPendingMultiBlind(null);
    setSaved(true);
    void nextScramble(false);
  };
  useEffect(() => {
    if (!timerLink) void nextScramble(false);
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
    setLatestRecorded(null);
    setTimerVersion(value => value + 1);
    setSaved(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerLinkSearch]);
  const recentPenalty = (entry: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) => {
    const next: SolvePenalty = entry.penalty === penalty ? "none" : penalty;
    haptic("penalty", haptics);
    setEntries(updateSolveHistory(entry.id, { penalty: next }));
    if (latestRecorded?.id === entry.id) setLatestRecorded({ ...latestRecorded, penalty: next });
  };
  const deviceBars = (
    <>
                <SmartCubeBar
                  status={smartCube.status}
                  cubeName={smartCube.cubeName}
                  batteryPercent={smartCube.batteryPercent}
                  errorKey={smartCube.errorKey}
                  lowBattery={smartCube.lowBattery}
                  onConnect={kind => void smartCube.connect(kind)}
                  onDisconnect={smartCube.disconnect}
                  onResync={smartCube.resync}
                />
                <BluetoothTimerBar
                  status={bluetooth.status}
                  deviceName={bluetooth.deviceName}
                  errorKey={bluetooth.errorKey}
                  lostConnection={bluetooth.lostConnection}
                  onConnect={() => void bluetooth.connect()}
                  onDisconnect={bluetooth.disconnect}
                />
    </>
  );
  const renderSessionBar = (className?: string) => (
    <SessionBar
      className={className}
                  sessions={eventSessions}
                  sessionId={activeSessionId}
                  counts={sessionCounts}
                  actions={{
                    onSelect: id => chooseSession(id),
                    onCreate: name => {
                      const created = createSession({ name, eventId });
                      setAllSessions(readSessions());
                      chooseSession(created.id);
                    },
                    onRename: (id, name) => setAllSessions(renameSession(id, name)),
                    onMergeInto: (fromId, targetId) => {
                      setEntries(reassignSolveSession(fromId, targetId === DEFAULT_SESSION_ID ? undefined : targetId));
                      setAllSessions(removeSession(fromId));
                      chooseSession(targetId);
                    },
                  }}
                />
  );
  const practiceBar = (
    <PracticeBar selection={practiceKind} draw={practiceKind === "standard" ? null : practiceDraw} loading={scrambleLoading} onSelect={choosePractice} />
  );
  const renderAnalytics = (defaultOpen = false) => (
    <TimerAnalyticsPanel
      defaultOpen={defaultOpen}
      isMultiBlind={isMultiBlind}
      eventId={eventId}
      eventLabel={eventLabel}
      eventEntries={eventEntries}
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
    />
  );
  const stageScramble = !isMultiBlind && !scrambleLoading && !smartCubeActive && !bleTimer;
  const scrambleBlock = (
              <div
                data-focus-hide
                className="mx-auto max-w-4xl text-center"
              >
                {isMultiBlind ? (
                  <MultiBlindScrambleList
                    scrambles={multiBlindScrambles}
                    loading={scrambleLoading}
                  />
                ) : (
                  <p
                    className={
                      scrambleSize === "sm"
                        ? "break-words text-balance mb-4 font-mono text-base sm:text-lg font-semibold leading-relaxed tracking-wide"
                        : scrambleSize === "lg"
                          ? "break-words text-balance mb-4 font-mono text-xl sm:text-3xl font-semibold leading-relaxed tracking-wide"
                          : "break-words text-balance mb-4 font-mono text-lg sm:text-2xl font-semibold leading-relaxed tracking-wide"
                    }
                    aria-live="polite"
                  >
                    {scrambleLoading
                      ? t("timer.generating", { event: eventLabel })
                      : scramble}
                  </p>
                )}
                {!isMultiBlind && !scrambleLoading && scramble ? (
                  <div data-focus-hide className="mb-3 flex justify-center">
                    <ScrambleSpeakButton scramble={scramble} />
                  </div>
                ) : null}
                {isThreeByThree &&
                !isMultiBlind &&
                !scrambleLoading &&
                scramble ? (
                  <CrossLengthStrip
                    scramble={scramble}
                    className="justify-center max-sm:hidden"
                  />
                ) : null}
                {scrambleError ? (
                  <div className="rounded-panel px-4 py-3 text-sm bg-warning-soft text-ink mb-4">
                    {scrambleError}
                  </div>
                ) : null}
              </div>
  );

  const previewBlock = (
  <div data-focus-hide className="mt-4 lg:mt-0">
    {!isMultiBlind &&
    timerPreviewPuzzleId(eventId) &&
    scramble &&
    !scrambleLoading ? (
      <div
        className={
          scrambleSize === "sm"
            ? "mx-auto h-48 max-w-64"
            : scrambleSize === "lg"
              ? "mx-auto h-96 max-w-md"
              : "mx-auto h-64 max-w-xs"
        }
      >
        <PuzzleScramblePreview
          eventId={eventId}
          scramble={scramble}
          language={language}
        />
      </div>
    ) : (
      <div className="mx-auto max-w-xs rounded-card bg-surface p-5 sm:p-6 flex flex-col items-center justify-center text-center">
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
  return (
    <div>
      <div className={pageContainerClass("default")}>
        {
          <>
            <h1 className="sr-only">{t("timer.title")}</h1>
            <div
              data-focus-hide
              className="flex flex-wrap items-center justify-between gap-3 max-sm:hidden"
            >
              <TimerResultsTabs active="timer" />
              {!isMultiBlind ? (
                <Button
                  variant="ghost"
                  size="md"
                  aria-expanded={devicesOpen}
                  aria-controls="timer-devices"
                  onClick={() => setDevicesOpen(open => !open)}
                  icon={<Bluetooth aria-hidden="true" />}
                >
                  {smartCube.status === "connected" || bluetooth.status === "connected"
                    ? t("timer.devicesConnected")
                    : t("timer.devices")}
                </Button>
              ) : null}
            </div>
            {devicesOpen && !isMultiBlind ? (
              <div id="timer-devices" data-focus-hide className="mt-3 max-sm:hidden">
                {deviceBars}
              </div>
            ) : null}

            <div className="mt-1 grid grid-cols-12 items-start gap-4 sm:mt-4">
              <section
                aria-label={t("timer.title")}
                className="col-span-12 lg:col-span-8"
              >
              <div
                data-focus-hide
                className="flex flex-wrap items-center justify-between gap-2 sm:gap-3"
              >
                <label className="order-1 min-w-0 flex-1 sm:w-36 sm:flex-none">
                  <span className="sr-only">{t("timer.puzzle")}</span>
                  <Select
                    className="rounded-full px-3.5 py-2.5"
                    value={eventId}
                    onChange={event =>
                      selectTimerEvent(event.target.value as TimerEventId)
                    }
                  >
                    {TIMER_EVENTS.map(event => (
                      <option key={event.id} value={event.id}>
                        {timerEventLabel(event.id, language)}
                      </option>
                    ))}
                  </Select>
                </label>
                {renderSessionBar("order-3 w-full max-sm:hidden sm:order-2 sm:w-auto")}
                <div className="order-2 flex items-center gap-2 sm:order-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-haspopup="dialog"
                    onClick={() => setMoreOpen(true)}
                    icon={<MoreHorizontal aria-hidden="true" />}
                    className="sm:hidden"
                  >
                    {t("timer.moreOptions")}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={scrambleLoading}
                    onClick={() => void nextScramble()}
                    icon={<Dices aria-hidden="true" />}
                    className="sm:hidden"
                  >
                    {t("timer.newCaseShort")}
                  </Button>
                  <RoundButton
                    label={t("timer.newCase")}
                    icon={<Dices />}
                    disabled={scrambleLoading}
                    onClick={() => void nextScramble()}
                    title={t("timer.newCase")}
                    className="max-sm:hidden"
                  />
                  <RoundButton
                    label={t("timer.copy")}
                    icon={<ClipboardCheck />}
                    disabled={
                      (!isMultiBlind && !scramble) ||
                      (isMultiBlind && !multiBlindScrambles.length) ||
                      scrambleLoading
                    }
                    onClick={() =>
                      navigator.clipboard?.writeText(
                        isMultiBlind
                          ? multiBlindScrambles
                              .map((item, index) => `${index + 1}. ${item}`)
                              .join("\n")
                          : scramble
                      )
                    }
                    title={t("timer.copy")}
                    className="max-sm:hidden"
                  />
                </div>
              </div>
              {practiceEvent ? (
                <div data-focus-hide className="max-sm:hidden">
                  {practiceBar}
                </div>
              ) : null}
              {stageScramble ? null : <div className="mt-6">{scrambleBlock}</div>}
              <div className="mt-5">
                <div>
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
                  {scrambleLoading ? (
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
                      onComplete={recordSolve}
                      onModeChange={mode => {
                        setTimerRunning(mode === "running");
                        setTimerMode(mode);
                        if (mode === "running") haptic("start", haptics);
                        if (mode === "completed") haptic("stop", haptics);
                      }}
                      soundEnabled={inspectionSound}
                      voiceEnabled={inspectionVoice}
                      metronomeEnabled={metronomeEnabled}
                      metronomeBpm={metronomeBpm}
                      hideRunningTime={hideRunningTime}
                    />
                  )}
                  {pendingMultiBlind && (
                    <MultiBlindResultCard
                      completion={pendingMultiBlind}
                      attempted={multiBlindAttempted}
                      solved={multiBlindSolved}
                      onSolvedChange={setMultiBlindSolved}
                      onSave={saveMultiBlind}
                    />
                  )}
                  {saved && (
                    <div className="rounded-panel px-4 py-3 text-sm bg-success-soft text-ink mt-4 mb-0 max-sm:hidden">
                      {t("timer.saved")}
                    </div>
                  )}
                  {saved && latestRecorded ? (
                    <LatestSolveBar
                      entry={latestRecorded}
                      onPenalty={penalty => {
                        haptic("penalty", haptics);
                        setEntries(updateSolveHistory(latestRecorded.id, { penalty }));
                        setLatestRecorded({ ...latestRecorded, penalty });
                      }}
                      onRemove={() => {
                        haptic("remove", haptics);
                        setEntries(deleteSolveHistory(latestRecorded.id));
                        setLatestRecorded(null);
                        setSaved(false);
                      }}
                    />
                  ) : null}
                  {saved && latestRecorded?.moveTimes ? (
                    <div className="mt-3 flex justify-end max-sm:hidden">
                      <Button
                        variant="soft"
                        size="sm"
                        type="button"
                        onClick={() => openAnalysis(latestRecorded)}
                      >
                        {t("analysis.open")}
                      </Button>
                    </div>
                  ) : null}
                  {supportsSolutionInput(eventId) &&
                    saved &&
                    latestRecorded &&
                    !latestRecorded.solution.trim() && (
                      <div className="rounded-panel px-4 py-3 text-sm bg-surface-2 text-ink mt-4 mb-0 max-sm:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span>{t("timer.addSolutionHint")}</span>
                        <Button
                          variant="outline"
                          size="xs"
                          className="shrink-0"
                          type="button"
                          onClick={() => editor.open(latestRecorded)}
                        >
                          {t("timer.addSolution")}
                        </Button>
                      </div>
                    )}
                </div>
                {wide ? null : previewBlock}
              </div>
              </section>
              <TimerRecentAside
                extra={wide ? previewBlock : null}
                entries={visibleEntries}
                isMultiBlind={isMultiBlind}
                pb={pb}
                averages={averages}
                formatMetric={metric}
                digest={digest}
                onSelectMetric={setSelectedMetric}
                onPenalty={recentPenalty}
                onEdit={entry => editor.open(entry)}
                onDelete={setDeleteTarget}
              />
            </div>
            <TimerRecentSheet
              open={recentOpen}
              onOpenChange={setRecentOpen}
              entries={visibleEntries}
              isMultiBlind={isMultiBlind}
              pb={pb}
              averages={averages}
              formatMetric={metric}
              digest={digest}
              onSelectMetric={setSelectedMetric}
              onPenalty={recentPenalty}
              onEdit={entry => editor.open(entry)}
              onDelete={setDeleteTarget}
            />

            <div className="max-sm:hidden">{renderAnalytics()}</div>

            <OptionsSheet open={moreOpen} onOpenChange={setMoreOpen} title={t("timer.moreOptions")}>
              <OptionsGroup title={t("timer.session.label")}>{renderSessionBar("w-full")}</OptionsGroup>
              {practiceEvent ? <OptionsGroup title={t("timer.practice.label")}>{practiceBar}</OptionsGroup> : null}
              {!isMultiBlind ? <OptionsGroup title={t("timer.devices")}>{deviceBars}</OptionsGroup> : null}
              <OptionsGroup title={t("timer.options.data")}>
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
              </OptionsGroup>
            </OptionsSheet>
            <Sheet open={analyticsOpen} onOpenChange={setAnalyticsOpen} title={t("timer.analyticsTitle")}>
              {renderAnalytics(true)}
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
            />
            <TimerCubeNetDialog
              entry={expandedMetricCube}
              onClose={() => setExpandedMetricCube(null)}
            />
            <TimerSolveEditDialog editor={editor} />

            {replayDialogs}
            <ConfirmDeleteDialog
              open={Boolean(deleteTarget)}
              onOpenChange={open => !open && setDeleteTarget(null)}
              title={t("timer.recent.deleteTitle")}
              description={t("timer.recent.deleteDetail")}
              confirmLabel={t("timer.recent.delete")}
              onConfirm={() => {
                if (deleteTarget) {
                  haptic("remove", haptics);
                  setEntries(deleteSolveHistory(deleteTarget.id));
                  if (latestRecorded?.id === deleteTarget.id) {
                    setLatestRecorded(null);
                    setSaved(false);
                  }
                }
                setDeleteTarget(null);
              }}
            />
          </>
        }
      </div>
    </div>
  );
}
