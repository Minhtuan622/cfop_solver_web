import { readStoredValue, removeStoredValue, writeStoredValue } from "@/lib/browserStorage";
import { COACH_GOAL_TARGETS, type CoachGoalTarget } from "./coachGoals";

/** Device preference only: never added to account sync or solve history. */
export const COACH_GOAL_KEY = "cfop-coach-goal-v1";

export function readCoachGoal(): CoachGoalTarget | null {
  const stored = readStoredValue(COACH_GOAL_KEY);
  return COACH_GOAL_TARGETS.find(target => String(target) === stored) ?? null;
}

export function writeCoachGoal(target: CoachGoalTarget | null): boolean {
  return target === null
    ? removeStoredValue(COACH_GOAL_KEY)
    : COACH_GOAL_TARGETS.includes(target) && writeStoredValue(COACH_GOAL_KEY, String(target));
}
