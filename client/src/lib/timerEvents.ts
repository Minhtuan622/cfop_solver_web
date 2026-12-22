import { DEFAULT_TIMER_EVENT, TIMER_EVENTS, isTimerEventId, timerEventLabel, type TimerEventId } from "@shared/timerEvents";
import { fallbackScramble } from "./fallbackScrambles";
import { randomTwoByTwoScramble } from "./twoByTwoScramble";

export { DEFAULT_TIMER_EVENT, TIMER_EVENTS, isTimerEventId, timerEventLabel };
export type { TimerEventId };

/** Nội dung WCA tính theo Mo3 (6x6, 7x7) hoặc Bo3 kèm Mo3 (bịt mắt), nên Mo3 có ích hơn Ao12. */
const MEAN_OF_THREE_EVENTS = new Set<TimerEventId>(["666", "777", "333bf", "444bf", "555bf"]);

export function usesMeanOfThree(eventId: TimerEventId) {
  return MEAN_OF_THREE_EVENTS.has(eventId);
}

const THREE_BY_THREE_EVENTS = new Set<TimerEventId>(["333", "333oh", "333bf", "333fm", "333mbf"]);
type PreviewPuzzleId = "2x2x2" | "3x3x3" | "4x4x4" | "5x5x5" | "6x6x6" | "7x7x7" | "pyraminx" | "skewb" | "megaminx" | "fto" | "square1" | "clock";
const EVENT_PREVIEW_PUZZLES: Partial<Record<TimerEventId, PreviewPuzzleId>> = {
  "222": "2x2x2", "333": "3x3x3", "333oh": "3x3x3", "333bf": "3x3x3", "333fm": "3x3x3", "333mbf": "3x3x3",
  "444": "4x4x4", "444bf": "4x4x4", "555": "5x5x5", "555bf": "5x5x5", "666": "6x6x6", "777": "7x7x7",
  pyram: "pyraminx", skewb: "skewb", minx: "megaminx", fto: "fto", sq1: "square1", clock: "clock",
};

export function normalizeTimerEventId(value: unknown): TimerEventId {
  return isTimerEventId(value) ? value : DEFAULT_TIMER_EVENT;
}

export function isThreeByThreeEvent(eventId: TimerEventId) {
  return THREE_BY_THREE_EVENTS.has(eventId);
}

export function timerPreviewPuzzleId(eventId: TimerEventId): PreviewPuzzleId | null {
  return EVENT_PREVIEW_PUZZLES[eventId] ?? null;
}

export function filterTimerEventEntries<T extends { eventId?: unknown }>(entries: readonly T[], eventId: TimerEventId) {
  return entries.filter((entry) => normalizeTimerEventId(entry.eventId) === eventId);
}

export function fallbackTimerScramble(eventId: TimerEventId) {
  return eventId === "222" ? randomTwoByTwoScramble() : fallbackScramble(eventId);
}

const OWN_SCRAMBLERS: Partial<Record<TimerEventId, () => string>> = {
  "222": randomTwoByTwoScramble,
  "666": () => fallbackScramble("666"),
  clock: () => fallbackScramble("clock"),
};

export async function generateTimerScramble(eventId: TimerEventId) {
  const own = OWN_SCRAMBLERS[eventId];
  if (own) return own();
  try {
    const { randomScrambleForEvent } = await import("cubing/scramble");
    return (await randomScrambleForEvent(eventId)).toString();
  } catch (error) {
    console.warn(`[scramble] cubing.js failed for ${eventId}; using fallback.`, error);
    return fallbackTimerScramble(eventId);
  }
}

/** BLD theo luật WCA không có 15 giây quan sát: thời gian đã tính cả phần ghi nhớ. */
export function isBlindEvent(eventId: TimerEventId) {
  return eventId.endsWith("bf") || eventId === "333mbf";
}
