import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { clearCrossPractice, crossPracticeKey, normalizeCrossPractice, readCrossPractice, saveCrossPractice, summarizeCrossPractice, type CrossPracticeAttempt } from "./coachCrossPractice";

const NOW = 1_800_000_000_000;
const entry = (id: string, elapsedMs = 1000, outcome: CrossPracticeAttempt["outcome"] = "correct"): CrossPracticeAttempt => ({ id, createdAt: NOW - 10, elapsedMs, outcome });
beforeEach(() => { localStorage.clear(); vi.spyOn(Date, "now").mockReturnValue(NOW); });
afterEach(() => vi.restoreAllMocks());

describe("Cross-only local evidence", () => {
  it("keeps a bounded newest self-confirmed log and drops invalid/duplicate attempts", () => {
    const items = Array.from({ length: 35 }, (_, i) => ({ ...entry(String(i)), createdAt: NOW - i }));
    expect(normalizeCrossPractice([...items, entry("bad", 0), entry("too-long", 600001), {...entry("future"), createdAt: NOW + 1}], NOW)).toEqual(items.slice(0, 30));
    expect(normalizeCrossPractice([entry("a"), entry("a")])).toHaveLength(1);
  });
  it("does not report saving an attempt that is older than the retained log", () => {
    const key = crossPracticeKey();
    for (let i = 0; i < 30; i++) expect(saveCrossPractice(key, {...entry(String(i)), createdAt: NOW - i})).not.toBeNull();
    expect(saveCrossPractice(key, {...entry("discarded"), createdAt: NOW - 100})).toBeNull();
    expect(readCrossPractice(key)).toHaveLength(30);
  });
  it("does not count DNF in the median and waits for five correct attempts", () => {
    const items = [entry("1", 100), entry("2", 200), entry("3", 500), entry("4", 900), entry("dnf", 1, "DNF")];
    expect(summarizeCrossPractice(items)).toEqual({ attempts: 5, correct: 4, dnf: 1, medianMs: null });
    expect(summarizeCrossPractice([...items, entry("5", 300)]).medianMs).toBe(300);
  });
  it("scopes all reads, writes and clears to the active owner; storage failures do not report success", () => {
    const guest = crossPracticeKey();
    expect(saveCrossPractice(guest, entry("guest"))).toHaveLength(1);
    localStorage.setItem(ACCOUNT_OWNER_KEY, "42");
    const owner = crossPracticeKey();
    expect(readCrossPractice(guest)).toEqual([]);
    expect(saveCrossPractice(guest, entry("wrong"))).toBeNull();
    expect(clearCrossPractice(guest)).toBe(false);
    expect(saveCrossPractice(owner, entry("owner"))).toHaveLength(1);
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => { throw new Error("quota"); });
    expect(saveCrossPractice(owner, entry("failed"))).toBeNull();
    expect(readCrossPractice(owner)).toEqual([entry("owner")]);
    vi.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => { throw new Error("read blocked"); });
    expect(saveCrossPractice(owner, entry("read-failed"))).toBeNull();
    expect(readCrossPractice(owner)).toEqual([entry("owner")]);
    expect(clearCrossPractice(owner)).toBe(true);
    localStorage.removeItem(ACCOUNT_OWNER_KEY);
    expect(readCrossPractice(guest)).toEqual([entry("guest")]);
  });
});
