import type { SolvePhaseSplit, SplitPhase } from "@/lib/solveHistory";

export const MANUAL_MARK_PHASES = ["Cross", "F2L", "OLL"] as const satisfies readonly SplitPhase[];

/** A mark is the user's measured cumulative time, not a guessed phase length. */
export function appendManualPhaseMark(marks: readonly number[], elapsedMs: number): readonly number[] {
  const time = Math.round(elapsedMs);
  if (marks.length >= MANUAL_MARK_PHASES.length || !Number.isSafeInteger(time) || time <= (marks.at(-1) ?? 0)) return marks;
  return [...marks, time];
}

/** Only a successful, uninterrupted four-phase capture becomes split evidence. */
export function finishManualPhaseSplits(
  marks: readonly number[],
  finalElapsedMs: number,
  penalty: "none" | "+2" | "DNF",
): SolvePhaseSplit[] {
  if (penalty !== "none" || marks.length !== MANUAL_MARK_PHASES.length) return [];
  const total = Math.round(finalElapsedMs);
  let previous = 0;
  const phases = [...MANUAL_MARK_PHASES, "PLL"] as const;
  const times = [...marks, total];
  const result: SolvePhaseSplit[] = [];
  for (let index = 0; index < phases.length; index += 1) {
    const markedAtMs = times[index];
    if (!Number.isSafeInteger(markedAtMs) || markedAtMs <= previous) return [];
    result.push({ phase: phases[index], markedAtMs, elapsedMs: markedAtMs - previous });
    previous = markedAtMs;
  }
  return result;
}
