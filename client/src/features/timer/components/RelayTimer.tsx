import { useEffect, useMemo, useRef, useState } from "react";
import { isNativeApp } from "@/lib/nativeApp";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import { PageOptions } from "@/components/common/PageOptions";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { SolveTimer } from "@/components/common/SolveTimer";
import { Button } from "@/components/ui/Button";
import { ClipboardCheck, History, RefreshCw, Settings } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { copyText } from "@/lib/copyText";
import { formatSolveTime } from "@/lib/solveHistory";
import { generateTimerScramble, isBlindEvent, timerEventLabel } from "@/lib/timerEvents";
import { toastWithUndo } from "@/lib/toastWithUndo";
import { haptic, useWakeLock } from "@/lib/touchFeedback";
import { cn } from "@/lib/utils";
import { useBluetoothTimer } from "../useBluetoothTimer";
import {
  addRelayResult,
  deleteRelayResult,
  isRelayRecord,
  readPendingRelay,
  readRelayResults,
  relaySet,
  relayStats,
  relayTime,
  RELAY_SHORT_NAMES,
  restoreRelayResult,
  retryRelaySave,
  setRelayPenalty,
  writePendingRelay,
  type RelayId,
  type RelayPenalty,
  type RelayResult,
} from "../lib/relay";
import { scrambleTextClass } from "../lib/scrambleText";
import { useTimerShortcuts } from "../lib/timerShortcuts";
import { useTimerPreferences } from "../lib/useTimerPreferences";
import { BluetoothTimerBar } from "./BluetoothTimerBar";
import { FullScrambleSheet } from "./FullScrambleSheet";
import { useDeviceLostNotice } from "../lib/useDeviceLostNotice";
import { BluetoothTimerHero } from "./BluetoothTimerHero";
import { RelayPicker } from "./RelayPicker";
import { RelayActions, RelayResultList, relayResultLabel } from "./RelayResults";
import { RELAY_OPTION, TimerModeSelect } from "./TimerModeSelect";
import { CoachTimerSetupDialog } from "./CoachTimerSetupDialog";
import type { CoachTimerSetup } from "@/lib/coachTimerLink";

/** Bấm giờ relay: một đồng hồ cho cả bộ khối, mỗi khối một scramble. */
export function RelayTimer({ relayId, onSelect, coachSetup, onCoachSwitch, onCoachCancel }: { relayId: RelayId; onSelect: (value: string) => void; coachSetup?: CoachTimerSetup | null; onCoachSwitch?: () => void; onCoachCancel?: () => void }) {
  const { language, t } = useLanguage();
  const [, navigate] = useLocation();
  const set = relaySet(relayId);
  const label = set.label || t("timer.relay.custom");
  // Luật WCA: bịt mắt không có giờ quan sát.
  const blind = set.events.some(isBlindEvent);
  const preferences = useTimerPreferences();
  const [scrambles, setScrambles] = useState<string[] | null>(() => readPendingRelay(relayId));
  const [failed, setFailed] = useState(false);
  const [puzzle, setPuzzle] = useState(0);
  const [results, setResults] = useState(() => readRelayResults());
  const [timerVersion, setTimerVersion] = useState(0);
  const [timerMode, setTimerMode] = useState<"ready" | "inspection" | "running" | "completed">("ready");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const request = useRef(0);
  // Scramble của lượt đang giải: chốt lúc bắt đầu.
  const attempt = useRef<string[] | null>(null);
  const active = timerMode === "inspection" || timerMode === "running";

  const generate = async () => {
    const current = ++request.current;
    setFailed(false);
    setScrambles(null);
    setPuzzle(0);
    writePendingRelay(null);
    try {
      const next = await Promise.all(set.events.map(eventId => generateTimerScramble(eventId)));
      if (current !== request.current) return;
      setScrambles(next);
      writePendingRelay({ relayId, scrambles: next });
    } catch {
      if (current === request.current) setFailed(true);
    }
  };
  useEffect(() => {
    if (!scrambles) void generate();
    return () => {
      request.current += 1;
    };
    // Đổi bộ thì cả component được dựng lại (key theo relayId).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useWakeLock(preferences.keepAwake && active);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scrollLock = "timer";
    return () => {
      if (root.dataset.scrollLock === "timer") delete root.dataset.scrollLock;
    };
  }, []);
  useEffect(() => {
    if (timerMode === "running") document.body.dataset.timerFocus = "true";
    else delete document.body.dataset.timerFocus;
    return () => {
      delete document.body.dataset.timerFocus;
    };
  }, [timerMode]);

  const setResultsForSet = useMemo(() => results.filter(item => item.relayId === relayId), [results, relayId]);
  const stats = useMemo(() => relayStats(setResultsForSet), [setResultsForSet]);
  const latest = setResultsForSet[0];
  const statText = (value: number | null | undefined) =>
    value === undefined ? "—" : value === null ? "DNF" : formatSolveTime(value).replace(/^00:/, "");

  const warnUnsaved = () => {
    toast.error(t("timer.historySaveFailed"), {
      id: "relay-unsaved",
      duration: Number.POSITIVE_INFINITY,
      action: { label: t("timer.retrySave"), onClick: () => (retryRelaySave() ? toast.success(t("timer.retrySaveDone")) : warnUnsaved()) },
    });
  };
  const record = (completion: { elapsedMs: number; automaticPenalty: RelayPenalty }) => {
    const result: RelayResult = {
      id: crypto.randomUUID(),
      relayId,
      elapsedMs: completion.elapsedMs,
      penalty: completion.automaticPenalty,
      scrambles: attempt.current ?? scrambles ?? [],
      createdAt: Date.now(),
    };
    attempt.current = null;
    const beaten = isRelayRecord(results, result);
    const next = addRelayResult(result);
    setResults(next.results);
    if (!next.saved) warnUnsaved();
    else if (beaten) toast.success(t("timer.recordTitle"), { description: `${label} · ${formatSolveTime(relayTime(result) ?? 0)}` });
    void generate();
  };
  const changePenalty = (result: RelayResult, penalty: Exclude<RelayPenalty, "none">) => {
    haptic("penalty", preferences.haptics);
    setResults(setRelayPenalty(result.id, result.penalty === penalty ? "none" : penalty));
  };
  const remove = (result: RelayResult) => {
    haptic("remove", preferences.haptics);
    setResults(deleteRelayResult(result.id));
    toastWithUndo(t, t("history.deletedToast", { count: 1 }), () => setResults(restoreRelayResult(result)));
  };
  useTimerShortcuts(!active, shortcut => {
    if (!latest) return;
    if (shortcut.kind === "delete") remove(latest);
    else setResults(setRelayPenalty(latest.id, shortcut.penalty));
  });

  const bluetooth = useBluetoothTimer();
  const [fullScrambleOpen, setFullScrambleOpen] = useState(false);
  useDeviceLostNotice(bluetooth.lostConnection, t("timer.ble.lost"), () => setOptionsOpen(true));
  const bleTimer = bluetooth.status === "connected" ? bluetooth.timer : null;

  const eventId = set.events[puzzle] ?? set.events[0];
  const scramble = scrambles?.[puzzle] ?? "";
  const scrambleBlock = (
    <div data-focus-hide className="mx-auto max-w-4xl text-center lg:max-w-[min(64rem,calc(100%-24rem))] short:max-w-2xl short:max-h-[30dvh] short:overflow-y-auto">
      <div role="group" aria-label={t("timer.relay.puzzles")} className="mb-3 flex flex-wrap justify-center gap-1.5 short:mb-1">
        {set.events.map((item, index) => (
          <Button
            key={item}
            type="button"
            size="sm"
            className="!px-1.5"
            variant={index === puzzle ? "selected" : "soft"}
            aria-pressed={index === puzzle}
            onClick={event => {
              // Bỏ focus để phím cách tiếp theo chạy đồng hồ.
              event.currentTarget.blur();
              setPuzzle(index);
            }}
          >
            {RELAY_SHORT_NAMES[item]}
          </Button>
        ))}
      </div>
      <p className={scrambleTextClass(preferences.scrambleSize, scramble)} aria-live="polite">
        {scrambles ? <ScrambleMoves scramble={scramble} /> : failed ? t("timer.scrambleFailed") : t("timer.generating", { event: label })}
      </p>
    </div>
  );

  return (
    <div>
      <div className={pageContainerClass("wide", "lg:pb-6 pad:lg:pb-2 desk:!pb-0")}>
        <h1 className="sr-only">{t("timer.title")}</h1>
        <div className="mt-1 sm:mt-4 short:mt-0 pad:mt-0 desk:!mt-0">
          <section
            aria-label={t("timer.title")}
            className={cn(
              "relative isolate flex w-full flex-col lg:min-h-[calc(100dvh-13.5rem)] desk:!min-h-[calc(100dvh-7.5rem)] max-md:timer-phone-frame max-md:fixed max-md:inset-x-0 max-md:overflow-hidden max-md:px-4",
              active && "z-50",
            )}
          >
            <div data-focus-hide className="flex flex-wrap items-center justify-center gap-2">
              <TimerModeSelect value={RELAY_OPTION} onChange={onSelect} />
              <RelayPicker relayId={relayId} onSelect={onSelect} />
              <PageOptions open={optionsOpen} onOpenChange={setOptionsOpen}>
                <OptionsGroup title={t("timer.options.data")}>
                  <OptionsRow
                    icon={<History aria-hidden="true" />}
                    label={t("timer.relay.history")}
                    onClick={() => {
                      setOptionsOpen(false);
                      setHistoryOpen(true);
                    }}
                  />
                  <OptionsRow
                    icon={<ClipboardCheck aria-hidden="true" />}
                    label={t("timer.relay.copy")}
                    disabled={!scrambles}
                    onClick={() => {
                      setOptionsOpen(false);
                      const text = set.events.map((item, index) => `${timerEventLabel(item, language)}: ${scrambles?.[index] ?? ""}`).join("\n");
                      void copyText(text).then(copied => (copied ? toast.success(t("timer.scrambleCopied")) : toast.error(t("timer.copyFailed"))));
                    }}
                  />
                  <OptionsRow icon={<Settings aria-hidden="true" />} label={t("timer.openSettings")} hint={t("timer.openSettingsHint")} onClick={() => navigate("/settings?group=timer")} />
                </OptionsGroup>
                {isNativeApp() ? null : (
                <OptionsGroup title={t("timer.devices")}>
                  {bluetooth.status === "unsupported" ? (
                    <p className="m-0 px-1 text-xs text-muted">{t("timer.devicesUnsupported")}</p>
                  ) : (
                    <BluetoothTimerBar
                      status={bluetooth.status}
                      deviceName={bluetooth.deviceName}
                      errorKey={bluetooth.errorKey}
                      lostConnection={bluetooth.lostConnection}
                      onConnect={() => void bluetooth.connect()}
                      onDisconnect={bluetooth.disconnect}
                    />
                  )}
                </OptionsGroup>
                )}
              </PageOptions>
              <Button
                variant="ghost"
                size="sm"
                disabled={!scrambles && !failed}
                onClick={() => {
                  setTimerVersion(value => value + 1);
                  void generate();
                }}
                icon={<RefreshCw aria-hidden="true" />}
                title={t("timer.newCase")}
              >
                <span className="sr-only">{t("timer.newCase")}</span>
              </Button>
            </div>
            <div className="mt-5 pad:mt-2 short:mt-1 desk:!mt-0 max-md:mt-1 max-md:flex max-md:min-h-0 max-md:flex-[0_1_auto] max-md:flex-col max-md:overflow-y-auto">
              <div className="max-md:flex max-md:min-h-0 max-md:flex-1 max-md:flex-col">
                {bleTimer ? (
                  <>
                    {scrambleBlock}
                    <BluetoothTimerHero
                      timer={bleTimer}
                      deviceName={bluetooth.deviceName ?? "GAN Timer"}
                      onDisconnect={bluetooth.disconnect}
                      onSolveComplete={elapsedMs => record({ elapsedMs, automaticPenalty: "none" })}
                    />
                  </>
                ) : (
                  <SolveTimer
                    key={timerVersion}
                    header={scrambleBlock}
                    onExpandHeader={() => setFullScrambleOpen(true)}
                    fillOnPhone
                    hideTouchHint={results.length >= 5}
                    keepTouchHint={results.length === 0}
                    onComplete={record}
                    onModeChange={mode => {
                      if (mode === "ready") attempt.current = null;
                      else if (mode !== "completed") attempt.current ??= scrambles;
                      setTimerMode(mode);
                      if (mode === "running") haptic("start", preferences.haptics);
                      if (mode === "completed") haptic("stop", preferences.haptics);
                    }}
                    inspectionEnabled={preferences.inspection && !blind}
                    holdMs={preferences.holdMs}
                    soundEnabled={preferences.inspectionSound}
                    voiceEnabled={preferences.inspectionVoice}
                    metronomeEnabled={preferences.metronomeEnabled}
                    metronomeBpm={preferences.metronomeBpm}
                    hideRunningTime={preferences.hideRunningTime}
                  />
                )}
              </div>
            </div>
            <div data-focus-hide className="mt-6 flex flex-col items-center gap-3 text-center pad:mt-2 max-md:mt-2 max-md:shrink-0 max-md:gap-2 short:!mt-0 short:!gap-1 lg:mt-auto lg:items-start lg:text-left">
              <dl className="m-0 flex gap-6 sm:gap-10 tiny:hidden">
                {([["Ao5", statText(stats.ao5)], [t("timer.focus.best"), statText(stats.best)], [t("timer.focus.count"), String(stats.count)]] as const).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-semibold text-muted">{label}</dt>
                    <dd className="m-0 font-display text-2xl font-bold tabular-nums tracking-tight text-ink sm:text-3xl short:!text-xl">{value}</dd>
                  </div>
                ))}
              </dl>
              {latest ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button type="button" size="sm" variant="secondary" onClick={() => setHistoryOpen(true)} aria-label={`${t("timer.relay.history")}: ${relayResultLabel(latest)}`}>
                    {relayResultLabel(latest)}
                  </Button>
                  <RelayActions result={latest} onPenalty={changePenalty} onDelete={remove} />
                </div>
              ) : null}
            </div>
            <div data-focus-hide className="timer-preview-slot mt-6 pad:mt-3 max-md:mt-2 max-md:min-h-0 max-md:flex-[2_1_0%] lg:absolute lg:right-0 lg:top-0 lg:mt-0 lg:w-44 short:hidden">
              {scramble ? (
                <div className="mx-auto h-40 max-w-40 sm:h-56 sm:max-w-52 max-md:!h-full max-md:!max-h-64 sm:max-md:!max-h-96 max-md:!max-w-full">
                  <PuzzleScramblePreview eventId={eventId} scramble={scramble} language={language} toggleSideOnPhone />
                </div>
              ) : null}
            </div>
          </section>
        </div>
        <FullScrambleSheet open={fullScrambleOpen} onOpenChange={setFullScrambleOpen} eventId={eventId} scramble={scramble} />
        <Sheet open={historyOpen} onOpenChange={setHistoryOpen} title={`${t("timer.relay.history")} · ${label}`}>
          <RelayResultList relayId={relayId} results={setResultsForSet} onPenalty={changePenalty} onDelete={remove} />
        </Sheet>
        {coachSetup && !active && onCoachSwitch && onCoachCancel ? (
          <CoachTimerSetupDialog setup={coachSetup} relay blocked={attempt.current !== null || bluetooth.status === "connected" || bluetooth.status === "connecting"}
            onConfirm={onCoachSwitch} onCancel={onCoachCancel} />
        ) : null}
      </div>
    </div>
  );
}
