import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { readStoredSessions, restoreSessions, type SolveSession } from "@/lib/solveSessions";
import { buildCoachGoalProgress } from "./coachGoals";
import { buildCoachAnalysis } from "./coachAnalysis";

const NOW = Date.UTC(2026, 11, 27, 12);
function solve(id: string, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return {
    id, createdAt: NOW - 1000, elapsedMs: 15000, inspectionMs: 0, input: "R U",
    inputKind: "scramble", eventId: "333", source: "manual", penalty: "none",
    moves: 0, solution: "", note: "", tags: [], phaseSplits: [], ...patch,
  };
}
const session = (id: string, eventId: SolveSession["eventId"], patch: Partial<SolveSession> = {}): SolveSession => ({
  id, eventId, name: id, kind: "normal", createdAt: NOW - 10000, ...patch,
});

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe("Coach evidence from restored session metadata", () => {
  it("does not treat 3x3 entries linked to a known other-event session as ordinary goal progress", () => {
    const mismatched = Array.from({ length: 10 }, (_, index) => solve(`wrong-${index}`, { sessionId: "two-by-two" }));
    const entries = [
      ...mismatched,
      ...Array.from({ length: 4 }, (_, index) => solve(`regular-${index}`, { sessionId: "regular" })),
      solve("legacy-missing-metadata", { sessionId: "not-on-this-device" }),
      solve("default"),
      solve("dnf", { elapsedMs: 0, penalty: "DNF" }),
    ];
    const sessions = [session("two-by-two", "222"), session("regular", "333")];
    // Same storage restore path as History's JSON import.
    importSolveHistory({ entries, sessions });
    restoreSessions(sessions);
    const history = readSolveHistory();
    const metadata = readStoredSessions();
    expect(history).toHaveLength(17);
    expect(metadata).toHaveLength(2);
    const historyBefore = localStorage.getItem("cfop-solve-history-v1");
    const sessionsBefore = localStorage.getItem("cfop-solve-sessions-v1");
    expect(buildCoachGoalProgress(history, metadata, 20000, NOW).recent).toMatchObject({
      attemptCount: 7, validCount: 6, underCount: 6, meanMs: 15000, enoughAttempts: false, met: false,
    });
    expect(buildCoachAnalysis(history, metadata, NOW)).toMatchObject({ solveCount: 7, validCount: 6, dnfCount: 1 });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(historyBefore);
    expect(localStorage.getItem("cfop-solve-sessions-v1")).toBe(sessionsBefore);
  });

  it("keeps legacy and normal 3x3 evidence, but also excludes conflicting historical session tombstones", () => {
    const entries = [
      solve("known-good", { sessionId: "regular", tags: ["OLL-01"] }),
      solve("default-legacy", { eventId: undefined, sessionId: "default" }),
      solve("orphan", { sessionId: "missing" }),
      solve("other-deleted", { sessionId: "two-old" }),
      solve("normal-deleted", { sessionId: "three-old" }),
      solve("wrong-event", { eventId: "222", sessionId: "regular" }),
      solve("practice", { sessionId: "practice:oll" }),
    ];
    const sessions = [
      session("regular", "333"),
      session("two-old", "222", { deletedAt: NOW }),
      session("three-old", "333", { deletedAt: NOW }),
    ];
    expect(buildCoachGoalProgress(entries, sessions, 20000, NOW).recent).toMatchObject({
      attemptCount: 4, validCount: 4, underCount: 4, met: false,
    });
  });
});
