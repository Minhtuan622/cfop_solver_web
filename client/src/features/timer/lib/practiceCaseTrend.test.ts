import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { drawPractice, loadPracticeCases, type PracticeCase } from "./practiceScrambles";
import { collectPracticeObservations, observedPracticeCases, practiceCaseTrend, type TrendScope } from "./practiceCaseTrend";

const NOW = Date.UTC(2026, 11, 27, 0);
const DAY = 86_400_000;
const base: PracticeCase = { id: "OLL-26", name: "OLL 26", algorithm: "R U2 R' U' R U' R'" };
const scope: TrendScope = { caseId: base.id, kind: "oll", eventId: "333", source: "manual" };
let sequence = 0;
const attempt = (patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id: `attempt-${++sequence}`, createdAt: NOW - DAY, sessionId: "practice:oll",
  elapsedMs: 4000, inspectionMs: 0, eventId: "333", input: drawPractice("oll", [base], { random: () => 0 }).scramble,
  inputKind: "scramble", moves: 0, source: "manual", penalty: "none",
  solution: "", note: "", tags: [base.id], phaseSplits: [], ...patch,
});
const session = (patch: Partial<SolveSession> = {}): SolveSession => ({
  id: "practice:oll", name: "Practice OLL", kind: "practice", eventId: "333", createdAt: NOW - 30 * DAY, ...patch,
});
const trend = (entries: SolveHistoryEntry[], selected = scope, candidate = base, sessions = [session()]) =>
  practiceCaseTrend(collectPracticeObservations(entries, sessions, NOW), selected, candidate, NOW)!;

describe("recorded case practice trend", () => {
  it("validates all four exact generated scrambles and spacing; includes +2 and 0ms DNF", async () => {
    const catalogCase = (await loadPracticeCases("oll")).find(item => item.id === base.id)!;
    const current = Array.from({ length: 5 }, (_, i) => attempt({
      input: drawPractice("oll", [catalogCase], { random: () => (i % 4 + 0.5) / 4 }).scramble,
      elapsedMs: 2000 + i * 1000,
    }));
    current.push(attempt({ elapsedMs: 2009, penalty: "+2" }));
    current.push(attempt({ elapsedMs: 0, penalty: "DNF" }));
    const prior = Array.from({ length: 5 }, (_, i) => attempt({
      createdAt: NOW - 8 * DAY, elapsedMs: 8000 + i * 1000,
      input: drawPractice("oll", [catalogCase], { random: () => (i % 4 + 0.5) / 4 }).scramble.replaceAll(" ", "  "),
    }));
    const result = trend([...current, ...prior], scope, catalogCase);
    expect(result).toEqual({
      current: { attempts: 7, valid: 6, dnf: 1, plusTwo: 1, medianMs: 4000 },
      previous: { attempts: 5, valid: 5, dnf: 0, plusTwo: 0, medianMs: 10000 },
      rejectedScrambles: 0, deltaMs: -6000,
    });
  });

  it("does not fabricate a comparison from too few, all-DNF, or missing observations", () => {
    expect(trend([])).toMatchObject({ current: { attempts: 0, medianMs: null }, previous: { attempts: 0, medianMs: null }, deltaMs: null });
    const entries = [...Array.from({ length: 4 }, () => attempt()), ...Array.from({ length: 5 }, () => attempt({ createdAt: NOW - 8 * DAY }))];
    expect(trend(entries)).toMatchObject({ current: { valid: 4, medianMs: null }, previous: { valid: 5, medianMs: 4000 }, deltaMs: null });
    expect(trend(Array.from({ length: 10 }, () => attempt({ elapsedMs: 0, penalty: "DNF" })))).toMatchObject({ current: { attempts: 10, valid: 0, dnf: 10, medianMs: null }, deltaMs: null });
  });

  it("rejects default/unknown/normal sessions, wrong event metadata, ambiguous and malformed tags, and non-Timer source", () => {
    const accepted = attempt();
    const entries = [
      accepted, accepted,
      attempt({ sessionId: undefined }), attempt({ sessionId: "practice:unknown" }),
      attempt({ sessionId: "normal" }), attempt({ sessionId: "practice:wrong-event" }),
      attempt({ eventId: "222" }), attempt({ eventId: undefined }),
      attempt({ tags: [] }), attempt({ tags: ["OLL-26", "PLL-Ua"] }), attempt({ tags: ["OLL-26", "OLL-invalid"] }),
      attempt({ tags: ["OLL-26", "oll-other"] }), attempt({ tags: ["OLL-26?"] }),
      attempt({ source: "video" }), attempt({ source: undefined }), attempt({ inputKind: "state" }), attempt({ input: "" }),
      attempt({ elapsedMs: 0 }), attempt({ elapsedMs: Infinity }), attempt({ elapsedMs: -1 }),
      attempt({ deletedAt: NOW }),
    ];
    const tombstone = attempt();
    entries.push(tombstone, { ...tombstone, deletedAt: NOW });
    const sessions = [session(), session({ id: "normal", kind: "normal" }), session({ id: "practice:wrong-event", eventId: "333oh" })];
    const observations = collectPracticeObservations(entries, sessions, NOW);
    expect(observations).toHaveLength(1);
    expect(observedPracticeCases(observations, "333", "manual")).toEqual([{ caseId: base.id, kind: "oll" }]);
  });

  it("separates events, timing sources and cases, and excludes scrambled data that was only tagged", () => {
    const rows = [
      attempt(),
      attempt({ source: "bluetooth" }),
      attempt({ source: "smartcube" }),
      attempt({ sessionId: "practice:oh", eventId: "333oh" }),
      attempt({ tags: ["OLL-27"] }),
      attempt({ input: "R U" }), // a matching tag by itself is not sufficient
      attempt({ input: drawPractice("oll", [{ ...base, algorithm: "R U" }], { random: () => 0 }).scramble }),
    ];
    const sessions = [session(), session({ id: "practice:oh", eventId: "333oh" })];
    expect(trend(rows, scope, base, sessions)).toMatchObject({ current: { attempts: 1, valid: 1 }, rejectedScrambles: 2 });
    expect(trend(rows, { ...scope, source: "bluetooth" }, base, sessions)).toMatchObject({ current: { attempts: 1 }, rejectedScrambles: 0 });
    expect(trend(rows, { ...scope, eventId: "333oh" }, base, sessions)).toMatchObject({ current: { attempts: 1 }, rejectedScrambles: 0 });
    const observations = collectPracticeObservations(rows, sessions, NOW);
    expect(practiceCaseTrend(observations, scope, { ...base, id: "OLL-27" }, NOW)).toBeNull();
  });

  it("uses two nonoverlapping rolling windows with inclusive boundaries, excludes future", () => {
    const entries = [
      attempt({ createdAt: NOW }), attempt({ createdAt: NOW - 7 * DAY }),
      attempt({ createdAt: NOW - 7 * DAY - 1 }), attempt({ createdAt: NOW - 14 * DAY }),
      attempt({ createdAt: NOW - 14 * DAY - 1 }), attempt({ createdAt: NOW + 1 }),
    ];
    expect(trend(entries)).toMatchObject({ current: { attempts: 2 }, previous: { attempts: 2 } });
  });

  it("accepts known historical practice metadata without depending on current session name", () => {
    expect(trend([attempt()], scope, base, [session({ deletedAt: NOW, name: "Renamed" })]).current.attempts).toBe(1);
  });
});
