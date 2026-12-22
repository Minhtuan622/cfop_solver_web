import { useEffect, useState } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/browserStorage";

const DAILY_GOAL_KEY = "cfop-timer-daily-goal";
const DAILY_GOAL_EVENT = "cfop-timer-daily-goal-changed";
/** 0 là tắt. */
export const DAILY_GOAL_OPTIONS = [0, 25, 50, 100, 200] as const;

export function readDailyGoal(): number {
  const value = Number(readStoredValue(DAILY_GOAL_KEY));
  return (DAILY_GOAL_OPTIONS as readonly number[]).includes(value) ? value : 0;
}

export function writeDailyGoal(goal: number) {
  writeStoredValue(DAILY_GOAL_KEY, String(goal));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(DAILY_GOAL_EVENT));
}

/** Lượt vừa lưu có đúng là lượt chạm mục tiêu hôm nay không (chỉ báo một lần, lúc vừa đủ). */
export function reachesDailyGoal(todayCountBefore: number, goal: number) {
  return goal > 0 && todayCountBefore + 1 === goal;
}

export function useDailyGoal() {
  const [goal, setGoal] = useState(readDailyGoal);
  useEffect(() => {
    const sync = () => setGoal(readDailyGoal());
    window.addEventListener(DAILY_GOAL_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(DAILY_GOAL_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return [goal, (next: number) => { writeDailyGoal(next); setGoal(next); }] as const;
}
