import { describe, expect, it } from "vitest";
import { recordedInWcaFrame, validateEntrySolution } from "./entrySolution";
import type { SolveHistoryEntry } from "./solveHistory";

const entry = (source: SolveHistoryEntry["source"]) =>
  ({ input: "R U", inputKind: "scramble", eventId: "333", source, moves: 0, solution: "" }) as SolveHistoryEntry;

describe("validateEntrySolution: thế cầm của lời giải", () => {
  it("lời giải gõ tay viết theo thế màu cross (trắng) ở đáy", async () => {
    expect((await validateEntrySolution(entry("manual"), "D' L'")).ok).toBe(true);
    expect((await validateEntrySolution(entry("manual"), "U' R'")).ok).toBe(false);
  });

  it("lời giải smart cube ghi theo thế WCA nên sửa lượt vẫn lưu được", async () => {
    expect((await validateEntrySolution(entry("smartcube"), "U' R'")).ok).toBe(true);
  });
  it("video adapter records center-fixed WCA notation; manual studio frame remains distinct", async () => {
    expect(recordedInWcaFrame(entry("video"))).toBe(true);
    expect((await validateEntrySolution(entry("video"), "U' R'")).ok).toBe(true);
    expect((await validateEntrySolution(entry("video"), "D' L'")).ok).toBe(false);
    expect(recordedInWcaFrame(entry("manual"))).toBe(false);
    expect(recordedInWcaFrame({ source: "video", inputKind: "state" })).toBe(false);
  });
});
