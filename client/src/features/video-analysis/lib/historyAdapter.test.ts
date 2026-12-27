import { beforeEach, describe, expect, it } from "vitest";
import kit from "../../../../../scripts/video-analysis/kits/kit-v1.json";
import { addSolveHistory, readSolveHistory } from "@/lib/solveHistory";
import { analyzeSolve, identifySolveCases } from "@/features/timer/lib/solveAnalysis";
import { deriveMarks } from "@/features/timer/lib/solveMarks";
import { sessionToHistoryEntry } from "./historyAdapter";
import { EMPTY_SESSION, manualSessionSchema, type ManualSession } from "./manualSession";
import { videoMetrics } from "./videoMetrics";
import { replayTimingValid } from "./replayCursor";
import { phaseTrend } from "@/features/history/lib/phaseTrend";
import { createRecordedLabel, type KitItem } from "./recordingKit";

/** Phiên dựng từ một lượt trong bộ kịch bản: mỗi move cách nhau 300ms, bắt đầu ở 1s. */
function sessionFromKit(item: KitItem, stepMs = 300): ManualSession {
  const label = createRecordedLabel(item);
  const moves = label.moves.map((move, index) => ({ move: move.move, startMs: 1000 + (index + 1) * stepMs, endMs: 1000 + (index + 1) * stepMs, confidence: 1 }));
  return { ...EMPTY_SESSION, scramble: item.scramble, inspection: item.inspection, startMs: 1000, endMs: moves.at(-1)!.endMs + 200, moves };
}

const ITEM = kit.items[0] as KitItem;

beforeEach(() => window.localStorage.clear());

describe("sessionToHistoryEntry", () => {
  it("refuses sessions that cannot be saved", () => {
    expect(sessionToHistoryEntry(EMPTY_SESSION)).toBeNull();
    const session = sessionFromKit(ITEM);
    expect(sessionToHistoryEntry({ ...session, moves: session.moves.slice(0, -1) })).toBeNull();
  });

  it("stores centre-fixed face turns in the WCA frame and times from the start mark", () => {
    const session = sessionFromKit(ITEM);
    const entry = sessionToHistoryEntry(session)!;
    const solution = entry.solution.split(" ");
    expect(ITEM.scramble).toBe("R L' U F2 D U' R D R2 L D F2 B2 D R L2 D2 U R2 F' B2");
    expect(solution.slice(0, 5)).toEqual(["U2", "L", "U'", "L'", "B2"]);
    expect(solution).toHaveLength(session.moves.length);
    expect(entry.moveTimes).toHaveLength(solution.length);
    expect(entry.moveTimes!.slice(0, 2)).toEqual([300, 600]);
    expect(entry.elapsedMs).toBe(session.endMs! - 1000);
    expect(entry).toMatchObject({ input: ITEM.scramble, inputKind: "scramble", eventId: "333", source: "video", inspectionMs: 0 });
    expect(entry.moves).toBe(solution.length);
    expect(entry.solution).not.toMatch(/[xyz]/);
  });

  it("expands slices into face turns that share the move's time", () => {
    const entry = sessionToHistoryEntry({
      ...EMPTY_SESSION,
      scramble: "R U",
      inspection: "",
      startMs: 0,
      endMs: 1000,
      moves: [
        { move: "U'", startMs: 100, endMs: 100, confidence: 1 },
        { move: "M", startMs: 400, endMs: 400, confidence: 1 },
        { move: "M'", startMs: 600, endMs: 600, confidence: 1 },
        { move: "R'", startMs: 800, endMs: 800, confidence: 1 },
      ],
    })!;
    expect(entry.solution).toBe("U' R L' R' L R'");
    expect(entry.moveTimes).toEqual([100, 400, 400, 600, 600, 800]);
  });

  it.each(["outside marks", "reversed order", "overlap", "start before mark"] as const)(
    "keeps the supplied marked total and notation, but no false history timing for %s",
    kind => {
      const valid = sessionFromKit(ITEM);
      const moves = valid.moves.map(move => ({ ...move }));
      let startMs = valid.startMs!;
      if (kind === "outside marks") startMs += 500;
      if (kind === "reversed order") [moves[0].startMs, moves[0].endMs] = [moves[1].endMs + 50, moves[1].endMs + 50];
      if (kind === "overlap") moves[1].startMs = moves[0].endMs - 100;
      if (kind === "start before mark") moves[0].startMs = startMs - 100;
      // Shared/imported JSON can pass individual interval schema validation
      // while containing contradictory timing across the whole session.
      const session = manualSessionSchema.parse({ ...valid, startMs, moves });
      expect(videoMetrics(session).timingValid).toBe(false);
      if (kind === "reversed order" || kind === "overlap") expect(replayTimingValid(session.moves)).toBe(false);
      const expected = sessionToHistoryEntry(valid)!;
      const draft = sessionToHistoryEntry(session)!;
      expect(draft).toMatchObject({ source: "video", input: expected.input, solution: expected.solution,
        moves: expected.moves, elapsedMs: Math.round(session.endMs! - startMs), phaseSplits: [] });
      expect(draft.moveTimes).toBeUndefined();
      addSolveHistory(draft);
      const stored = readSolveHistory()[0]!;
      expect(stored.moveTimes).toBeUndefined();
      expect(phaseTrend([stored])).toEqual([]);
    }
  );

  it("rejects a sub-millisecond imported total instead of saving a zero-ms solve", () => {
    const valid = sessionFromKit(ITEM);
    const session = manualSessionSchema.parse({ ...valid, endMs: valid.startMs! + 0.1 });
    expect(videoMetrics(session).markedDurationMs).toBeNull();
    expect(sessionToHistoryEntry(session)).toBeNull();
  });

  it("preserves legitimate adjacent intervals and equal-time manual point groups without timing drift", () => {
    const session: ManualSession = {
      ...EMPTY_SESSION, scramble: "R U", inspection: "", startMs: 1000, endMs: 2000,
      moves: [
        { move: "U'", startMs: 1000, endMs: 1200, confidence: 1 },
        { move: "R'", startMs: 1200, endMs: 1600, confidence: 1 },
      ],
    };
    expect(videoMetrics(session).timingValid).toBe(true);
    expect(sessionToHistoryEntry(session)?.moveTimes).toEqual([200, 600]);
    const point = { ...session, moves: session.moves.map(move => ({ ...move, startMs: 1500, endMs: 1500 })) };
    expect(videoMetrics(point).timingValid).toBe(true);
    expect(sessionToHistoryEntry(point)?.moveTimes).toEqual([500, 500]);
    expect(sessionToHistoryEntry(point)?.elapsedMs).toBe(1000);
  });

  it("derives Cross, F2L, OLL and PLL splits from the moves", () => {
    const entry = sessionToHistoryEntry(sessionFromKit(ITEM))!;
    expect(entry.phaseSplits.map(split => split.phase)).toEqual(["Cross", "F2L", "OLL", "PLL"]);
    const sum = entry.phaseSplits.reduce((total, split) => total + split.elapsedMs, 0);
    expect(sum).toBe(entry.moveTimes!.at(-1));
  });

  it.each(kit.items.map(item => [item.id, item as KitItem] as const))(
    "gives the Timer analysis the same phases and cases as the recording kit script for %s",
    (_id, item) => {
      const entry = sessionToHistoryEntry(sessionFromKit(item))!;
      const moves = entry.solution.split(" ");
      const marks = deriveMarks(entry.input, moves);
      expect(marks).not.toBeNull();
      const analysis = analyzeSolve({ moves, moveTimes: entry.moveTimes!, phaseSplits: entry.phaseSplits, marks });
      expect(analysis?.phases.map(phase => phase.phase)).toEqual(["Cross", "F2L", "OLL", "PLL"]);
      expect(analysis!.totalTurns).toBeGreaterThan(0);
      expect(analysis!.rotations).toBe(0);
    }
  );

  it("survives a round trip through the solve history", () => {
    const entry = sessionToHistoryEntry(sessionFromKit(ITEM))!;
    const saved = addSolveHistory(entry);
    const [stored] = readSolveHistory();
    expect(stored.id).toBe(saved.id);
    expect(stored.source).toBe("video");
    expect(stored.moveTimes).toEqual(entry.moveTimes);
    expect(stored.solution).toBe(entry.solution);
  });

  it("names the OLL case the solver chose", async () => {
    const { CFOP_CATALOG } = await import("@/features/cfop/lib/cfopCatalog");
    const entry = sessionToHistoryEntry(sessionFromKit(ITEM))!;
    const moves = entry.solution.split(" ");
    const marks = deriveMarks(entry.input, moves);
    const analysis = analyzeSolve({ moves, moveTimes: entry.moveTimes!, phaseSplits: entry.phaseSplits, marks })!;
    const cases = identifySolveCases(entry.input, moves, analysis, {
      oll: CFOP_CATALOG.filter(item => item.family === "oll"),
      pll: CFOP_CATALOG.filter(item => item.family === "pll"),
    });
    const expectedOll = ITEM.phases.find(phase => phase.name === "oll")?.caseId;
    expect(cases?.oll?.id).toBe(`OLL-${expectedOll}`);
    // PLL naming depends on the catalog frame (known limitation shared with smart-cube entries); not asserted here.
  });
});
