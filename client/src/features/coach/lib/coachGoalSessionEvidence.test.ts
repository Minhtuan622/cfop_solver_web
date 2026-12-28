import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { importSolveHistory, readSolveHistory, reassignSolveSession, type SolveHistoryEntry } from "@/lib/solveHistory";
import { readStoredSessions, restoreSessions, removeSession, type SolveSession } from "@/lib/solveSessions";
import { drawPractice, loadPracticeCases, practiceTag } from "@/features/timer/lib/practiceScrambles";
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

  it("does not turn exact saved isolated practice cases into full-solve evidence after Timer merges a session", async () => {
    const named = "normal";
    const drillsId = "practice:session";
    const draws = await Promise.all((["f2l", "oll", "pll"] as const).map(async kind =>
      drawPractice(kind, await loadPracticeCases(kind), { random: () => 0.2 })));
    const cases = draws.flatMap((draw, index) => [
      solve(`isolated-${index}`, { sessionId: drillsId, elapsedMs: 2000, input: draw.scramble, tags: [practiceTag(draw)] }),
      solve(`isolated-penalty-${index}`, { sessionId: drillsId, elapsedMs: index === 0 ? 0 : 2000, penalty: index === 0 ? "DNF" : "+2", input: draw.scramble, tags: [practiceTag(draw)] }),
    ]);
    const ordinary = [
      solve("ordinary-annotated", { sessionId: named, tags: [practiceTag(draws[0])], phaseSplits: [
        { phase:"Cross",elapsedMs:1500,markedAtMs:1500 },
        { phase:"F2L",elapsedMs:8500,markedAtMs:10000 },
        { phase:"OLL",elapsedMs:2000,markedAtMs:12000 },
        { phase:"PLL",elapsedMs:3000,markedAtMs:15000 },
      ] }),
      solve("ordinary-unrelated-tag", { sessionId: named, tags: ["OLL notes"] }),
      solve("ordinary-plus2", { sessionId: named, elapsedMs: 13000, penalty: "+2" }),
      solve("ordinary", { sessionId: named }),
      solve("ordinary-dnf", { sessionId: named, elapsedMs: 0, penalty: "DNF" }),
      solve("removed", { sessionId: named, deletedAt: NOW }),
    ];
    const sessions = [session(named, "333"), session(drillsId, "333", { kind: "practice" })];
    importSolveHistory({ entries: [...cases, ...ordinary], sessions });
    restoreSessions(sessions);
    const before = buildCoachGoalProgress(readSolveHistory(), readStoredSessions(), 20000, NOW).recent;
    expect(before).toMatchObject({ attemptCount: 5, validCount: 4, underCount: 4, enoughAttempts: false, met: false });
    // Same persisted operations used by TimerLab's onMergeInto.
    reassignSolveSession(drillsId, named);
    removeSession(drillsId);
    const saved = readSolveHistory();
    expect(saved.filter(row => row.id.startsWith("isolated")).map(row => row.sessionId)).toEqual(Array(6).fill(named));
    expect(saved.find(row => row.id === "isolated-0")).toMatchObject({ input: draws[0].scramble, tags: [practiceTag(draws[0])] });
    const raw = localStorage.getItem("cfop-solve-history-v1");
    const metadata = readStoredSessions();
    expect(buildCoachGoalProgress(saved, metadata, 20000, NOW).recent).toEqual(before);
    expect(buildCoachAnalysis(saved, metadata, NOW)).toMatchObject({ solveCount: 5, validCount: 4, dnfCount: 1, plusTwoCount: 1, meanMs: 15000, phaseSampleCount: 1, recommendation: "collect" });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it.each(["coll", "ollcp"] as const)("preserves ordinary evidence when a named %s practice session is merged", async kind => {
    const named = "regular";
    const practiceId = "practice:advanced";
    const catalog = await loadPracticeCases(kind);
    const draw = drawPractice(kind, catalog, { random: () => 0.25 });
    const isolated = Array.from({ length: 5 }, (_, index) => solve(`isolated-${index}`, { sessionId: practiceId, elapsedMs: 2000, input: draw.scramble, tags: [practiceTag(draw)] }));
    const ordinary = Array.from({ length: 5 }, (_, index) => solve(`ordinary-${index}`, { sessionId: named, tags: index === 0 ? [practiceTag(draw)] : ["Practice notes"] }));
    const sessions = [session(named, "333"), session(practiceId, "333", { kind: "practice" })];
    importSolveHistory({ entries:[...isolated,...ordinary], sessions });
    restoreSessions(sessions);
    const before = buildCoachGoalProgress(readSolveHistory(),readStoredSessions(),20000,NOW).recent;
    expect(before).toMatchObject({ attemptCount: 5, validCount: 5, meanMs: 15000, met:false });
    reassignSolveSession(practiceId,named);
    removeSession(practiceId);
    const saved=readSolveHistory();
    expect(saved.filter(row=>row.id.startsWith("isolated")).every(row=>row.sessionId===named && row.input===draw.scramble && row.tags.includes(practiceTag(draw)))).toBe(true);
    const raw=localStorage.getItem("cfop-solve-history-v1");
    expect(buildCoachGoalProgress(saved,readStoredSessions(),20000,NOW).recent).toEqual(before);
    expect(buildCoachAnalysis(saved,readStoredSessions(),NOW)).toMatchObject({solveCount:5,validCount:5,meanMs:15000});
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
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
