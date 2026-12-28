import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { loadPracticeCases, drawPractice, practiceTag } from "@/features/timer/lib/practiceScrambles";
import type { SolveSession } from "@/lib/solveSessions";
import { buildRecap, longestStreak, recapYear } from "./recap";

const solve = (at: Date, elapsedMs: number, id = `${at.getTime()}-${elapsedMs}`): SolveHistoryEntry => ({
  id, createdAt: at.getTime(), elapsedMs, inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 2,
  penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
});

const session = (id: string, patch: Partial<SolveSession> = {}): SolveSession => ({ id, name: id, kind: "normal", eventId: "333", createdAt: 0, ...patch });
const at = (day: number) => new Date(2026, 4, day, 12);
describe("tổng kết năm", () => {
  it("excludes actual legacy OLLCP practice from records while keeping timed and review activity", async () => {
    const draw = drawPractice("ollcp", await loadPracticeCases("ollcp"), { exactId: "OLLCP-01-1", random: () => 0 });
    const drills = Array.from({ length: 5 }, (_, i) => ({ ...solve(at(i + 1), 2000), input: draw.scramble, tags: [practiceTag(draw)] }));
    const regular = Array.from({ length: 5 }, (_, i) => ({ ...solve(at(i + 6), 20000), tags: ["OLLCP notes"] }));
    const entries = [...drills, ...regular];
    const original = JSON.stringify(entries);
    expect(buildRecap(entries, ["2026-05-11"], 2026)).toMatchObject({
      solves: 10, days: 11, streak: 11, event: "333", single: 20000, ao5: 20000,
    });
    expect(JSON.stringify(entries)).toBe(original);
  });

  it("never constructs Ao5 from multiple sessions, even when their attempts are interleaved", () => {
    const a = Array.from({ length: 3 }, (_, i) => ({ ...solve(at(2*i + 1), 10000), sessionId: "a" }));
    const b = Array.from({ length: 2 }, (_, i) => ({ ...solve(at(2*i + 2), 11000), sessionId: "b" }));
    const sessions = [session("a"), session("b")];
    expect(buildRecap([...b, ...a], [], 2026, sessions)).toMatchObject({ solves: 5, single: 10000, ao5: null });
    const fullA = [...a, ...[7, 8].map(day => ({ ...solve(at(day), 10000), sessionId: "a" }))];
    expect(buildRecap([...b, ...fullA], [], 2026, sessions)).toMatchObject({ solves: 7, single: 10000, ao5: 10000 });
  });

  it("preserves normal-session attempt penalties and avoids unknown, conflicting or practice metadata", () => {
    const ordinary: SolveHistoryEntry[] = Array.from({ length: 5 }, (_, i) => ({ ...solve(at(i + 1), 18000), sessionId: "a", penalty: "+2" as const }));
    ordinary[0] = { ...ordinary[0], elapsedMs: 0, penalty: "DNF" };
    const rows = [...ordinary, ...["unknown", "practice:ollcp", "old-practice", "other", "deleted"].map((sessionId, i) =>
      ({ ...solve(at(i + 6), 1000), sessionId }))];
    const sessions = [session("a"), session("old-practice", {kind: "practice", deletedAt: 1}), session("other", {eventId: "222"}), session("deleted", {deletedAt: 1})];
    expect(buildRecap(rows, [], 2026, sessions)).toMatchObject({ solves: 10, single: 20000, ao5: 20000 });
  });

  it("chooses a real timed event rather than isolated 3×3 or scored activity", () => {
    const drills: SolveHistoryEntry[] = [
      { ...solve(at(1), 1000), tags: ["OLLCP-01-1"] },
      { ...solve(at(2), 1000), source: "video" },
      { ...solve(at(3), 1000), inputKind: "state" },
      { ...solve(at(4), 1000), eventId: "333fm" },
      { ...solve(at(5), 1000), eventId: "333mbf" },
    ];
    const ordinary = { ...solve(at(6), 5000), eventId: "222" as const };
    expect(buildRecap([...drills, ordinary], [], 2026)).toMatchObject({ solves: 6, days: 6, event: "222", single: 5000, ao5: null });
    expect(buildRecap(drills, [], 2026)).toMatchObject({ solves: 5, days: 5, event: "333", single: null, ao5: null });
    expect(buildRecap([ordinary, { ...solve(at(7), 20000), eventId: undefined }], [], 2026)).toMatchObject({ event: "333", single: 20000 });
  });

  it("tháng 1 tính cho năm trước", () => {
    expect(recapYear(new Date(2026, 11, 24))).toBe(2026);
    expect(recapYear(new Date(2027, 0, 3))).toBe(2026);
  });

  it("chuỗi ngày dài nhất, qua cả đầu tháng", () => {
    expect(longestStreak(["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-03"])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it("chỉ lấy lượt trong năm và cộng ngày ôn công thức", () => {
    const entries = [1, 2, 3, 4, 5].map(i => solve(new Date(2026, 4, i, 12), 10_000 + i * 1000));
    entries.push(solve(new Date(2025, 11, 31, 12), 1000));
    const recap = buildRecap(entries, ["2026-05-06", "2025-01-01"], 2026);
    expect(recap).toMatchObject({ solves: 5, days: 6, streak: 6, event: "333", single: 11_000, ao5: 13_000 });
  });
});
