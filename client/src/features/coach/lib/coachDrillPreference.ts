import { readStoredJson, removeStoredValue, writeStoredValue } from "@/lib/browserStorage";
import { coachTimerOwner } from "@/lib/coachTimerLink";
import { storageBlocked } from "@/lib/storageFallback";
import { signalCoachPlanChanged } from "./coachPlanSignal";
import { parseCoachDrillCycle, type CoachDrillCycle } from "./coachDrillCycle";

/** No solve data, sync payload, or account changes: only timestamps and phase,
 * scoped to the owner of the current local history (including guest history). */
export function coachDrillStorageKey() {
  return `cfop-coach-drill-v1:${coachTimerOwner()}`;
}
export function readCoachDrill(key = coachDrillStorageKey()): CoachDrillCycle | null {
  return key === coachDrillStorageKey() ? parseCoachDrillCycle(readStoredJson<unknown>(key, null)) : null;
}
export function writeCoachDrill(key: string, cycle: CoachDrillCycle | null): boolean {
  if (storageBlocked || key !== coachDrillStorageKey()) return false;
  const valid = parseCoachDrillCycle(cycle);
  const saved = cycle === null ? removeStoredValue(key) : valid !== null && writeStoredValue(key, JSON.stringify(valid));
  if (saved) signalCoachPlanChanged();
  return saved;
}
