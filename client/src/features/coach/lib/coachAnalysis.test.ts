import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry, SolvePhaseSplit } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { buildCoachAnalysis, COACH_MIN_PHASE_SAMPLES, COACH_MIN_VALID_SOLVES } from "./coachAnalysis";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 26, 12);
const phases = ["Cross", "F2L", "OLL", "PLL"] as const;
let id = 0;

function solve(overrides: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return {
    id: `solve-${++id}`,
    createdAt: NOW - DAY,
    elapsedMs: 10_000,
    inspectionMs: 0,
    penalty: "none",
    input: "R U R' U'",
    inputKind: "scramble",
    moves: 0,
    solution: "",
    note: "",
    tags: [],
    phaseSplits: [],
    eventId: "333",
    ...overrides,
  };
}

function session(overrides: Partial<SolveSession>): SolveSession {
  return { id: "s", name: "Normal", eventId: "333", kind: "normal", createdAt: NOW - DAY, ...overrides };
}

function splits(durations: readonly number[]): SolvePhaseSplit[] {
  let total = 0;
  return durations.map((elapsedMs, index) => {
    total += elapsedMs;
    return { phase: phases[index], markedAtMs: total, elapsedMs };
  });
}

function phaseSolves(durations: readonly number[], count = COACH_MIN_PHASE_SAMPLES) {
  return Array.from({ length: count }, () => solve({
    source: "smartcube",
    elapsedMs: durations.reduce((sum, duration) => sum + duration, 0),
    phaseSplits: splits(durations),
  }));
}

describe("buildCoachAnalysis", () => {
  it("returns honest empty data instead of a zero average or fabricated phases", () => {
    expect(buildCoachAnalysis([], [], NOW)).toEqual({
      solveCount: 0,
      validCount: 0,
      dnfCount: 0,
      plusTwoCount: 0,
      meanMs: null,
      recentMeanMs: null,
      priorMeanMs: null,
      recentValidCount: 0,
      priorValidCount: 0,
      phaseSampleCount: 0,
      phases: [],
      phaseSourceCounts: { manual: 0, smartcube: 0, other: 0 },
      phaseByMethod: [],
      recommendation: "collect",
      focusPhase: null,
    });
  });

  it("counts qualified phase sources separately while preserving the pooled recommendation", () => {
    const manual = phaseSolves([1000, 7000, 1000, 1000]).map(entry => ({ ...entry, source: "manual" as const }));
    const smart = phaseSolves([4000, 3000, 1000, 2000]);
    const legacy = { ...manual[0], id: "legacy-source", source: undefined };
    const bluetooth = { ...smart[0], id: "bluetooth-source", source: "bluetooth" as const };
    const excluded: SolveHistoryEntry[] = [
      { ...manual[0], id: "practice", sessionId: "practice:f2l" },
      { ...smart[0], id: "video", source: "video" },
      { ...smart[0], id: "plus-two", penalty: "+2" },
      { ...manual[0], id: "dnf", penalty: "DNF" },
      { ...manual[0], id: "partial", source: undefined, phaseSplits: manual[0].phaseSplits.slice(0, 3) },
      { ...smart[0], id: "other-event", eventId: "333oh" },
      { ...manual[0], id: "future", createdAt: NOW + 1 },
      { ...manual[0], id: "old", createdAt: NOW - 30 * DAY - 1 },
    ];
    const entries = [...manual, ...smart, legacy, bluetooth, ...excluded];
    const result = buildCoachAnalysis(entries, [], NOW);
    expect(result.phaseSampleCount).toBe(12);
    expect(result.phaseSourceCounts).toEqual({ manual: 5, smartcube: 5, other: 2 });
    expect(Object.values(result.phaseSourceCounts).reduce((sum, count) => sum + count, 0)).toBe(result.phaseSampleCount);
    expect(result.phases[0]).toMatchObject({ phase: "Cross", meanMs: 2500, share: 0.25 });
    expect(result.recommendation).toBe("cross");
    expect(result.phaseByMethod).toEqual([
      { method: "manual", count: 5, phases: [
        { phase: "Cross", meanMs: 1000, share: 0.1 }, { phase: "F2L", meanMs: 7000, share: 0.7 },
        { phase: "OLL", meanMs: 1000, share: 0.1 }, { phase: "PLL", meanMs: 1000, share: 0.1 },
      ] },
      { method: "smartcube", count: 5, phases: [
        { phase: "Cross", meanMs: 4000, share: 0.4 }, { phase: "F2L", meanMs: 3000, share: 0.3 },
        { phase: "OLL", meanMs: 1000, share: 0.1 }, { phase: "PLL", meanMs: 2000, share: 0.2 },
      ] },
    ]);
    const fewer = buildCoachAnalysis(entries.filter(entry => entry.id !== smart[4].id), [], NOW);
    expect(fewer.phaseSourceCounts).toEqual({ manual: 5, smartcube: 4, other: 2 });
    expect(fewer.phaseByMethod).toEqual([result.phaseByMethod[0]]);
    // Legacy/Bluetooth alone still contribute to the original overall view,
    // but their coherent splits cannot establish a known method.
    const unclear = buildCoachAnalysis(Array.from({ length: 6 }, (_, i) => ({ ...legacy, id: "unclear" + i, source: i % 2 ? "bluetooth" as const : undefined })), [], NOW);
    expect(unclear.phaseSourceCounts).toEqual({ manual: 0, smartcube: 0, other: 6 });
    expect(unclear.phaseByMethod).toEqual([]);
    expect(unclear.recommendation).toBe("f2l");
  });

  it("uses effective +2 times, excludes DNF from means, and compares disjoint 7-day windows", () => {
    const result = buildCoachAnalysis([
      solve({ createdAt: NOW, elapsedMs: 8_000, penalty: "+2" }),
      solve({ createdAt: NOW - 7 * DAY, elapsedMs: 14_000 }),
      solve({ createdAt: NOW - 7 * DAY - 1, elapsedMs: 18_000, penalty: "+2" }),
      solve({ createdAt: NOW - 14 * DAY, elapsedMs: 16_000 }),
      solve({ createdAt: NOW - 13 * DAY, elapsedMs: 2_000, penalty: "DNF" }),
      solve({ createdAt: NOW - 30 * DAY, elapsedMs: 10_000 }),
      solve({ createdAt: NOW - 30 * DAY - 1 }),
      solve({ createdAt: NOW + 1 }),
    ], [], NOW);
    expect(result).toMatchObject({
      solveCount: 6,
      validCount: 5,
      dnfCount: 1,
      plusTwoCount: 2,
      meanMs: 14_000,
      recentValidCount: 2,
      priorValidCount: 2,
      recentMeanMs: 12_000,
      priorMeanMs: 18_000,
      recommendation: "measure",
      focusPhase: null,
    });
  });

  it("does not manufacture a trend when only stale and recent data or DNF are present", () => {
    const result = buildCoachAnalysis([
      solve({ createdAt: NOW - 20 * DAY, elapsedMs: 18_000 }),
      solve({ elapsedMs: 11_000 }),
      solve({ createdAt: NOW - 8 * DAY, penalty: "DNF" }),
    ], [], NOW);
    expect(result).toMatchObject({
      meanMs: 14_500,
      recentMeanMs: 11_000,
      recentValidCount: 1,
      priorMeanMs: null,
      priorValidCount: 0,
      recommendation: "collect",
    });
  });

  it("filters practice (including deleted/unknown sessions), non-333, invalid and deleted records", () => {
    const normal = solve({ sessionId: "normal", elapsedMs: 12_000, tags: ["OLL-01"] });
    const legacy = solve({ eventId: undefined, elapsedMs: 10_000 });
    const duplicate = solve({ id: "deleted-duplicate" });
    const result = buildCoachAnalysis([
      normal,
      legacy,
      normal,
      duplicate,
      solve({ id: duplicate.id, deletedAt: NOW }),
      solve({ deletedAt: 0 }),
      solve({ sessionId: "practice-live" }),
      solve({ sessionId: "practice-deleted" }),
      solve({ sessionId: "practice:unassigned" }),
      solve({ sessionId: "missing", tags: ["F2L-02-FL"] }),
      solve({ tags: ["OLL-21"] }),
      solve({ tags: ["ZBLLPi-010"] }),
      solve({ tags: ["COLL-Pi-2"] }),
      solve({ tags: ["1LLL-01-005"] }),
      solve({ eventId: "333oh" }),
      solve({ eventId: "333bf" }),
      solve({ eventId: "333fm" }),
      solve({ eventId: "222" }),
      solve({ eventId: "invalid" as SolveHistoryEntry["eventId"] }),
      solve({ fmc: { timeUsedMs: 1_000, notes: "" } }),
      solve({ multiBlind: { attempted: 2, solved: 2 } }),
      solve({ inputKind: "state" }),
      solve({ source: "video" }),
      solve({ penalty: "invalid" as SolveHistoryEntry["penalty"] }),
      solve({ elapsedMs: 0 }),
      solve({ elapsedMs: -100 }),
      solve({ elapsedMs: NaN }),
      solve({ elapsedMs: Infinity }),
      solve({ elapsedMs: Number.MAX_VALUE }),
      solve({ createdAt: NaN }),
      solve({ id: "" }),
    ], [
      session({ id: "normal" }),
      session({ id: "practice-live", kind: "practice" }),
      session({ id: "practice-deleted", kind: "practice", deletedAt: NOW }),
    ], NOW);
    expect(result).toMatchObject({ solveCount: 2, validCount: 2, meanMs: 11_000, dnfCount: 0, plusTwoCount: 0 });
  });

  it("counts genuine zero-time DNF in the penalty cohort, but not valid time or phase evidence", () => {
    const dnf = solve({ elapsedMs: 0, inspectionMs: 0, penalty: "DNF" });
    const deleted = solve({ elapsedMs: 0, penalty: "DNF" });
    const result = buildCoachAnalysis([
      ...Array.from({ length: 8 }, () => solve()),
      dnf, { ...dnf },
      solve({ elapsedMs: 0, inspectionMs: 18000, penalty: "DNF" }),
      deleted, { ...deleted, deletedAt: 0 },
      solve({ elapsedMs: 0 }), solve({ elapsedMs: 0, penalty: "+2" }),
      solve({ elapsedMs: -1, penalty: "DNF" }),
      solve({ elapsedMs: Infinity, penalty: "DNF" }),
      solve({ elapsedMs: 0, penalty: "DNF", sessionId: "practice:oll" }),
    ], [], NOW);
    expect(result).toMatchObject({
      solveCount: 10, validCount: 8, dnfCount: 2, plusTwoCount: 0,
      meanMs: 10000, phaseSampleCount: 0, recommendation: "penalty",
    });
  });

  it("retains ordinary manual and Bluetooth time records without claiming phase analysis", () => {
    const entries = Array.from({ length: COACH_MIN_VALID_SOLVES }, (_, index) =>
      solve({ source: index % 2 ? "bluetooth" : "manual" }));
    expect(buildCoachAnalysis(entries, [], NOW)).toMatchObject({
      solveCount: COACH_MIN_VALID_SOLVES,
      phaseSampleCount: 0,
      recommendation: "measure",
      focusPhase: null,
    });
  });

  it("prioritizes penalty evidence with at least ten attempts and a 20% penalty rate, even without splits", () => {
    const clean = () => solve({ source: "manual" });
    const penaltyTwo = () => solve({ penalty: "+2" });
    const dnf = () => solve({ penalty: "DNF" });
    // 10 total, exactly two penalties. +2 remains a valid time; DNF does not.
    const threshold = buildCoachAnalysis([...Array.from({ length: 8 }, clean), penaltyTwo(), dnf()], [], NOW);
    expect(threshold).toMatchObject({ recommendation: "penalty", focusPhase: null, solveCount: 10, validCount: 9, plusTwoCount: 1, dnfCount: 1, phaseSampleCount: 0 });
    // Nine attempts or only one penalty are insufficient evidence.
    expect(buildCoachAnalysis([...Array.from({ length: 7 }, clean), penaltyTwo(), dnf()], [], NOW).recommendation).toBe("measure");
    expect(buildCoachAnalysis([...Array.from({ length: 9 }, clean), dnf()], [], NOW).recommendation).toBe("measure");
    // Even if many attempts are DNF, too few valid solves means first collect data.
    expect(buildCoachAnalysis([...Array.from({ length: 4 }, clean), ...Array.from({ length: 6 }, dnf)], [], NOW).recommendation).toBe("collect");
  });

  it("prioritizes frequent penalties over a phase hypothesis without assigning a focus phase", () => {
    const entries = [
      ...phaseSolves([2_500, 4_500, 1_300, 1_700], 8),
      solve({ penalty: "+2" }),
      solve({ penalty: "DNF" }),
    ];
    expect(buildCoachAnalysis(entries, [], NOW)).toMatchObject({
      recommendation: "penalty",
      focusPhase: null,
      phaseSampleCount: 8,
    });
  });

  it("requires five measured comparable no-penalty solves before recommending a phase", () => {
    const entries = phaseSolves([2_500, 4_500, 1_300, 1_700], COACH_MIN_PHASE_SAMPLES - 1);
    const result = buildCoachAnalysis([
      ...entries,
      solve({ penalty: "+2", phaseSplits: splits([2_500, 4_500, 1_300, 1_700]) }),
      solve({ penalty: "DNF", phaseSplits: splits([2_500, 4_500, 1_300, 1_700]) }),
      solve({ source: "video", phaseSplits: splits([5_000, 2_000, 2_000, 1_000]) }),
      solve({ phaseSplits: [] }),
    ], [], NOW);
    expect(result).toMatchObject({
      solveCount: COACH_MIN_PHASE_SAMPLES + 2,
      validCount: COACH_MIN_PHASE_SAMPLES + 1,
      phaseSampleCount: COACH_MIN_PHASE_SAMPLES - 1,
      recommendation: "measure",
      focusPhase: null,
    });
  });

  it("accepts coherent historical manual splits and Smart Cube measurements", () => {
    const entries = [
      ...phaseSolves([2_500, 4_500, 1_300, 1_700], COACH_MIN_PHASE_SAMPLES - 1),
      solve({ source: "manual", elapsedMs: 10_100, phaseSplits: splits([2_500, 4_500, 1_300, 1_700]) }),
    ];
    const result = buildCoachAnalysis(entries, [], NOW);
    expect(result.phaseSampleCount).toBe(COACH_MIN_PHASE_SAMPLES);
    expect(result.phases).toEqual([
      { phase: "Cross", meanMs: 2_500, share: 0.25 },
      { phase: "F2L", meanMs: 4_500, share: 0.45 },
      { phase: "OLL", meanMs: 1_300, share: 0.13 },
      { phase: "PLL", meanMs: 1_700, share: 0.17 },
    ]);
    // F2L has the largest raw time, but Cross is disproportionate to the reference.
    expect(result).toMatchObject({ recommendation: "cross", focusPhase: "Cross" });
  });

  it.each([
    [[800, 7_000, 1_000, 1_200], "f2l", "F2L"],
    [[1_000, 4_800, 3_000, 1_200], "oll", "OLL"],
    [[1_000, 4_000, 1_000, 4_000], "pll", "PLL"],
    [[1_200, 5_000, 1_600, 2_200], "consistency", null],
  ] as const)("uses ratio evidence for %j rather than the longest phase", (durations, recommendation, focusPhase) => {
    const result = buildCoachAnalysis(phaseSolves(durations), [], NOW);
    expect(result).toMatchObject({ recommendation, focusPhase, phaseSampleCount: COACH_MIN_PHASE_SAMPLES });
    expect(result.phases.reduce((sum, phase) => sum + phase.share, 0)).toBeCloseTo(1);
  });

  it("does not treat malformed or partial phase timestamps, missing measures or skips as evidence", () => {
    const good = () => splits([1_200, 5_000, 1_600, 2_200]);
    const duplicate = good(); duplicate[2] = { ...duplicate[2], phase: "F2L" };
    const nonFinite = good(); nonFinite[0] = { ...nonFinite[0], markedAtMs: NaN };
    const negative = good(); negative[1] = { ...negative[1], elapsedMs: -500 };
    const inconsistent = good(); inconsistent[1] = { ...inconsistent[1], elapsedMs: 400 };
    const entries = [
      solve({ phaseSplits: good().slice(0, 3) }),
      solve({ phaseSplits: good().reverse() }),
      solve({ phaseSplits: duplicate }),
      solve({ phaseSplits: nonFinite }),
      solve({ phaseSplits: negative }),
      solve({ phaseSplits: inconsistent }),
      solve({ phaseSplits: splits([1_200, 6_600, 0, 2_200]) }),
      solve({ phaseSplits: splits([1_200, 4_000, 1_600, 2_200]) }),
      solve({ elapsedMs: 9_000, phaseSplits: good() }),
      solve({ solution: "R U", moveTimes: [0, 9_000], phaseSplits: [] }),
    ];
    const result = buildCoachAnalysis(entries, [], NOW);
    expect(result).toMatchObject({
      solveCount: entries.length,
      phaseSampleCount: 0,
      phases: [],
      phaseSourceCounts: { manual: 0, smartcube: 0, other: 0 },
      phaseByMethod: [],
      recommendation: "measure",
      focusPhase: null,
    });
  });

  it("remains deterministic without mutating inputs", () => {
    const entries = phaseSolves([2_500, 4_500, 1_300, 1_700]);
    const sessions = [session({ id: "normal" })];
    const before = JSON.stringify([entries, sessions]);
    const first = buildCoachAnalysis(entries, sessions, NOW);
    const second = buildCoachAnalysis([...entries].reverse(), sessions, NOW);
    expect(first).toEqual(second);
    expect(JSON.stringify([entries, sessions])).toBe(before);
  });
});
