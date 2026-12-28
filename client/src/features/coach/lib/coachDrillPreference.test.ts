// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { coachDrillStorageKey, readCoachDrill, writeCoachDrill, writeCoachDrillIfCurrent } from "./coachDrillPreference";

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

  it("rejects stale cycle content and unreadable/malformed records before an action write", () => {
    const key=coachDrillStorageKey();
    const old={phase:"f2l" as const,startedAt:Date.now()-10000,remeasureAt:null};
    const fresh={phase:"oll" as const,startedAt:Date.now()-5000,remeasureAt:null};
    expect(writeCoachDrill(key,old)).toBe(true);
    expect(writeCoachDrill(key,fresh)).toBe(true);
    expect(writeCoachDrillIfCurrent(key,old,{...old,remeasureAt:Date.now()})).toBe(false);
    expect(writeCoachDrillIfCurrent(key,old,null)).toBe(false);
    expect(readCoachDrill(key)).toEqual(fresh);
    expect(writeCoachDrillIfCurrent(key,fresh,{...fresh,remeasureAt:Date.now()})).toBe(true);
    const raw=localStorage.getItem(key);
    const original=Storage.prototype.getItem;
    const read=vi.spyOn(Storage.prototype,"getItem").mockImplementation(function(this:Storage,name:string){
      if(name===key) throw new Error("transient read failure");
      return original.call(this,name);
    });
    expect(writeCoachDrillIfCurrent(key,null,old)).toBe(false);
    read.mockRestore();
    expect(localStorage.getItem(key)).toBe(raw);
    localStorage.setItem(key,"{malformed");
    expect(writeCoachDrillIfCurrent(key,null,old)).toBe(false);
    expect(localStorage.getItem(key)).toBe("{malformed");
  });

  it("rejects invalid chronology and reports denied persistent writes", () => {
    const key = coachDrillStorageKey();
    expect(writeCoachDrill(key, { phase: "f2l", startedAt: Date.now() + 1_000, remeasureAt: null })).toBe(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    expect(writeCoachDrill(key, { phase: "f2l", startedAt: Date.now() - 1_000, remeasureAt: null })).toBe(false);
    expect(readCoachDrill()).toBeNull();
  });
});
