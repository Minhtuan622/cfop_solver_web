import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { buildCoachCaseInsights, coachCaseCandidates, rankCoachCaseSamples, analyzeCoachCaseCandidates, type CoachCaseSample } from "./coachCaseInsights";

import { fixture, catalog, NOW, measuredEntries } from "./coachCaseInsights.fixtures";
describe("case insight evidence", () => {
  it("checks independently measured real cube states", () => {
    const entry = fixture("one");
    const result = buildCoachCaseInsights([entry], [], NOW, catalog);
    expect(result).toMatchObject({ candidates: 1, verifiedTraces: 1, ollSamples: 1, pllSamples: 1, comparableCases: 0, priorities: [] });
  });
});

it("identifies a repeated slow measured OLL case, against different OLL cases", () => {
  const result = buildCoachCaseInsights(measuredEntries(), [], NOW, catalog);
  expect(result).toMatchObject({ candidates: 9, verifiedTraces: 9, ollSamples: 9, pllSamples: 9 });
  expect(result.priorities).toEqual(expect.arrayContaining([expect.objectContaining({ id: "OLL-26", samples: 3, peerSamples: 6, peerCases: 2 })]));
});

it("never uses incomplete, penalized, practice, unrelated or guessed traces as evidence", () => {
  const entry = fixture("base");
  const mutate = (id: string, changes: Partial<SolveHistoryEntry>) => ({ ...entry, id, ...changes });
  const rejected = [
    mutate("dt", { penalty: "DNF" }), mutate("pen", { penalty: "+2" }),
    mutate("video", { source: "video" }), mutate("manual", { source: "manual" }),
    mutate("practice", { sessionId: "practice:abc" }), mutate("unknown", { sessionId: "unknown" }),
    mutate("tags", { tags: ["OLL-26"] }), mutate("OH", { eventId: "333oh" }),
    mutate("stale", { createdAt: NOW - 31 * 86400000 }),
    mutate("future", { createdAt: NOW + 1 }),
  ];
  expect(coachCaseCandidates(rejected, [], NOW)).toEqual([]);
  const invalidTrace = [
    mutate("no-splits", { phaseSplits: [] }),
    mutate("altered-PLL", { solution: entry.solution + " R", moveTimes: [...entry.moveTimes!, entry.elapsedMs] }),
    mutate("timestamps", { moveTimes: entry.moveTimes!.map((v, i) => i === 2 ? -100 : v) }),
    mutate("tampered-splits", { phaseSplits: entry.phaseSplits.map((split, i) => i === 2 ? { ...split, elapsedMs: split.elapsedMs + 50 } : split) }),
  ];
  expect(buildCoachCaseInsights(invalidTrace, [], NOW, catalog)).toMatchObject({ candidates: 4, verifiedTraces: 0, priorities: [] });
});

it("requires an independently valid catalog algorithm rather than orientation mask fallback", () => {
  const tampered = { ...catalog, oll: catalog.oll.map(item => ({...item, algorithm: "R"})) };
  expect(buildCoachCaseInsights([fixture("x")], [], NOW, tampered)).toMatchObject({ verifiedTraces: 1, ollSamples: 0, pllSamples: 1 });
});

it("limits newest candidates and respects cancellation", async () => {
  const input = Array.from({ length: 150 }, (_, i) => ({ ...fixture("x" + i), createdAt: NOW - i }));
  const candidates = coachCaseCandidates(input, [], NOW);
  expect(candidates).toHaveLength(120);
  expect(candidates.at(-1)?.id).toBe("x119");
  expect(await analyzeCoachCaseCandidates(candidates, catalog, () => true)).toBeNull();
});

it("requires enough independent same-family comparisons, plus both ratio and absolute difference", () => {
  const make = (family: "oll" | "pll", id: string, ms: number, n: number): CoachCaseSample[] =>
    Array.from({ length: n }, () => ({ family, id, name: id, ms }));
  const base = [...make("oll", "a", 1000, 3), ...make("oll", "b", 1000, 2), ...make("pll", "z", 100, 10)];
  expect(rankCoachCaseSamples([...base, ...make("oll", "target", 1600, 2)]).priorities).toEqual([]);
  expect(rankCoachCaseSamples([...base, ...make("oll", "target", 1300, 3)]).priorities).toEqual([]);
  expect(rankCoachCaseSamples([...make("oll", "a", 1000, 5), ...make("oll", "target", 1600, 3)]).priorities).toEqual([]);
  expect(rankCoachCaseSamples([...base, ...make("oll", "target", 1400, 3)]).priorities).toEqual([
    expect.objectContaining({ id: "target", peerMedianMs: 1000, peerCases: 2, peerSamples: 5 }),
  ]);
});
