import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { readLastLayerStudy, writeLastLayerStudy } from "@/features/last-layer/lib";
import { DEFAULT_SOLVER_SETTINGS, HIDE_RUNNING_TIME_KEY, TIMER_PACE_KEY, TIMER_HAPTICS_KEY, TIMER_KEEP_AWAKE_KEY, TIMER_INSPECTION_KEY, TIMER_HOLD_KEY, parseTimerHold, type TimerHoldMs, readSolverSettings, writeSolverSettings, type SolverSettings } from "@/lib/appSettings";
import { readStoredValue, writeStoredValue } from "@/lib/browserStorage";
import { storageBlocked } from "@/lib/storageFallback";

export type F2LSlot = NonNullable<SolverSettings["preferredSlot"]>;

export type SettingsSaveState = "idle" | "saving" | "saved" | "failed";

export function useSettingsState() {
  const { language } = useLanguage();
  const [solver, setSolver] = useState<SolverSettings>(readSolverSettings);
  const [sound, setSound] = useState(() => readStoredValue("cfop-inspection-sound") !== "off");
  const [voice, setVoice] = useState(() => readStoredValue("cfop-inspection-voice") !== "off");
  const [metronome, setMetronome] = useState(() => readStoredValue("cfop-metronome") === "on");
  const [metronomeBpm, setMetronomeBpm] = useState(() => {
    const stored = Number(readStoredValue("cfop-metronome-bpm"));
    return Number.isFinite(stored) && stored >= 30 && stored <= 240 ? Math.round(stored) : 60;
  });
  const [inspection, setInspection] = useState(() => readStoredValue(TIMER_INSPECTION_KEY) !== "off");
  const [holdMs, setHoldMs] = useState<TimerHoldMs>(() => parseTimerHold(readStoredValue(TIMER_HOLD_KEY)));
  const [hideRunningTime, setHideRunningTime] = useState(() => readStoredValue(HIDE_RUNNING_TIME_KEY) === "on");
  const [paceRunner, setPaceRunner] = useState(() => readStoredValue(TIMER_PACE_KEY) !== "off");
  const [haptics, setHaptics] = useState(() => readStoredValue(TIMER_HAPTICS_KEY) !== "off");
  const [keepAwake, setKeepAwake] = useState(() => readStoredValue(TIMER_KEEP_AWAKE_KEY) !== "off");
const [scrambleSize, setScrambleSize] = useState<"sm" | "md" | "lg">(() => {
  const stored = readStoredValue("cfop-scramble-size");
  return stored === "sm" || stored === "lg" ? stored : "md";
});
  const [dailyGoal, setDailyGoal] = useState(() => readLastLayerStudy().dailyGoal);
  const [saveState, setSaveState] = useState<SettingsSaveState>("idle");
  const firstSave = useRef(true);
  /** Lần lưu còn đang chờ gom; rời trang hay tải lại trước khi tới hạn thì lưu ngay, không để mất lựa chọn. */
  const pendingSave = useRef<(() => void) | null>(null);

  useEffect(() => {
    const flush = () => pendingSave.current?.();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }
    setSaveState("saving");
    const save = () => {
      pendingSave.current = null;
      // Bộ nhớ đầy hoặc bị chặn thì không được báo "Đã lưu".
      const results = [
        writeStoredValue("cfop-inspection-color", solver.crossColor),
        writeStoredValue("cfop-inspection-sound", sound ? "on" : "off"),
        writeStoredValue("cfop-inspection-voice", voice ? "on" : "off"),
        writeStoredValue("cfop-metronome", metronome ? "on" : "off"),
        writeStoredValue("cfop-metronome-bpm", String(metronomeBpm)),
        writeStoredValue(TIMER_INSPECTION_KEY, inspection ? "on" : "off"),
        writeStoredValue(TIMER_HOLD_KEY, String(holdMs)),
        writeStoredValue(HIDE_RUNNING_TIME_KEY, hideRunningTime ? "on" : "off"),
        writeStoredValue(TIMER_PACE_KEY, paceRunner ? "on" : "off"),
        writeStoredValue(TIMER_HAPTICS_KEY, haptics ? "on" : "off"),
        writeStoredValue(TIMER_KEEP_AWAKE_KEY, keepAwake ? "on" : "off"),
        writeStoredValue("cfop-scramble-size", scrambleSize),
      ];
      writeSolverSettings(solver);
      writeLastLayerStudy({ ...readLastLayerStudy(), dailyGoal });
      setSaveState(storageBlocked || results.includes(false) ? "failed" : "saved");
    };
    pendingSave.current = save;
    const id = window.setTimeout(save, 350);
    return () => window.clearTimeout(id);
  }, [solver, sound, voice, metronome, metronomeBpm, hideRunningTime, paceRunner, haptics, keepAwake, dailyGoal, scrambleSize, inspection, holdMs, language]);

  useEffect(() => {
    if (saveState !== "saved") return;
    const id = window.setTimeout(() => setSaveState("idle"), 1800);
    return () => window.clearTimeout(id);
  }, [saveState]);

  const updateSolver = (next: Partial<SolverSettings>) => setSolver((current) => ({ ...current, ...next }));
  const toggleExcluded = (slot: F2LSlot) => setSolver((current) => {
    const excludedSlots = current.excludedSlots.includes(slot) ? current.excludedSlots.filter((value) => value !== slot) : [...current.excludedSlots, slot];
    return { ...current, excludedSlots, preferredSlot: current.preferredSlot === slot ? undefined : current.preferredSlot };
  });
  /** Đặt lại một nhóm (hoặc cả ba), trả về hàm hoàn tác vì việc này không hỏi trước. */
  const reset = (group?: "solver" | "timer" | "study") => {
    const before = { solver, sound, voice, metronome, metronomeBpm, hideRunningTime, paceRunner, haptics, keepAwake, scrambleSize, inspection, holdMs, dailyGoal };
    const apply = (next: typeof before) => {
      if (!group || group === "solver") setSolver(next.solver);
      if (!group || group === "study") setDailyGoal(next.dailyGoal);
      if (group && group !== "timer") return;
      setSound(next.sound);
      setVoice(next.voice);
      setMetronome(next.metronome);
      setMetronomeBpm(next.metronomeBpm);
      setHideRunningTime(next.hideRunningTime);
      setPaceRunner(next.paceRunner);
      setHaptics(next.haptics);
      setKeepAwake(next.keepAwake);
      setScrambleSize(next.scrambleSize);
      setInspection(next.inspection);
      setHoldMs(next.holdMs);
    };
    apply({
      solver: DEFAULT_SOLVER_SETTINGS,
      sound: true,
      voice: true,
      metronome: false,
      metronomeBpm: 60,
      hideRunningTime: false,
      paceRunner: true,
      haptics: true,
      keepAwake: true,
      scrambleSize: "md",
      inspection: true,
      holdMs: 0,
      dailyGoal: 12,
    });
    return () => apply(before);
  };

  return {
    solver,
    sound,
    voice,
    metronome,
    metronomeBpm,
    hideRunningTime,
    paceRunner,
    inspection,
    holdMs,
    haptics,
    keepAwake,
    scrambleSize,
    dailyGoal,
    saveState,
    updateSolver,
    toggleExcluded,
    setHaptics,
    setKeepAwake,
    setSound,
    setVoice,
    setMetronome,
    setMetronomeBpm,
    setInspection,
    setHoldMs,
    setHideRunningTime,
    setPaceRunner,
    setScrambleSize,
    setDailyGoal,
    reset,
  };
}
