import { readStoredValue, removeStoredValue, writeStoredValue } from "@/lib/browserStorage";
import type { PracticeSelection } from "./practiceScrambles";

/** Keep the current Timer selection if a requested setup cannot be persisted. */
export function persistCoachTimerSelection(selection: PracticeSelection, sessionId: string) {
  const updates: [string, string][] = [
    ["cfop-timer-event", "333"],
    ["cfop-timer-practice", selection],
    ["cfop-timer-session-333", sessionId],
  ];
  const previous = updates.map(([key]) => readStoredValue(key));
  for (let index = 0; index < updates.length; index += 1) {
    const [key, value] = updates[index];
    if (writeStoredValue(key, value)) continue;
    for (let written = index - 1; written >= 0; written -= 1) {
      const prior = previous[written];
      if (prior === null) removeStoredValue(updates[written][0]);
      else writeStoredValue(updates[written][0], prior);
    }
    return false;
  }
  return true;
}
