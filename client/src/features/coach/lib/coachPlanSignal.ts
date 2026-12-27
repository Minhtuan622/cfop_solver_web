/** A local same-tab refresh signal, not persisted and not a cloud event. */
export const COACH_PLAN_CHANGED = "cfop-coach-plan-changed";
export function signalCoachPlanChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(COACH_PLAN_CHANGED));
}
