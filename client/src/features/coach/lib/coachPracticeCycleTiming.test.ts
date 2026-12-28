import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { F2L_4WAY_CASES } from "@/features/cfop/lib/cfopCatalogData";
import { drawPractice } from "@/features/timer/lib/practiceScrambles";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { readStoredSessions, restoreSessions } from "@/lib/solveSessions";
import { buildCoachDrillProgress, countCoachExactCasePractice } from "./coachDrillCycle";
import { coachDrillStorageKey, readCoachDrill, writeCoachDrill } from "./coachDrillPreference";

const START = Date.UTC(2026, 11, 27);
const NOW = START + 60000;
const draw = drawPractice("f2l", F2L_4WAY_CASES, { exactId: "F2L-01", random: () => 0 });
function practice(id: string, createdAt: number, elapsedMs: number): SolveHistoryEntry {
  return {
    id, createdAt, elapsedMs, inspectionMs: 0, input: draw.scramble, inputKind: "scramble",
    eventId: "333", source: "manual", penalty: "none", moves: 0, solution: "", note: "",
    tags: [draw.caseId], phaseSplits: [], sessionId: "practice:f2l",
  };
}

beforeEach(() => { localStorage.clear(); vi.spyOn(Date, "now").mockReturnValue(NOW); });
afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe("Coach practice-cycle whole-attempt timing", () => {
  it("keeps zero-time DNF attempts in scope without treating them as completed practice", () => {
    const cycle = { phase: "f2l" as const, startedAt: START, remeasureAt: START + 30000 };
    const entries = [
      ...Array.from({ length: 9 }, (_, i) => practice(`valid-${i}`, START + 20000 + i, 2000)),
      { ...practice("zero-dnf", START + 2000, 0), penalty: "DNF" as const },
      { ...practice("at-start", START, 0), penalty: "DNF" as const },
      { ...practice("after-end", START + 31000, 0), penalty: "DNF" as const },
      { ...practice("zero-plus2", START + 2000, 0), penalty: "+2" as const },
      practice("zero-none", START + 2000, 0),
      { ...practice("negative", START + 2000, -1), penalty: "DNF" as const },
      { ...practice("bad-tag", START + 2000, 0), penalty: "DNF" as const, tags: ["OLL-01"] },
      { ...practice("wrong-session", START + 2000, 0), penalty: "DNF" as const, sessionId: undefined },
      { ...practice("after-measurement", START + 50000, 10000), sessionId: undefined, input: "R U", tags: [] },
    ];
    expect(buildCoachDrillProgress(entries, [], cycle, NOW)).toMatchObject({
      practiceAttempts: 10, practiceValid: 9, afterValid: 0, phaseComparison: null,
    });
    // Rolling exact-case history includes the at-start and post-cycle saved
    // DNFs, but never treats any of them as a valid result.
    expect(countCoachExactCasePractice(entries, [], "f2l", draw.caseId, NOW)).toEqual({ attempts: 12, valid: 9 });
  });

  it("cannot unlock a new drill cycle from saved cases that began before or exactly when the cycle started", () => {
    const key = coachDrillStorageKey();
    expect(writeCoachDrill(key, { phase: "f2l", startedAt: START, remeasureAt: START + 30000 })).toBe(true);
    const cycle = readCoachDrill(key)!;
    const sessions = [{ id: "practice:f2l", eventId: "333", name: "Practice", kind: "practice", createdAt: START - 10000 }];
    const stale = Array.from({ length: 10 }, (_, i) => practice(`old-${i}`, START + 1000, 8000));
    const exactStart = practice("exact-start", START + 2000, 2000);
    const normal = { ...practice("normal", START + 50000, 10000), sessionId: undefined, input: "R U", tags: [] };
    const partial = [...stale, exactStart, normal];
    // Same restored-record and persisted-cycle inputs as the Coach card reads.
    importSolveHistory({ entries: partial, sessions });
    restoreSessions(sessions);
    const history = readSolveHistory();
    const metadata = readStoredSessions();
    expect(buildCoachDrillProgress(history, metadata, cycle, NOW)).toMatchObject({
      practiceAttempts: 0, practiceValid: 0, afterValid: 0, phaseComparison: null,
    });
    // Rolling saved-case history is not a claim that the active cycle was completed.
    expect(countCoachExactCasePractice(history, metadata, "f2l", draw.caseId, NOW)).toEqual({ attempts: 11, valid: 11 });
    const genuine = [
      ...Array.from({ length: 9 }, (_, i) => practice(`new-${i}`, START + 20000 + i, 2000)),
      // +2 affects effective time, not the elapsed practice duration.
      { ...practice("plus2", START + 3000, 2000), penalty: "+2" as const },
      { ...practice("dnf-after", START + 4000, 2000), penalty: "DNF" as const },
      { ...practice("dnf-straddling", START + 1000, 2000), penalty: "DNF" as const },
    ];
    importSolveHistory({ entries: [...partial, ...genuine], sessions });
    const complete = readSolveHistory();
    const before = localStorage.getItem("cfop-solve-history-v1");
    expect(buildCoachDrillProgress(complete, metadata, cycle, NOW)).toMatchObject({
      practiceAttempts: 11, practiceValid: 10, afterValid: 1,
    });
    expect(countCoachExactCasePractice(complete, metadata, "f2l", draw.caseId, NOW)).toEqual({ attempts: 23, valid: 21 });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
  });
});
