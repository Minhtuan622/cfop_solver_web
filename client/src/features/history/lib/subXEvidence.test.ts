import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { importSolveHistory, readSolveHistory, updateSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { statsScope } from "./statsScope";
import { defaultSubXTarget, subXStats } from "./subX";
const NOW = new Date(2026, 11, 27, 12).getTime();
const attempt = (id: string, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id, createdAt: NOW - 1000, elapsedMs: 12000, inspectionMs: 0, input: "R U",
  inputKind: "scramble", eventId: "333", source: "manual", penalty: "none",
  moves: 0, solution: "", note: "", tags: [], phaseSplits: [], ...patch,
});
const scoped = (entries: SolveHistoryEntry[]) => statsScope(entries)?.entries ?? entries;
beforeEach(() => { localStorage.clear(); vi.spyOn(Date, "now").mockReturnValue(NOW); });
afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
describe("observed History Sub-X evidence", () => {
  it("uses persisted eligible timed rows and retains real failed attempts", () => {
    importSolveHistory({ entries: [
      attempt("valid"), attempt("plus2", { elapsedMs: 10000, penalty: "+2" }),
      attempt("zero-dnf", { elapsedMs: 0, penalty: "DNF" }),
      attempt("elapsed-dnf", { penalty: "DNF" }),
      { ...attempt("bad"), elapsedMs: "invalid" },
      attempt("future", { elapsedMs: 1000, createdAt: NOW + 1 }),
      attempt("legacy", { eventId: undefined, elapsedMs: 14000 }),
    ] });
    const entries = scoped(readSolveHistory());
    expect(entries.find(row => row.id === "bad")?.elapsedMs).toBe(0);
    const before = localStorage.getItem("cfop-solve-history-v1");
    expect.soft(defaultSubXTarget(entries)).toBe(12);
    expect.soft(subXStats(entries, 13)).toMatchObject({ recent: { under: 2, total: 5 }, allUnder: 2 });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
  });
  it("rejects scored/mixed scopes even with a saved target", () => {
    for (const entries of [
      [attempt("fmc", { eventId: "333fm", elapsedMs: 25000, moves: 25, fmc: { timeUsedMs: 300000, notes: "" } })],
      [attempt("legacy-fmc", { eventId: "333fm" })],
      [attempt("mbld", { eventId: "333mbf", multiBlind: { attempted: 2, solved: 2 } })],
      [attempt("timed"), attempt("other", { eventId: "222" })],
    ]) {
      expect.soft(defaultSubXTarget(entries)).toBeNull();
      expect.soft(subXStats(entries, 30)).toBeNull();
    }
  });
  it("deduplicates before windows and retains strict boundary and DNF misses", () => {
    const live = attempt("live", { elapsedMs: 13000, createdAt: NOW });
    const removed = attempt("removed", { elapsedMs: 1000 });
    const entries = [live, live, removed, { ...removed, deletedAt: 0 },
      attempt("zero-plus", { elapsedMs: 0, penalty: "+2" }), attempt("invalid", { elapsedMs: Infinity }),
      attempt("dnf", { elapsedMs: 0, penalty: "DNF" }), attempt("plus", { elapsedMs: 10999, penalty: "+2" }),
    ];
    expect(subXStats(entries, 13)).toMatchObject({ recent: { under: 1, total: 3 }, allUnder: 1 });
    expect(subXStats([], 13)).toMatchObject({ recent: { under: 0, total: 0 } });
  });
  it("derives the default target from the same latest 100 attempts rather than borrowing older valid solves", () => {
    const recent = Array.from({ length: 100 }, (_, i) => attempt(`recent-${i}`, {
      createdAt: NOW - 1000 - i,
      elapsedMs: i === 0 ? 17000 : 0,
      penalty: i === 0 ? "+2" : "DNF",
    }));
    const older = Array.from({ length: 99 }, (_, i) => attempt(`older-${i}`, {
      createdAt: NOW - 2000 - i, elapsedMs: 10000,
    }));
    importSolveHistory({ entries: [...older, ...recent] });
    const entries = scoped(readSolveHistory());
    const before = localStorage.getItem("cfop-solve-history-v1");
    expect(entries).toHaveLength(199);
    expect.soft(defaultSubXTarget(entries)).toBe(19);
    expect.soft(subXStats(entries, 20)).toMatchObject({ recent: { under: 1, total: 100 }, previous: { under: 99, total: 99 }, allUnder: 100 });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
    updateSolveHistory("recent-0", { elapsedMs: 0, penalty: "DNF" });
    const allRecentDnf = scoped(readSolveHistory());
    const postEdit = localStorage.getItem("cfop-solve-history-v1");
    expect(defaultSubXTarget(allRecentDnf)).toBeNull();
    expect(subXStats(allRecentDnf, 20)).toMatchObject({ recent: { under: 0, total: 100 }, previous: { under: 99, total: 99 } });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(postEdit);
  });
});
