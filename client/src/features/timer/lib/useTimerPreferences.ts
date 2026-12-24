import { useState } from "react";
import { readStoredValue } from "@/lib/browserStorage";
import { HIDE_RUNNING_TIME_KEY, TIMER_PACE_KEY, TIMER_HAPTICS_KEY, TIMER_KEEP_AWAKE_KEY, TIMER_INSPECTION_KEY, TIMER_HOLD_KEY, parseTimerHold } from "@/lib/appSettings";

export function useTimerPreferences() {
  const [inspectionSound] = useState(
    () => readStoredValue("cfop-inspection-sound") !== "off"
  );
  const [inspectionVoice] = useState(
    () => readStoredValue("cfop-inspection-voice") !== "off"
  );
  const [metronomeEnabled] = useState(
    () => readStoredValue("cfop-metronome") === "on"
  );
  const [metronomeBpm] = useState(() => {
    const stored = Number(readStoredValue("cfop-metronome-bpm"));
    return Number.isFinite(stored) && stored >= 30 && stored <= 240
      ? Math.round(stored)
      : 60;
  });
  const [hideRunningTime] = useState(
    () => readStoredValue(HIDE_RUNNING_TIME_KEY) === "on"
  );
  const [paceRunner] = useState(() => readStoredValue(TIMER_PACE_KEY) !== "off");
  const [haptics] = useState(() => readStoredValue(TIMER_HAPTICS_KEY) !== "off");
  const [keepAwake] = useState(() => readStoredValue(TIMER_KEEP_AWAKE_KEY) !== "off");
  const [scrambleSize] = useState<"sm" | "md" | "lg">(() => {
    const stored = readStoredValue("cfop-scramble-size");
    return stored === "sm" || stored === "lg" ? stored : "md";
  });
  const [inspection] = useState(() => readStoredValue(TIMER_INSPECTION_KEY) !== "off");
  const [holdMs] = useState(() => parseTimerHold(readStoredValue(TIMER_HOLD_KEY)));
  return {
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
  };
}
