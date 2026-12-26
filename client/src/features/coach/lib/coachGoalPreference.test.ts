// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COACH_GOAL_KEY, readCoachGoal, writeCoachGoal } from "./coachGoalPreference";

beforeEach(() => localStorage.removeItem(COACH_GOAL_KEY));
afterEach(() => vi.restoreAllMocks());

describe("device-local Coach goal", () => {
  it("defaults to none, restores an exact supported choice, and lets the user clear it", () => {
    expect(readCoachGoal()).toBeNull();
    expect(writeCoachGoal(15_000)).toBe(true);
    expect(localStorage.getItem(COACH_GOAL_KEY)).toBe("15000");
    expect(readCoachGoal()).toBe(15_000);
    expect(writeCoachGoal(null)).toBe(true);
    expect(readCoachGoal()).toBeNull();
  });

  it("rejects unsupported or corrupt stored values", () => {
    for (const raw of [JSON.stringify({ target: 15_000 }), "", "12000", "NaN", " 20000", "20000.0"]) {
      localStorage.setItem(COACH_GOAL_KEY, raw);
      expect(readCoachGoal()).toBeNull();
    }
  });

  it("reports write denial rather than pretending a choice was persisted", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(writeCoachGoal(20_000)).toBe(false);
    expect(readCoachGoal()).toBeNull();
  });
});
