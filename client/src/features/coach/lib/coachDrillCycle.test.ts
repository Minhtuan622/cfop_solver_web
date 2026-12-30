import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry, SplitPhase } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { F2L_4WAY_CASES, OLL_CASES, PLL_CASES } from "@/features/cfop/lib/cfopCatalogData";
import { drawPractice } from "@/features/timer/lib/practiceScrambles";
import { buildCoachDrillProgress, parseCoachDrillCycle, type CoachDrillCycle } from "./coachDrillCycle";

const START = Date.UTC(2026, 11, 27);
const NOW = START + 60_000;
const DAY = 86_400_000;
const PHASES: SplitPhase[] = ["Cross", "F2L", "OLL", "PLL"];
let id = 0;
const oldSession: SolveSession = { id: "old-drill", name: "Luyện F2L", eventId: "333", kind: "practice", createdAt: START - DAY, deletedAt: START + 1 };
const normalSession: SolveSession = { id: "normal", name: "Regular", eventId: "333", kind: "normal", createdAt: START - DAY };
function solve(overrides: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return { id: `solve-${++id}`, createdAt: START + 1_000, elapsedMs: 10_000, inspectionMs: 0, penalty: "none",
    input: "R U", inputKind: "scramble", moves: 0, solution: "", note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual", ...overrides };
}
const f2lDraw = drawPractice("f2l", F2L_4WAY_CASES, { exactId: "F2L-01", random: () => 0 });
const practice = (overrides: Partial<SolveHistoryEntry> = {}) => solve({ createdAt: START + 4000, elapsedMs: 2000, sessionId: "practice:drill", input: f2lDraw.scramble, tags: [f2lDraw.caseId], ...overrides });
const manyPractice = (count: number) => Array.from({ length: count }, () => practice());
const cycle: CoachDrillCycle = { phase: "f2l", startedAt: START, remeasureAt: null };
const measuring: CoachDrillCycle = { ...cycle, remeasureAt: START + 10_000 };
function measured(createdAt: number, f2l: number, source: SolveHistoryEntry["source"] = "manual", overrides: Partial<SolveHistoryEntry> = {}) {
  const durations = [1_000, f2l, 1_000, 1_000];
  return solve({ createdAt, source, elapsedMs: durations.reduce((a, b) => a + b, 0), phaseSplits: durations.map((elapsedMs, i) => ({
    phase: PHASES[i], elapsedMs, markedAtMs: durations.slice(0, i + 1).reduce((a, b) => a + b, 0),
  })), ...overrides });
}

describe("recorded Coach drills", () => {
  it("an opened cycle without saved attempts has no training or measurement evidence", () => {
    expect(buildCoachDrillProgress([], [], cycle, NOW)).toMatchObject({ practiceAttempts: 0, practiceValid: 0, afterValid: 0, afterMeanMs: null, phaseComparison: null });
    expect(parseCoachDrillCycle({ ...cycle, startedAt: NOW + 1 }, NOW)).toBeNull();
    expect(parseCoachDrillCycle({ ...cycle, remeasureAt: START }, NOW)).toBeNull();
    expect(parseCoachDrillCycle({ ...cycle, remeasureAt: NOW + 1 }, NOW)).toBeNull();
    expect(parseCoachDrillCycle({ ...cycle, phase: "cross" }, NOW)).toBeNull();
  });

  it("counts only post-start matching case records with practice identity; DNF is not progress, +2 is valid", () => {
    const valid = practice();
    const deleted = practice();
    const result = buildCoachDrillProgress([
      valid, valid, practice({ penalty: "+2" }), practice({ penalty: "DNF" }), practice({ sessionId: oldSession.id }),
      deleted, { ...deleted, deletedAt: NOW },
      practice({ createdAt: START }), practice({ createdAt: START - DAY }), practice({ createdAt: NOW + 1 }),
      practice({ eventId: "333oh" }), practice({ tags: ["OLL-01"] }), practice({ tags: ["F2L-99"] }),
      practice({ tags: ["F2L-01", "PLL-Aa"] }), practice({ tags: [] }), practice({ sessionId: normalSession.id }),
      practice({ sessionId: undefined }), practice({ source: "video" }), practice({ source: undefined }),
      practice({ elapsedMs: 0 }), practice({ elapsedMs: NaN }), practice({ input: "" }), practice({ inputKind: "state" }), practice({ input: "R U" }), practice({ tags: ["F2L-02"] }),
    ], [oldSession, normalSession], cycle, NOW);
    expect(result).toMatchObject({ practiceAttempts: 4, practiceValid: 3, afterValid: 0 });
  });

  it("requires generated case evidence for every phase; ten unrelated retagged practice solves cannot unlock remeasurement", () => {
    for (const [phase, cases] of [["f2l", F2L_4WAY_CASES], ["oll", OLL_CASES], ["pll", PLL_CASES]] as const) {
      const active = { ...measuring, phase };
      const draw = drawPractice(phase, cases, { random: () => 0.6 });
      const forged = Array.from({length: 10}, () => practice({ input: "R U", tags: [draw.caseId] }));
      const post = solve({ createdAt: START + 30_000 });
      expect(buildCoachDrillProgress([...forged, post], [], active, NOW)).toMatchObject({ practiceAttempts: 0, practiceValid: 0, afterValid: 0 });
      const real = Array.from({length: 10}, (_, index) => {
        const generated = drawPractice(phase, cases, { random: () => (index % 4) / 4 });
        return practice({ input: generated.scramble, tags: [generated.caseId] });
      });
      const straddling = solve({ createdAt: active.remeasureAt! + 1000 });
      expect(buildCoachDrillProgress([...real, post, straddling], [], active, NOW)).toMatchObject({ practiceAttempts: 10, practiceValid: 10, afterValid: 1 });
    }
  });

  it("cannot use full solves that began before or exactly at the explicit remeasurement checkpoint", () => {
    const before = Array.from({ length: 5 }, () => measured(START - DAY, 7000));
    const straddling = Array.from({ length: 5 }, () => measured(START + 11000, 5000));
    const exactBoundary = measured(measuring.remeasureAt! + 8000, 5000);
    const finishedAfter = Array.from({ length: 5 }, () => measured(START + 30000, 5000));
    const earlier = [...before, ...manyPractice(10), ...straddling, exactBoundary];
    expect(buildCoachDrillProgress(earlier, [], measuring, NOW)).toMatchObject({
      practiceValid: 10, beforeValid: 5, afterValid: 0, afterMeanMs: null, phaseComparison: null,
    });
    expect(buildCoachDrillProgress([...earlier, ...finishedAfter], [], measuring, NOW)).toMatchObject({
      afterValid: 5, afterMeanMs: 8000,
      phaseComparison: { method: "manual", beforeMs: 7000, afterMs: 5000, beforeCount: 5, afterCount: 5 },
    });
  });

  it("does not count full solves from before the explicit remeasurement checkpoint or remeasurement if drill evidence is insufficient", () => {
    const beforeCheckpoint = solve({ createdAt: START + 2_000 });
    const afterCheckpoint = solve({ createdAt: START + 30_000 });
    expect(buildCoachDrillProgress([...manyPractice(9), beforeCheckpoint, afterCheckpoint], [], measuring, NOW).afterValid).toBe(0);
    expect(buildCoachDrillProgress([...manyPractice(10), beforeCheckpoint, afterCheckpoint], [], cycle, NOW).afterValid).toBe(0);
    const progress = buildCoachDrillProgress([...manyPractice(10), beforeCheckpoint, afterCheckpoint,
      practice({ createdAt: START + 11_000 }), solve({ createdAt: measuring.remeasureAt! }),
      solve({ createdAt: START + 11_000, sessionId: "practice:other", tags: ["OLL-01"] }),
      solve({ createdAt: START + 11_000, sessionId: normalSession.id, tags: ["F2L-01"] }),
      solve({ createdAt: START + 11_000, penalty: "DNF" }),
      solve({ createdAt: START + 11_000, source: "video" }),
    ], [normalSession], measuring, NOW);
    expect(progress).toMatchObject({ practiceValid: 10, afterValid: 1, afterMeanMs: null, phaseComparison: null });
  });

  it("uses only default or known normal 333 sessions for before/after measurements, not unknown metadata", () => {
    const knownDeleted: SolveSession = { ...normalSession, id: "normal-deleted", deletedAt: START };
    const wrongEvent: SolveSession = { ...normalSession, id: "other-event", eventId: "333oh" };
    const mismatchedPractice: SolveSession = { ...oldSession, id: "practice:oh", eventId: "333oh" };
    const conflictingPractice: SolveSession = { ...normalSession, id: "practice:normal" };
    const sessions = [normalSession, knownDeleted, wrongEvent, mismatchedPractice, conflictingPractice];
    const basedOn = (createdAt: number) => [
      solve({ createdAt }),
      solve({ createdAt, sessionId: "default" }),
      solve({ createdAt, sessionId: normalSession.id }),
      solve({ createdAt, sessionId: knownDeleted.id }),
      solve({ createdAt, sessionId: "unknown-normal" }),
      solve({ createdAt, sessionId: wrongEvent.id }),
    ];
    const result = buildCoachDrillProgress([
      ...basedOn(START - DAY), ...manyPractice(10),
      practice({ sessionId: mismatchedPractice.id }), practice({ sessionId: conflictingPractice.id }),
      ...basedOn(START + 30_000),
    ], sessions, measuring, NOW);
    expect(result).toMatchObject({ practiceValid: 10, beforeValid: 4, afterValid: 4, beforeMeanMs: null, afterMeanMs: null });
    const knownFifth = solve({ createdAt: START + 31_000, sessionId: normalSession.id });
    expect(buildCoachDrillProgress([...manyPractice(10), ...basedOn(START + 30_000), knownFifth], sessions, measuring, NOW)).toMatchObject({ afterValid: 5, afterMeanMs: 10_000 });
  });

  it("shows only adequate total means and compares phase times within the same measurement method", () => {
    const before = Array.from({ length: 5 }, () => measured(START - DAY, 7_000));
    const after = Array.from({ length: 5 }, () => measured(START + 30_000, 5_000));
    const evidence = buildCoachDrillProgress([...before, ...manyPractice(10), ...after], [], measuring, NOW);
    expect(evidence).toMatchObject({
      practiceValid: 10, beforeValid: 5, afterValid: 5, beforeMeanMs: 10_000, afterMeanMs: 8_000,
      phaseComparison: { method: "manual", beforeMs: 7_000, afterMs: 5_000, beforeCount: 5, afterCount: 5 },
    });
    const mixed = buildCoachDrillProgress([...before, ...manyPractice(10), ...after.map(entry => ({ ...entry, source: "smartcube" as const }))], [], measuring, NOW);
    expect(mixed).toMatchObject({ beforeMeanMs: 10_000, afterMeanMs: 8_000, beforePhaseCount: 5, afterPhaseCount: 5, phaseComparison: null });
    const insufficient = buildCoachDrillProgress([...before.slice(0, 4), ...manyPractice(10), ...after], [], measuring, NOW);
    expect(insufficient).toMatchObject({ beforeMeanMs: null, afterMeanMs: 8_000, phaseComparison: null });
    const penalized = buildCoachDrillProgress([...before, ...manyPractice(10), ...after.slice(0, 4), { ...after[4], penalty: "+2" }], [], measuring, NOW);
    expect(penalized).toMatchObject({ afterMeanMs: 8_400, afterPhaseCount: 4, phaseComparison: null });
  });

  it("retains separate adequate phase comparisons even if the methods disagree", () => {
    const before = [
      ...Array.from({ length: 5 }, () => measured(START - DAY, 7000, "manual")),
      ...Array.from({ length: 5 }, () => measured(START - DAY, 4000, "smartcube")),
    ];
    const after = [
      ...Array.from({ length: 5 }, () => measured(START + 30000, 5000, "manual")),
      ...Array.from({ length: 5 }, () => measured(START + 30000, 6000, "smartcube")),
    ];
    const practice = manyPractice(10);
    const result = buildCoachDrillProgress([...before, ...practice, ...after], [], measuring, NOW);
    expect(result.phaseComparisons).toEqual([
      { method: "manual", beforeMs: 7000, afterMs: 5000, beforeCount: 5, afterCount: 5 },
      { method: "smartcube", beforeMs: 4000, afterMs: 6000, beforeCount: 5, afterCount: 5 },
    ]);
    expect(result.phaseComparison).toEqual(result.phaseComparisons[0]);
    // +2 and DNF remain excluded from phase samples even when a separate
    // method already has enough evidence and the recorded total is positive.
    for (const penalty of ["+2", "DNF"] as const) {
      const penalized = { ...after[9], penalty };
      expect(buildCoachDrillProgress([...before, ...practice, ...after.slice(0, 9), penalized], [], measuring, NOW).phaseComparisons)
        .toEqual([result.phaseComparisons[0]]);
    }
    expect(buildCoachDrillProgress([...before, ...practice.slice(0, 9), ...after], [], measuring, NOW).phaseComparisons).toEqual([]);
  });

  it("discards invalid phase evidence and old baseline records rather than claiming progress", () => {
    const old = Array.from({ length: 5 }, () => measured(START - 8 * DAY, 7_000));
    const after = Array.from({ length: 5 }, () => measured(START + 30_000, 5_000, "manual", { phaseSplits: [] }));
    expect(buildCoachDrillProgress([...old, ...manyPractice(10), ...after], [], measuring, NOW)).toMatchObject({
      beforeValid: 0, beforeMeanMs: null, afterValid: 5, afterMeanMs: 8_000, phaseComparison: null,
    });
  });
});
