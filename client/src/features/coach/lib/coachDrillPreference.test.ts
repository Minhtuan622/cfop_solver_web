// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { coachDrillStorageKey, readCoachDrill, writeCoachDrill } from "./coachDrillPreference";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("local Coach cycle preference", () => {
  it("stores only a cycle for the current local history owner and cannot write through a stale key", () => {
    const guestKey = coachDrillStorageKey();
    const guest = { phase: "oll" as const, startedAt: Date.now() - 1000, remeasureAt: null };
    expect(writeCoachDrill(guestKey, guest)).toBe(true);
    expect(readCoachDrill()).toEqual(guest);
    localStorage.setItem(ACCOUNT_OWNER_KEY, "7");
    const accountKey = coachDrillStorageKey();
    expect(readCoachDrill()).toBeNull();
    expect(readCoachDrill(guestKey)).toBeNull();
    expect(writeCoachDrill(guestKey, null)).toBe(false);
    expect(writeCoachDrill(accountKey, { ...guest, phase: "pll" })).toBe(true);
    localStorage.setItem(ACCOUNT_OWNER_KEY, "8");
    expect(readCoachDrill()).toBeNull();
    localStorage.setItem(ACCOUNT_OWNER_KEY, "7");
    expect(readCoachDrill()?.phase).toBe("pll");
    expect(writeCoachDrill(accountKey, null)).toBe(true);
    expect(readCoachDrill()).toBeNull();
    localStorage.removeItem(ACCOUNT_OWNER_KEY);
    expect(readCoachDrill()).toEqual(guest);
  });

  it("rejects invalid chronology and reports denied persistent writes", () => {
    const key = coachDrillStorageKey();
    expect(writeCoachDrill(key, { phase: "f2l", startedAt: Date.now() + 1_000, remeasureAt: null })).toBe(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    expect(writeCoachDrill(key, { phase: "f2l", startedAt: Date.now() - 1_000, remeasureAt: null })).toBe(false);
    expect(readCoachDrill()).toBeNull();
  });
});
