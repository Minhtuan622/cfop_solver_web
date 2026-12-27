import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { buildYearReport, isYearReportTimedEvent, yearReportCsv, yearReportPeriods, yearReportSessions, yearReportYears } from "./yearlyReport";

const NOW = new Date(2024, 2, 1, 12, 30).getTime(); // leap year, local clock
let id = 0;
const solve = (createdAt: number, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id: `record-${++id}`, createdAt, eventId: "333", elapsedMs: 12_000,
  penalty: "none", inspectionMs: 0, input: "secret scramble", inputKind: "scramble",
  moves: 0, solution: "secret moves", note: "secret notes", tags: [], phaseSplits: [], ...patch,
});
const session = (patch: Partial<SolveSession> = {}): SolveSession => ({
  id: "private-session-id", name: "=private-session-name", kind: "normal", eventId: "333", createdAt: 0, ...patch,
});
const get = (entries: SolveHistoryEntry[], sessions: SolveSession[] = [], scope = DEFAULT_SESSION_ID) =>
  buildYearReport(entries, sessions, 2024, "333", scope, NOW)!;

describe("year report calendar periods", () => {
  it("uses local January boundaries, equal elapsed time for partial year and leap day", () => {
    const periods = yearReportPeriods(2024, NOW)!;
    expect(periods.partial).toBe(true);
    expect(periods.current.from).toBe(new Date(2024, 0, 1).getTime());
    expect(periods.current.to).toBe(NOW + 1);
    expect(periods.previous.from).toBe(new Date(2023, 0, 1).getTime());
    expect(periods.previous.to - periods.previous.from).toBe(periods.current.to - periods.current.from);
  });

  it("caps prior elapsed duration at the end of shorter comparison year", () => {
    const nearEnd = new Date(2024, 11, 31, 23, 59, 59, 999).getTime();
    const periods = yearReportPeriods(2024, nearEnd)!;
    expect(periods.previous.to).toBe(periods.current.from);
    expect(periods.current.to).toBe(new Date(2025, 0, 1).getTime());
  });

  it("compares completed calendar years in full including a leap-year difference", () => {
    const periods = yearReportPeriods(2024, new Date(2026, 0, 3).getTime())!;
    expect(periods.partial).toBe(false);
    expect(periods.current).toEqual({ from: new Date(2024, 0, 1).getTime(), to: new Date(2025, 0, 1).getTime() });
    expect(periods.previous).toEqual({ from: new Date(2023, 0, 1).getTime(), to: new Date(2024, 0, 1).getTime() });
  });

  it("excludes future or invalid year choices, keeps previous-year navigation even when sparse", () => {
    expect(yearReportPeriods(2025, NOW)).toBeNull();
    expect(yearReportPeriods(2023.5, NOW)).toBeNull();
    expect(yearReportYears([solve(new Date(2019, 0, 1).getTime()), solve(NOW + 1), solve(new Date(2018, 0, 1).getTime(), { deletedAt: NOW })], NOW)).toEqual([2024, 2023, 2019]);
  });

  it("equal elapsed duration crosses DST or timezone offsets without mixing record years", () => {
    const june = new Date(2024, 5, 1, 0, 30).getTime();
    const periods = yearReportPeriods(2024, june)!;
    expect(periods.current.to - periods.current.from).toBe(periods.previous.to - periods.previous.from);
    const report = buildYearReport([solve(periods.current.from - 1), solve(periods.current.from), solve(periods.current.to - 1), solve(periods.current.to)], [], 2024, "333", DEFAULT_SESSION_ID, june)!;
    expect(report.current.attempts).toBe(2);
    expect(report.previous.attempts).toBe(0);
  });
});

describe("year report scope and export", () => {
  it("uses inclusive starts and exclusive period ends, +2, 0ms DNF, local practice days and real median", () => {
    const periods = yearReportPeriods(2024, NOW)!;
    const entries = [
      ...Array.from({ length: 9 }, (_, index) => solve(periods.current.from + index, { elapsedMs: 10_009 })),
      solve(periods.current.from + 1000, { elapsedMs: 8009, penalty: "+2" }),
      solve(periods.current.to - 1, { elapsedMs: 0, penalty: "DNF" }),
      solve(periods.current.to, { elapsedMs: 1000 }),
      solve(periods.previous.from, { elapsedMs: 15_000 }),
      solve(periods.previous.to - 1, { elapsedMs: 16_000 }),
      solve(periods.previous.to, { elapsedMs: 1000 }),
    ];
    const report = get(entries);
    expect(report.current).toMatchObject({ attempts: 11, valid: 10, dnf: 1, plusTwo: 1, activeDays: 2, bestMs: 10_000, medianMs: 10_000 });
    expect(report.previous).toMatchObject({ attempts: 2, valid: 2, dnf: 0, plusTwo: 0, activeDays: 2, bestMs: 15_000, medianMs: null });
  });

  it("uses only the exact event/session, excluding stale practice, unknown sessions, duplicates and tombstones", () => {
    const at = NOW - 5000;
    const regular = solve(at);
    const deleted = solve(at);
    const historical = [
      regular, regular, deleted, { ...deleted, deletedAt: NOW },
      solve(at, { eventId: "222" }),
      solve(at, { eventId: undefined }), // legacy default 3×3
      solve(at, { sessionId: "private-session-id" }),
      solve(at, { sessionId: "unknown" }),
      solve(at, { sessionId: "practice:oll" }),
      solve(at, { sessionId: "old-practice" }),
      solve(at, { tags: ["OLL-01"] }),
      solve(at, { source: "video" }),
      solve(at, { inputKind: "state" }),
      solve(at, { elapsedMs: 0 }), solve(at, { elapsedMs: NaN }), solve(at, { elapsedMs: -1 }),
    ];
    const sessions = [session(), session({ id: "old-practice", kind: "practice", deletedAt: NOW }), session({ id: "old-normal", deletedAt: NOW }), session({ id: "practice:bad" }), session({ id: "other", eventId: "222" })];
    expect(yearReportSessions(sessions, "333").map(item => item.id)).toEqual(["private-session-id"]);
    expect(get(historical, sessions).current.attempts).toBe(2);
    expect(get(historical, sessions, "private-session-id").current.attempts).toBe(1);
    expect(get(historical, sessions, "unknown")).toBeNull();
    expect(get(historical, sessions, "old-normal")).toBeNull();
    expect(get(historical, sessions, "practice:bad")).toBeNull();
    expect(buildYearReport(historical, sessions, 2024, "222", DEFAULT_SESSION_ID, NOW)?.current.attempts).toBe(1);
  });

  it("excludes move-count and points events, and all-DNF data does not invent times", () => {
    expect(isYearReportTimedEvent("333fm")).toBe(false);
    expect(isYearReportTimedEvent("333mbf")).toBe(false);
    expect(isYearReportTimedEvent("333bf")).toBe(true);
    expect(buildYearReport([], [], 2024, "333fm", DEFAULT_SESSION_ID, NOW)).toBeNull();
    expect(get([solve(NOW, { penalty: "DNF", elapsedMs: 0 })]).current).toMatchObject({ attempts: 1, valid: 0, dnf: 1, bestMs: null, medianMs: null });
  });

  it("exports two aggregate rows with UTC bounds and no personal/raw details or formulas", () => {
    const report = get([solve(NOW, { sessionId: "private-session-id" })], [session()], "private-session-id");
    const csv = yearReportCsv(report, '="+danger"');
    const rows = csv.trimEnd().split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('"start_utc_inclusive","end_utc_exclusive"');
    expect(rows[1]).toContain('"selected","2024","333","named_normal","equal_elapsed_to_date"');
    expect(rows[2]).toContain('"previous","2023","333","named_normal"');
    expect(csv).toContain("\"'=\"\"+danger\"\"\""); // formula begins with a single quote
    expect(csv).not.toContain("private-session");
    expect(csv).not.toContain("secret");
    expect(csv).not.toContain("record-");
    expect(csv).toContain(new Date(report.current.period.to).toISOString());
    expect(csv).toContain('"1","1","0","0","1","12000",""');
  });
});
