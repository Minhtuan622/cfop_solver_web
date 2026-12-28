import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { loadPracticeCases, PRACTICE_KINDS, practiceTag } from "@/features/timer/lib/practiceScrambles";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { ao5EstimateSessions, nextAo5Estimate } from "./nextAo5Estimate";

const NOW = Date.UTC(2026, 0, 10, 0, 2);
const DAY = 86_400_000;
let sequence = 0;
const solve = (overrides: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id: `solve-${++sequence}`, createdAt: NOW - sequence * 1000,
  eventId: "333", elapsedMs: 15_000, penalty: "none",
  inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0,
  solution: "", note: "", tags: [], phaseSplits: [], source: "manual",
  ...overrides,
});
const session = (overrides: Partial<SolveSession> = {}): SolveSession => ({
  id: "regular", name: "Regular", kind: "normal", eventId: "333", createdAt: NOW - DAY, ...overrides,
});
const estimate = (entries: SolveHistoryEntry[], sessions: SolveSession[] = [], sessionId = DEFAULT_SESSION_ID) =>
  nextAo5Estimate(entries, sessions, sessionId, NOW);
const fixed = (ms: number) => Array.from({ length: 4 }, () => solve({ elapsedMs: ms }));
const attempts = (count: number, overrides: Partial<SolveHistoryEntry> = {}) =>
  Array.from({ length: count }, () => solve(overrides));

describe("conditional next Ao5 sample replay", () => {
  it("does not give percentages for zero, fewer than 4, or fewer than 20 older samples", () => {
    expect(estimate([])).toEqual({ recent: [], sampleCount: 0, targets: null });
    expect(estimate(attempts(3)).targets).toBeNull();
    expect(estimate(attempts(5)).sampleCount).toBe(1);
    expect(estimate(attempts(23)).targets).toBeNull();
    expect(estimate(attempts(24)).sampleCount).toBe(20);
  });

  it("uses WCA trimming, +2, DNF, strict inequality and centisecond rounding", () => {
    // Fixed 10, 14, 15, 18. Candidate 15.99 -> (14+15+15.99)/3=15.00 (rounded).
    const recent = [10_000, 14_000, 15_000, 18_000].map(elapsedMs => solve({ elapsedMs }));
    const sample = [
      ...attempts(5, { elapsedMs: 15_980 }), // Ao5 14.99
      ...attempts(5, { elapsedMs: 15_995 }), // WCA 15.00, not sub15
      ...attempts(5, { elapsedMs: 13_990, penalty: "+2" }), // 15.99 -> 15.00
      ...attempts(5, { penalty: "DNF" }), // 15.67
    ];
    const result = estimate([...sample, ...recent].reverse());
    expect(result.recent).toEqual([10_000, 14_000, 15_000, 18_000]);
    expect(result.sampleCount).toBe(20);
    expect(result.targets).toEqual([
      { thresholdMs: 20_000, hits: 20 },
      { thresholdMs: 15_000, hits: 5 },
      { thresholdMs: 10_000, hits: 0 },
    ]);
  });

  it("counts invalid averages in the denominator rather than hiding DNFs", () => {
    const recent = [solve({ elapsedMs: 0, penalty: "DNF" }), ...fixed(9000).slice(0, 3)];
    const sample = [...attempts(10, { elapsedMs: 9000 }), ...attempts(10, { elapsedMs: 0, penalty: "DNF" })];
    expect(estimate([...recent, ...sample]).targets?.map(target => target.hits)).toEqual([10, 10, 10]);
    const allDnf = estimate(attempts(24, { penalty: "DNF" }));
    expect(allDnf.targets?.map(target => target.hits)).toEqual([0, 0, 0]);
  });

  it("handles identical solves without implying certainty, and caps the sample at 100", () => {
    const entries = [...fixed(10_000), ...attempts(120, { elapsedMs: 10_000 })];
    const original = [...entries];
    const result = estimate(entries);
    expect(result.sampleCount).toBe(100);
    expect(result.targets?.map(target => target.hits)).toEqual([100, 100, 0]);
    expect(entries).toEqual(original);
  });

  it("uses a 30-day rolling epoch interval independent of the user's timezone", () => {
    const recent = fixed(15_000);
    const boundary = solve({ createdAt: NOW - 30 * DAY });
    const sample = attempts(19, { createdAt: NOW - 29 * DAY });
    const excluded = [
      solve({ createdAt: NOW - 30 * DAY - 1 }),
      solve({ createdAt: NOW + 1 }),
      solve({ createdAt: NaN }),
    ];
    expect(estimate([...recent, ...sample, boundary, ...excluded]).sampleCount).toBe(20);
  });

  it("isolates ordinary 3×3 sessions, excludes duplicates/tombstones, video, drills, other events and invalid times", () => {
    const recent = fixed(14_000);
    const sample = attempts(20);
    const deleted = solve();
    const excluded = [
      deleted, { ...deleted, deletedAt: NOW },
      solve({ eventId: "333oh" }), solve({ eventId: "222" }),
      solve({ sessionId: "regular" }), solve({ sessionId: "unknown" }), solve({ sessionId: "practice:oll" }),
      solve({ source: "video" }), solve({ tags: ["PLL-Ua"] }), solve({ inputKind: "state" }),
      solve({ elapsedMs: 0 }), solve({ elapsedMs: Infinity }), solve({ elapsedMs: -1 }),
      solve({ deletedAt: 0 }),
    ];
    const entries = [...recent, ...sample, ...excluded, sample[0], { ...sample[1] }];
    const result = estimate(entries, [session()]);
    expect(result.sampleCount).toBe(20);
    expect(result.recent).toEqual([14_000, 14_000, 14_000, 14_000]);
  });

  it("excludes every actual Timer practice catalog tag from full-solve sample evidence", async () => {
    const cases = (await Promise.all(PRACTICE_KINDS.map(loadPracticeCases))).flat();
    expect(cases.length).toBeGreaterThan(1000);
    const drills = cases.map(item => solve({ tags: [practiceTag({ caseId: item.id })], elapsedMs: 1000 }));
    const entries = [...drills, ...attempts(23, { tags: ["OLLCP notes"] })];
    const result = estimate(entries);
    expect(result.recent).toEqual([15000, 15000, 15000, 15000]);
    expect(result.sampleCount).toBe(19);
    expect(result.targets).toBeNull();
  });

  it("requires an existing normal session for any explicit named session; legacy default is supported", () => {
    const sessions = [session(), session({ id: "practice" , kind: "practice" }), session({ id: "practice:bad" }), session({ id: "old", deletedAt: NOW }), session({ id: "oh", eventId: "333oh" })];
    const entries = [
      ...attempts(24, { sessionId: "regular" }),
      ...attempts(24, { sessionId: "practice" }),
      ...attempts(24, { eventId: undefined, sessionId: undefined }),
    ];
    expect(ao5EstimateSessions(sessions).map(item => item.id)).toEqual(["regular"]);
    expect(estimate(entries, sessions, "regular").sampleCount).toBe(20);
    expect(estimate(entries, sessions).sampleCount).toBe(20);
    for (const id of ["practice", "practice:bad", "old", "oh", "unknown"]) {
      expect(estimate(entries, sessions, id)).toEqual({ recent: [], sampleCount: 0, targets: null });
    }
  });
});
