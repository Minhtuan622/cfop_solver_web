import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { buildWeeklyGoalEvidence, completedGoalWeeks, forecastWeeklyOutcome, WEEKLY_GOAL_MIN_WEEKS } from "./weeklyGoalForecast";

const NOW = new Date(2026, 0, 7, 12).getTime(); // Wednesday in a partial week
const calendar = completedGoalWeeks(NOW)!;
let id = 0;
const attempt = (createdAt: number, elapsedMs = 14_000, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id: `solve-${++id}`, createdAt, elapsedMs, eventId: "333", source: "manual",
  penalty: "none", inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0,
  solution: "", tags: [], note: "", phaseSplits: [], ...patch,
});
const session = (patch: Partial<SolveSession> = {}): SolveSession => ({
  id: "normal", name: "Normal", eventId: "333", kind: "normal", createdAt: 0, ...patch,
});
const evaluate = (entries: SolveHistoryEntry[], sessions: SolveSession[] = [], scope = DEFAULT_SESSION_ID) =>
  buildWeeklyGoalEvidence(entries, sessions, scope, NOW)!;
const row = (index: number, count: number, ms: number, patch: Partial<SolveHistoryEntry> = {}) =>
  Array.from({ length: count }, (_, slot) => attempt(calendar.weeks[index].start + slot * 1000, ms, patch));

describe("completed local week evidence", () => {
  it("uses local Monday-through-Sunday, excludes ongoing/future week and respects DST calendar boundaries", () => {
    expect(calendar.weeks).toHaveLength(52);
    expect(calendar.weeks.at(-1)?.end).toBe(new Date(2026, 0, 5).getTime());
    expect(calendar.next.start).toBe(new Date(2026, 0, 12).getTime());
    expect(calendar.next.end).toBe(new Date(2026, 0, 19).getTime());
    for (let index = 0; index < calendar.weeks.length; index += 1) {
      const week = calendar.weeks[index];
      expect(new Date(week.start).getDay()).toBe(1);
      expect(new Date(week.start).getHours()).toBe(0);
      expect(new Date(week.end).getDay()).toBe(1);
      expect(new Date(week.end).getHours()).toBe(0);
      if (index > 0) expect(week.start).toBe(calendar.weeks[index - 1].end);
    }
    expect(completedGoalWeeks(NaN)).toBeNull();
    const evidence = evaluate([
      attempt(calendar.weeks[0].start - 1), attempt(calendar.weeks[0].start),
      attempt(calendar.weeks.at(-1)!.end - 1), attempt(calendar.weeks.at(-1)!.end),
      attempt(NOW), attempt(NOW + 1),
    ]);
    expect(evidence.attempts).toBe(2);
    expect(evidence.activeWeeks).toBe(2);
    expect(evidence.qualifyingWeeks).toBe(0);
  });

  it("counts active qualifying weeks only; empty/low-volume weeks are not misses", () => {
    const evidence = evaluate([
      ...row(49, 10, 14_000), // hit 20, 15; miss 10
      ...row(50, 9, 8_000), // excellent but insufficient practice, not a qualifying week
      ...row(51, 10, 15_000), // equal to target 15, strict miss
      ...Array.from({ length: 10 }, () => attempt(NOW, 8000)), // current week ignored
    ]);
    expect(evidence.attempts).toBe(29);
    expect(evidence.activeWeeks).toBe(3);
    expect(evidence.qualifyingWeeks).toBe(2);
    expect(evidence.targets.map(target => target.hits)).toEqual([2, 1, 0]);
    expect(evidence.targets.every(target => target.forecast.probability === null)).toBe(true);
  });

  it("does not let a rolling Ao5 bridge a calendar week boundary", () => {
    const left = calendar.weeks[50], right = calendar.weeks[51];
    const entries = [
      ...Array.from({ length: 6 }, (_, i) => attempt(left.start + i, 30_000)),
      ...Array.from({ length: 4 }, (_, i) => attempt(left.end - 1000 + i, 8000)),
      attempt(right.start, 8000),
      ...Array.from({ length: 9 }, (_, i) => attempt(right.start + 1000 + i, 30_000)),
    ];
    const result = evaluate(entries);
    expect(result.qualifyingWeeks).toBe(2);
    // A low Ao5 does exist inside the left week (four 8s), but any
    // 5-consecutive window crossing the boundary should not count in the right.
    expect(result.weeks[50].bestAo5Ms).toBe(8000);
    expect(result.weeks[51].bestAo5Ms).toBe(30_000);
    expect(result.targets.find(target => target.thresholdMs === 10_000)?.hits).toBe(1);
    expect(evaluate([...row(50, 4, 8000), ...row(51, 1, 8000)]).weeks.slice(-2).map(w => w.bestAo5Ms)).toEqual([null, null]);
  });

  it("uses recorded WCA +2 and DNFs, including 0ms DNF, for qualification and strict misses", () => {
    const result = evaluate([
      ...row(48, 10, 0, { penalty: "DNF" }),
      ...row(49, 10, 13_000, { penalty: "+2" }),
      ...row(50, 10, 14_995), // centisecond 14.99, not raw rounding 15.00
    ]);
    expect(result.qualifyingWeeks).toBe(3);
    expect(result.dnf).toBe(10);
    expect(result.weeks[48]).toMatchObject({ valid: 0, dnf: 10, bestAo5Ms: null });
    expect(result.targets.map(t => t.hits)).toEqual([2, 1, 0]);
  });

  it("does not mix sessions or events, ambiguous history, tombstones, or duplicate records", () => {
    const valid = row(51, 10, 12_000);
    const deleted = attempt(calendar.weeks[50].start);
    const entries = [...valid, valid[0], deleted, { ...deleted, deletedAt: NOW },
      ...row(51, 10, 8000, { sessionId: "normal" }),
      ...row(51, 10, 8000, { sessionId: "practice:oll" }), ...row(51, 10, 8000, { sessionId: "unknown" }),
      ...row(51, 10, 8000, { eventId: "222" }), ...row(51, 10, 8000, { source: "video" }),
      ...row(51, 10, 8000, { tags: ["OLL-21"] }), ...row(51, 10, 0),
    ];
    const sessions = [session(), session({ id: "practice:oll", kind: "practice" })];
    expect(evaluate(entries, sessions).attempts).toBe(10);
    expect(evaluate(entries, sessions, "normal").attempts).toBe(10);
    expect(evaluate(entries, sessions, "practice:oll").qualifyingWeeks).toBe(0);
    expect(evaluate(entries, sessions, "unknown").qualifyingWeeks).toBe(0);
  });
});

const goodBlock = [true, true, true, false, true, true, true, false, true, true, true, false];
const improving = [...Array(12).fill(false), true, true, true, true, true, true, true, false, ...goodBlock, ...goodBlock] as boolean[];
describe("guarded sequential backtest", () => {
  it("refuses small samples even with perfect observed hit rate; refuses imbalanced holdouts", () => {
    expect(forecastWeeklyOutcome(Array(WEEKLY_GOAL_MIN_WEEKS - 1).fill(true))).toMatchObject({ reason: "insufficient", probability: null });
    expect(forecastWeeklyOutcome(Array(52).fill(true))).toMatchObject({ reason: "unbalanced", probability: null });
    expect(forecastWeeklyOutcome(Array(52).fill(false))).toMatchObject({ reason: "unbalanced", probability: null });
  });
  it("returns coarse conditional estimate only if both chronological blocks beat baseline and pass checks", () => {
    const result = forecastWeeklyOutcome(improving);
    expect(result.reason).toBe("passed");
    expect(result.probability).toBe(0.7);
    expect(result.trainingWeeks).toBe(20);
    expect(result.blocks).toHaveLength(2);
    for (const block of result.blocks) {
      expect(block.count).toBe(12);
      expect(block.hits).toBe(9);
      expect(block.baselineBrier - block.modelBrier).toBeGreaterThanOrEqual(0.02);
      expect(block.calibrationGap).toBeLessThanOrEqual(0.15);
    }
  });
  it("does not leak later final-block outcomes into the first test block; refuses when either block fails", () => {
    const before = forecastWeeklyOutcome(improving);
    const changed = forecastWeeklyOutcome([...improving.slice(0, 32), ...Array(12).fill(false)]);
    expect(changed.blocks[0]).toEqual(before.blocks[0]);
    expect(changed.reason).toBe("unbalanced");
    expect(changed.probability).toBeNull();
  });
  it("refuses a stationary balanced pattern when the recent model does not improve both blocks", () => {
    const stationary = Array.from({ length: 52 }, (_, index) => index % 2 === 0);
    expect(forecastWeeklyOutcome(stationary)).toMatchObject({ reason: "noGain", probability: null });
  });
  it("refuses despite Brier gain if either coarse calibration diagnostic fails", () => {
    const sample = [..."00000000100011111111101011101111111011101000"].map(x => x === "1");
    const result = forecastWeeklyOutcome(sample);
    expect(result.reason).toBe("calibration");
    expect(result.probability).toBeNull();
    expect(result.blocks.every(block => block.baselineBrier - block.modelBrier >= 0.02)).toBe(true);
    expect(result.blocks[1].calibrationGap).toBeGreaterThan(0.15);
  });
  it("full history data drives backtest only through weekly actual Ao5 outcomes", () => {
    const entries = improving.flatMap((hit, i) => row(52 - improving.length + i, 10, hit ? 9000 : 30_000));
    const evidence = evaluate(entries);
    expect(evidence.qualifyingWeeks).toBe(44);
    expect(evidence.activeWeeks).toBe(44);
    expect(evidence.targets.every(target => target.forecast.probability === 0.7)).toBe(true);
  });
});
