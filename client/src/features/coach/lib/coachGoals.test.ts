import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { buildCoachGoalProgress } from "./coachGoals";

const NOW = Date.UTC(2026, 11, 27, 0);
const DAY = 86_400_000;
let sequence = 0;
function solve(overrides: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return {
    id: `goal-${++sequence}`, createdAt: NOW - DAY, elapsedMs: 15_000,
    penalty: "none", inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0, solution: "",
    note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual", ...overrides,
  };
}
const clean = (count: number, overrides: Partial<SolveHistoryEntry> = {}) => Array.from({ length: count }, () => solve(overrides));

describe("weekly Coach goal progress", () => {
  it("returns no mean, hit rate or success with no eligible attempts", () => {
    const empty = {
      attemptCount: 0, validCount: 0, underCount: 0, meanMs: null, hitRate: null, enoughAttempts: false, met: false,
    };
    expect(buildCoachGoalProgress([], [], 20_000, NOW)).toEqual({ recent: empty, prior: empty });
    expect(buildCoachGoalProgress([solve({ source: "video" }), solve({ createdAt: NOW + 1 })], [], 20_000, NOW).recent).toEqual(empty);
  });

  it("never labels a perfect one-attempt or nine-attempt sample as meeting the goal", () => {
    for (const count of [1, 9]) {
      expect(buildCoachGoalProgress(clean(count), [], 20_000, NOW).recent).toMatchObject({
        attemptCount: count, underCount: count, hitRate: 1, enoughAttempts: false, met: false,
      });
    }
  });

  it("uses strict thresholds, effective +2, and includes DNF as a failed attempt, not a zero time", () => {
    const attempts = [
      ...clean(7),
      solve({ elapsedMs: 17_000, penalty: "+2" }), // 19 seconds: under
      solve({ elapsedMs: 18_000, penalty: "+2" }), // exactly 20: not under
      solve({ elapsedMs: 5_000, penalty: "DNF" }), // not under; no time in mean
    ];
    const recent = buildCoachGoalProgress(attempts, [], 20_000, NOW).recent;
    expect(recent).toEqual({
      attemptCount: 10, validCount: 9, underCount: 8, meanMs: (7 * 15_000 + 19_000 + 20_000) / 9,
      hitRate: 0.8, enoughAttempts: true, met: true,
    });
    expect(buildCoachGoalProgress(attempts, [], 15_000, NOW).recent).toMatchObject({ underCount: 0, hitRate: 0, met: false });
    expect(buildCoachGoalProgress(clean(10, { elapsedMs: 10_000 }), [], 10_000, NOW).recent).toMatchObject({
      underCount: 0, meanMs: 10_000, met: false,
    });
    expect(buildCoachGoalProgress(clean(10, { elapsedMs: 9_999 }), [], 10_000, NOW).recent.met).toBe(true);
  });

  it("includes zero-time recorded DNF attempts in the weekly denominator, not its valid mean", () => {
    const zeroDnf = solve({ elapsedMs: 0, inspectionMs: 0, penalty: "DNF" }); // typed DNF
    const deleted = solve({ elapsedMs: 0, penalty: "DNF" });
    const recent = buildCoachGoalProgress([
      ...clean(9),
      solve({ elapsedMs: 13000, penalty: "+2" }),
      zeroDnf, { ...zeroDnf }, // duplicate sync copy
      solve({ elapsedMs: 0, inspectionMs: 18000, penalty: "DNF" }),
      solve({ elapsedMs: 0, penalty: "DNF" }),
      solve({ elapsedMs: 5000, penalty: "DNF" }),
      deleted, { ...deleted, deletedAt: 0 },
      solve({ elapsedMs: 0, penalty: "none" }),
      solve({ elapsedMs: 0, penalty: "+2" }),
      solve({ elapsedMs: -1, penalty: "DNF" }),
      solve({ elapsedMs: NaN, penalty: "DNF" }),
      solve({ elapsedMs: 0, penalty: "DNF", sessionId: "practice:oll" }),
      solve({ elapsedMs: 0, penalty: "DNF", eventId: "222" }),
    ], [], 20000, NOW).recent;
    expect(recent).toMatchObject({
      attemptCount: 14, validCount: 10, underCount: 10, meanMs: 15000,
      hitRate: 10 / 14, enoughAttempts: true, met: false,
    });
  });

  it("requires both the hit rate and mean below target, including DNF-heavy weeks", () => {
    expect(buildCoachGoalProgress([...clean(7), ...clean(3, { penalty: "DNF" })], [], 20_000, NOW).recent).toMatchObject({
      underCount: 7, hitRate: 0.7, validCount: 7, meanMs: 15_000, met: false,
    });
    expect(buildCoachGoalProgress([...clean(9), solve({ elapsedMs: 65_000 })], [], 20_000, NOW).recent).toMatchObject({
      underCount: 9, hitRate: 0.9, meanMs: 20_000, met: false,
    });
    expect(buildCoachGoalProgress(clean(10, { penalty: "DNF" }), [], 20_000, NOW).recent).toMatchObject({
      attemptCount: 10, validCount: 0, underCount: 0, hitRate: 0, meanMs: null, enoughAttempts: true, met: false,
    });
  });

  it("compares disjoint rolling seven-day windows and excludes stale/future attempts", () => {
    const result = buildCoachGoalProgress([
      ...clean(8),
      solve({ createdAt: NOW, elapsedMs: 20_000 }),
      solve({ createdAt: NOW - 7 * DAY, elapsedMs: 20_000 }),
      ...clean(8, { createdAt: NOW - 8 * DAY, elapsedMs: 21_000 }),
      solve({ createdAt: NOW - 7 * DAY - 1, elapsedMs: 10_000 }),
      solve({ createdAt: NOW - 14 * DAY, elapsedMs: 10_000 }),
      solve({ createdAt: NOW + 1 }),
      solve({ createdAt: NOW - 14 * DAY - 1 }),
    ], [], 20_000, NOW);
    expect(result.recent).toMatchObject({ attemptCount: 10, underCount: 8, hitRate: 0.8, met: true });
    expect(result.prior).toMatchObject({ attemptCount: 10, underCount: 2, hitRate: 0.2, met: false });
  });

  it("shares Coach exclusion rules: no practice, video, other events, tombstones, or duplicate inflation", () => {
    const oldPractice: SolveSession = { id: "old-practice", name: "OLL", eventId: "333", kind: "practice", createdAt: NOW - 20 * DAY, deletedAt: NOW };
    const deleted = solve();
    const regular = solve();
    const recent = buildCoachGoalProgress([
      regular, regular, deleted, { ...deleted, deletedAt: NOW },
      solve({ sessionId: "old-practice" }), solve({ sessionId: "practice:unassigned" }),
      solve({ tags: ["OLL-21"] }), solve({ eventId: "333oh" }), solve({ source: "video" }),
      solve({ elapsedMs: -1 }), solve({ elapsedMs: NaN }), solve({ inputKind: "state" }),
      solve({ eventId: undefined }), // legacy full 3×3
    ], [oldPractice], 20_000, NOW).recent;
    expect(recent).toMatchObject({ attemptCount: 2, validCount: 2, underCount: 2, enoughAttempts: false, met: false });
  });
});
