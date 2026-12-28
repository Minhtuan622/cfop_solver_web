import { describe, expect, it, vi } from "vitest";
import { Alg } from "cubing/alg";
import { randomScrambleForEvent } from "cubing/scramble";
import { SOLVED_FAST_STATE, stateFromScramble } from "./fastCube";
import { DEFAULT_TIMER_EVENT, fallbackTimerScramble, filterTimerEventEntries, generateTimerScramble, isThreeByThreeEvent, isTimerEventId, normalizeTimerEventId, timerEventLabel, timerPreviewPuzzleId } from "./timerEvents";

vi.mock("cubing/scramble", async importOriginal => {
  const actual = await importOriginal<typeof import("cubing/scramble")>();
  return { ...actual, randomScrambleForEvent: vi.fn(actual.randomScrambleForEvent) };
});

// 3×3 random-state scrambles must use legal face turns and require at least
// two moves to solve. A long word may still describe a trivial physical state.
const single333Turns = [..."URFDLB"].flatMap(face => ["", "2", "'"].map(suffix => face + suffix));
const trivial333States = new Set([SOLVED_FAST_STATE, ...single333Turns.map(stateFromScramble)]);

function isUsable333Scramble(text: string) {
  const moves = text.trim().split(/\s+/);
  return moves.every(move => /^[URFDLB]['2]?$/.test(move))
    && !trivial333States.has(stateFromScramble(text));
}

describe("timer events", () => {
  it("recognizes supported event IDs and defaults missing legacy history to 3×3", () => {
    expect(isTimerEventId("444")).toBe(true);
    expect(isTimerEventId("444bf")).toBe(true);
    expect(isTimerEventId("555bf")).toBe(true);
    expect(isTimerEventId("fto")).toBe(true);
    expect(isTimerEventId("invalid")).toBe(false);
    expect(normalizeTimerEventId(undefined)).toBe(DEFAULT_TIMER_EVENT);
    expect(normalizeTimerEventId("invalid")).toBe(DEFAULT_TIMER_EVENT);
  });

  it("keeps CFOP-only tooling exclusive to 3×3 and labels WCA events", () => {
    expect(isThreeByThreeEvent("333")).toBe(true);
    expect(isThreeByThreeEvent("333oh")).toBe(true);
    expect(isThreeByThreeEvent("333bf")).toBe(true);
    expect(isThreeByThreeEvent("333fm")).toBe(true);
    expect(isThreeByThreeEvent("333mbf")).toBe(true);
    expect(isThreeByThreeEvent("444bf")).toBe(false);
    expect(isThreeByThreeEvent("555bf")).toBe(false);
    expect(isThreeByThreeEvent("pyram")).toBe(false);
    expect(isThreeByThreeEvent("fto")).toBe(false);
    expect(timerEventLabel("333oh", "vi")).toBe("3×3 OH");
    expect(timerEventLabel("333bf", "en")).toBe("3×3 BLD");
    expect(timerEventLabel("444bf", "vi")).toBe("4×4 BLD");
    expect(timerEventLabel("555bf", "en")).toBe("5×5 BLD");
    expect(timerEventLabel("fto", "vi")).toBe("FTO");
    expect(timerEventLabel("sq1", "vi")).toBe("Square-1");
  });

  it("separates current event records and treats untagged legacy solves as 3×3", () => {
    const entries = [{ id: "legacy" }, { id: "two", eventId: "222" }, { id: "four", eventId: "444" }];
    expect(filterTimerEventEntries(entries, "333").map((entry) => entry.id)).toEqual(["legacy"]);
    expect(filterTimerEventEntries(entries, "444").map((entry) => entry.id)).toEqual(["four"]);
  });

  it("maps supported visual previews to their cubing.js puzzle IDs", () => {
    expect(timerPreviewPuzzleId("222")).toBe("2x2x2");
    expect(timerPreviewPuzzleId("333")).toBe("3x3x3");
    expect(timerPreviewPuzzleId("333oh")).toBe("3x3x3");
    expect(timerPreviewPuzzleId("333bf")).toBe("3x3x3");
    expect(timerPreviewPuzzleId("333fm")).toBe("3x3x3");
    expect(timerPreviewPuzzleId("333mbf")).toBe("3x3x3");
    expect(timerPreviewPuzzleId("pyram")).toBe("pyraminx");
    expect(timerPreviewPuzzleId("skewb")).toBe("skewb");
    expect(timerPreviewPuzzleId("minx")).toBe("megaminx");
    expect(timerPreviewPuzzleId("fto")).toBe("fto");
    expect(timerPreviewPuzzleId("sq1")).toBe("square1");
    expect(timerPreviewPuzzleId("clock")).toBe("clock");
    expect(timerPreviewPuzzleId("444")).toBe("4x4x4");
    expect(timerPreviewPuzzleId("444bf")).toBe("4x4x4");
    expect(timerPreviewPuzzleId("555")).toBe("5x5x5");
    expect(timerPreviewPuzzleId("555bf")).toBe("5x5x5");
    expect(timerPreviewPuzzleId("666")).toBe("6x6x6");
    expect(timerPreviewPuzzleId("777")).toBe("7x7x7");
  });

  it("returns a legal nontrivial scramble from the 3×3 generator", async () => {
    const scramble = await generateTimerScramble("333");
    expect(isUsable333Scramble(scramble)).toBe(true);
  });

  it("accepts a short legitimate random-state 3×3 scramble without falling back", async () => {
    // Observed output of cubing.js 0.66.1 (15 moves). Written move count is
    // not a measure of the minimum number of moves required to solve a state.
    const short = "L2 D2 R' F2 R F2 L U' F' L U2 B L' F R'";
    const generator = vi.mocked(randomScrambleForEvent);
    generator.mockClear();
    generator.mockResolvedValueOnce(new Alg(short));
    const scramble = await generateTimerScramble("333");
    expect(generator).toHaveBeenCalledExactlyOnceWith("333");
    expect(scramble).toBe(short);
    expect(isUsable333Scramble(scramble)).toBe(true);
  });

  it("rejects malformed notation and solved or one-turn states regardless of written length", () => {
    const padding = Array(10).fill("R R'").join(" ");
    expect(trivial333States.size).toBe(19);
    for (const text of ["", "R U invalid", "R R'", padding, ...single333Turns, ...single333Turns.map(turn => `${padding} ${turn}`)]) {
      expect(isUsable333Scramble(text), text).toBe(false);
    }
    expect(isUsable333Scramble("R U")).toBe(true);
  });

  it("tự sinh 2×2, 6×6 và Clock theo định dạng TNoodle (WCA)", async () => {
    const two = (await generateTimerScramble("222")).split(" ");
    expect(two.every(move => /^[RUF]['2]?$/.test(move))).toBe(true);
    const six = (await generateTimerScramble("666")).split(" ");
    expect(six).toHaveLength(80);
    expect(six.filter(move => move.startsWith("3")).every(move => /^3[URF]w/.test(move))).toBe(true);
    const clock = (await generateTimerScramble("clock")).split(" ");
    expect(clock.slice(0, 9).map(move => move.replace(/[0-6][+-]$/, ""))).toEqual(["UR", "DR", "DL", "UL", "U", "R", "D", "L", "ALL"]);
    expect(clock[9]).toBe("y2");
  });

  it("has a non-empty local fallback for every event in the selector", () => {
    for (const eventId of ["222", "333", "333oh", "333bf", "333fm", "333mbf", "444", "444bf", "555", "555bf", "666", "777", "pyram", "skewb", "minx", "fto", "sq1", "clock"] as const) {
      expect(fallbackTimerScramble(eventId), eventId).not.toBe("");
    }
  });
});
