import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { readLastLayerStudy, writeLastLayerStudy } from "@/features/last-layer/lib";
import { DEFAULT_SOLVER_SETTINGS, HIDE_RUNNING_TIME_KEY, TIMER_PACE_KEY, TIMER_HAPTICS_KEY, TIMER_KEEP_AWAKE_KEY, TIMER_INSPECTION_KEY, TIMER_HOLD_KEY, parseTimerHold, type TimerHoldMs, readSolverSettings, writeSolverSettings, type SolverSettings } from "@/lib/appSettings";
import { readStoredValue, writeStoredValue } from "@/lib/browserStorage";

export type F2LSlot = NonNullable<SolverSettings["preferredSlot"]>;

export type SettingsSaveState = "idle" | "saving" | "saved";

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

  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }
    setSaveState("saving");
    const id = window.setTimeout(() => {
      writeSolverSettings(solver);
      writeStoredValue("cfop-inspection-color", solver.crossColor);
      writeStoredValue("cfop-inspection-sound", sound ? "on" : "off");
      writeStoredValue("cfop-inspection-voice", voice ? "on" : "off");
      writeStoredValue("cfop-metronome", metronome ? "on" : "off");
      writeStoredValue("cfop-metronome-bpm", String(metronomeBpm));
      writeStoredValue(TIMER_INSPECTION_KEY, inspection ? "on" : "off");
      writeStoredValue(TIMER_HOLD_KEY, String(holdMs));
      writeStoredValue(HIDE_RUNNING_TIME_KEY, hideRunningTime ? "on" : "off");
      writeStoredValue(TIMER_PACE_KEY, paceRunner ? "on" : "off");
      writeStoredValue(TIMER_HAPTICS_KEY, haptics ? "on" : "off");
      writeStoredValue(TIMER_KEEP_AWAKE_KEY, keepAwake ? "on" : "off");
      writeStoredValue("cfop-scramble-size", scrambleSize);
      writeLastLayerStudy({ ...readLastLayerStudy(), dailyGoal });
      setSaveState("saved");
    }, 350);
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
  /** Trả về hàm hoàn tác, vì đặt lại không hỏi trước. */
  const reset = () => {
    const before = { solver, sound, voice, metronome, metronomeBpm, hideRunningTime, paceRunner, haptics, keepAwake, scrambleSize, inspection, holdMs, dailyGoal }; setSolver(DEFAULT_SOLVER_SETTINGS); setSound(true); setVoice(true); setMetronome(false); setMetronomeBpm(60); setHideRunningTime(false); setPaceRunner(true); setHaptics(true); setKeepAwake(true); setScrambleSize("md"); setInspection(true); setHoldMs(0); setDailyGoal(12);
    return () => { setSolver(before.solver); setSound(before.sound); setVoice(before.voice); setMetronome(before.metronome); setMetronomeBpm(before.metronomeBpm); setHideRunningTime(before.hideRunningTime); setPaceRunner(before.paceRunner); setHaptics(before.haptics); setKeepAwake(before.keepAwake); setScrambleSize(before.scrambleSize); setInspection(before.inspection); setHoldMs(before.holdMs); setDailyGoal(before.dailyGoal); };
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
