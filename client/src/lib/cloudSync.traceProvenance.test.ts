import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { applyCfopCloudState, cloudUploadState, createCfopCloudState, MAX_CLOUD_MOVE_TRACES, mergeCfopCloudStates, parseCfopCloudState } from "./cloudSync";
import { importSolveHistory, readSolveHistory, updateSolveHistory, type SolveHistoryEntry } from "./solveHistory";
import { stateFromScramble, applyFastMoves, isSolvedAnyOrientation } from "./fastCube";
import { deriveMarks, marksToSplits } from "@/features/timer/lib/solveMarks";
import { phaseTrend } from "@/features/history/lib/phaseTrend";
import { recognitionOf } from "@/features/history/lib/recognitionSummary";

const NOW = 1_800_000_000_000;
const input = "R U F";
const moves = ["F'", "U'", "R'"];
const times = [0, 500, 1000];
const trace: SolveHistoryEntry = {
  id: "trace", createdAt: NOW - 10000, elapsedMs: 1000, inspectionMs: 0,
  input, inputKind: "scramble", solution: moves.join(" "), moves: moves.length, moveTimes: times,
  eventId: "333", source: "smartcube", penalty: "none", note: "old note", tags: [],
  phaseSplits: marksToSplits(deriveMarks(input, moves)!, times),
};
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Date, "now").mockReturnValue(NOW - 1000);
});
afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

it("does not revive cleared trace timing when a newer scramble edit merges an old snapshot of the same solution", () => {
  importSolveHistory({ entries: [trace] });
  const stale = createCfopCloudState();
  expect(stale.timer[0].moveTimes).toEqual(times);
  expect(phaseTrend(readSolveHistory())).toHaveLength(1);
  expect(recognitionOf(readSolveHistory()[0])).not.toBeNull();
  vi.mocked(Date.now).mockReturnValue(NOW);
  const newInput = input + " R R'";
  // This is a real valid equivalent scramble edit, not an unsolved or
  // invalid record. The explicit edit still deliberately invalidates its trace.
  expect(stateFromScramble(newInput)).toBe(stateFromScramble(input));
  expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(newInput), trace.solution))).toBe(true);
  const [edited] = updateSolveHistory(trace.id, { input: newInput, note: "edited note" });
  expect(edited).toMatchObject({ input: newInput, solution: trace.solution, note: "edited note", updatedAt: NOW, phaseSplits: [] });
  expect(edited.moveTimes).toBeUndefined();
  expect(phaseTrend(readSolveHistory())).toEqual([]);
  expect(recognitionOf(edited)).toBeNull();
  const current = createCfopCloudState();
  const mergedLocal = mergeCfopCloudStates(current, stale, NOW + 1);
  const mergedRemote = mergeCfopCloudStates(stale, current, NOW + 1);
  for (const merged of [mergedLocal, mergedRemote]) {
    expect(merged.timer).toHaveLength(1);
    expect(merged.timer[0]).toMatchObject({ input: newInput, solution: trace.solution, note: "edited note", updatedAt: NOW, phaseSplits: [] });
    expect.soft(merged.timer[0].moveTimes).toBeUndefined();
    expect.soft(phaseTrend(merged.timer)).toEqual([]);
    expect.soft(recognitionOf(merged.timer[0])).toBeNull();
    expect(merged.timer[0].id).toBe(trace.id);
    expect(merged.timer[0].createdAt).toBe(trace.createdAt);
  }
  applyCfopCloudState(mergedLocal);
  const [after] = readSolveHistory();
  expect(after.input).toBe(newInput);
  expect(after.note).toBe("edited note");
  expect(after.phaseSplits).toEqual([]);
  expect.soft(after.moveTimes).toBeUndefined();
  expect(readSolveHistory()).toHaveLength(1);
});

it("keeps genuine same-record trace when the newer replica only lost timing through quota compaction", () => {
  importSolveHistory({ entries: [trace] });
  const original = createCfopCloudState();
  vi.mocked(Date.now).mockReturnValue(NOW);
  const [edited] = updateSolveHistory(trace.id, { note: "metadata edit", penalty: "+2" });
  expect(edited.moveTimes).toEqual(times);
  const current = createCfopCloudState();
  current.timer.push(...Array.from({ length: MAX_CLOUD_MOVE_TRACES }, (_, index) => ({
    ...trace, id: `recent-${index}`, createdAt: NOW - index,
  })));
  const compacted = cloudUploadState(current);
  expect(compacted.timer).toHaveLength(MAX_CLOUD_MOVE_TRACES + 1);
  expect(compacted.timer.find(row => row.id === trace.id)?.moveTimes).toBeUndefined();
  for (const merged of [mergeCfopCloudStates(original, compacted), mergeCfopCloudStates(compacted, original)]) {
    expect(merged.timer).toHaveLength(MAX_CLOUD_MOVE_TRACES + 1);
    expect(merged.timer.find(row => row.id === trace.id)).toMatchObject({
      id: trace.id, createdAt: trace.createdAt, input, solution: trace.solution, note: "metadata edit", penalty: "+2", moveTimes: times, updatedAt: NOW,
    });
  }
});


it.each([
  ["different source", { source: "video" }],
  ["different event", { eventId: "333oh" }],
  ["different input kind", { inputKind: "state", input: stateFromScramble(input) }],
  ["different record creation time", { createdAt: NOW - 20000 }],
] as const)("does not borrow trace timing across %s", (_name, changed) => {
  importSolveHistory({ entries: [trace] });
  const previous = createCfopCloudState();
  localStorage.clear();
  vi.mocked(Date.now).mockReturnValue(NOW);
  const replacement = { ...trace, ...changed, moveTimes: undefined, phaseSplits: [], updatedAt: NOW };
  importSolveHistory({ entries: [replacement] });
  const current = createCfopCloudState();
  for (const merged of [mergeCfopCloudStates(current, previous), mergeCfopCloudStates(previous, current)]) {
    expect(merged.timer).toHaveLength(1);
    expect(merged.timer[0]).toMatchObject({ ...changed, id: trace.id, updatedAt: NOW, phaseSplits: [] });
    expect(merged.timer[0].solution).toBe(trace.solution);
    expect(merged.timer[0].moveTimes).toBeUndefined();
    applyCfopCloudState(merged);
    expect(readSolveHistory()).toHaveLength(1);
    expect(readSolveHistory()[0]).toMatchObject({ ...changed, id: trace.id, updatedAt: NOW, phaseSplits: [] });
    expect(readSolveHistory()[0].moveTimes).toBeUndefined();
  }
});

it("retains matching trace across canonical scramble formatting and metadata edits", () => {
  importSolveHistory({ entries: [trace] });
  const previous = createCfopCloudState();
  vi.mocked(Date.now).mockReturnValue(NOW);
  const formatted = " R1    U\nF ";
  const [edited] = updateSolveHistory(trace.id, { input: formatted, note: "formatted" });
  expect(edited.moveTimes).toEqual(times);
  const current = createCfopCloudState();
  const compacted = { ...current, timer: current.timer.map(({ moveTimes: _removed, ...row }) => row) };
  for (const merged of [mergeCfopCloudStates(previous, compacted), mergeCfopCloudStates(compacted, previous)]) {
    expect(merged.timer).toHaveLength(1);
    expect(merged.timer[0]).toMatchObject({ id: trace.id, input: formatted, note: "formatted", moveTimes: times, updatedAt: NOW });
    expect(merged.timer[0].phaseSplits).toEqual(trace.phaseSplits);
  }
});


it.each([
  ["older null input", { input: null }, {}],
  ["newer null input", {}, { input: null }],
  ["older numeric input", { input: 42 }, {}],
  ["newer object input", {}, { input: { notation: input } }],
  ["both null solutions", { solution: null }, { solution: null }],
  ["both numeric solutions", { solution: 42 }, { solution: 42 }],
  ["both invalid input kinds", { inputKind: "unknown" }, { inputKind: "unknown" }],
  ["both missing input kinds", { inputKind: undefined }, { inputKind: undefined }],
  ["both invalid sources", { source: "unknown" }, { source: "unknown" }],
  ["both null sources", { source: null }, { source: null }],
  ["invalid event masquerading as default", { eventId: "unknown" }, {}],
] as const)("does not interrupt cloud merge or borrow trace for %s", (_name, olderChanges, newerChanges) => {
  const base = createCfopCloudState();
  const olderRow = { ...trace, ...olderChanges };
  const newerRow = { ...trace, moveTimes: undefined, phaseSplits: [], ...newerChanges, updatedAt: NOW };
  const unrelated = { ...trace, id: "unrelated", createdAt: NOW - 5000 };
  // The persisted cloud envelope accepts legacy/unvalidated timer row fields.
  // Exercise the actual parser, then merge in each sync direction.
  const previous = parseCfopCloudState(JSON.parse(JSON.stringify({ ...base, timer: [olderRow, unrelated] })))!;
  const current = parseCfopCloudState(JSON.parse(JSON.stringify({ ...base, timer: [newerRow] })))!;
  expect(previous).not.toBeNull();
  expect(current).not.toBeNull();
  for (const [local, remote] of [[previous, current], [current, previous]]) {
    const merged = mergeCfopCloudStates(local, remote);
    expect(merged.timer).toHaveLength(2);
    expect(merged.timer.find(row => row.id === trace.id)).toEqual(current.timer[0]);
    expect(merged.timer.find(row => row.id === "unrelated")).toEqual(unrelated);
    applyCfopCloudState(merged);
    expect(readSolveHistory().find(row => row.id === "unrelated")).toMatchObject(unrelated);
    expect(readSolveHistory()).toHaveLength(2);
    expect(readSolveHistory().find(row => row.id === trace.id)?.moveTimes).toBeUndefined();
  }
});

it("retains a genuine matching legacy trace with unspecified source and default event", () => {
  const base = createCfopCloudState();
  const oldRow = { ...trace, source: undefined, eventId: undefined };
  const newerRow = { ...oldRow, moveTimes: undefined, eventId: "333", note: "legacy note", updatedAt: NOW };
  const previous = parseCfopCloudState(JSON.parse(JSON.stringify({ ...base, timer: [oldRow] })))!;
  const current = parseCfopCloudState(JSON.parse(JSON.stringify({ ...base, timer: [newerRow] })))!;
  for (const [local, remote] of [[previous, current], [current, previous]]) {
    const merged = mergeCfopCloudStates(local, remote);
    expect(merged.timer).toHaveLength(1);
    expect(merged.timer[0]).toMatchObject({ id: trace.id, eventId: "333", note: "legacy note", updatedAt: NOW, moveTimes: times });
  }
});
