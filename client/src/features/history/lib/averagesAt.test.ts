import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { averagesAt } from "./averagesAt";

const solve = (id: string, createdAt: number, elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id, createdAt, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble", moves: 0, penalty: "none",
  solution: "", note: "", tags: [], phaseSplits: [], eventId: "333", ...extra,
});

describe("averagesAt", () => {
  it("tính ao5 kết thúc ở lượt đã chọn, bỏ lượt khác loại Rubik", () => {
    const entries = [
      solve("a", 1, 10_000), solve("b", 2, 11_000), solve("oh", 3, 30_000, { eventId: "333oh" }),
      solve("c", 4, 12_000), solve("d", 5, 13_000), solve("e", 6, 14_000), solve("f", 7, 9_000),
    ].reverse();
    expect(averagesAt(entries, entries.find(entry => entry.id === "e")!)).toEqual({ ao5: 12_000, ao12: undefined });
    expect(averagesAt(entries, entries.find(entry => entry.id === "f")!)?.ao5).toBe(12_000);
    expect(averagesAt(entries, entries.find(entry => entry.id === "d")!)?.ao5).toBeUndefined();
  });

  it("không tính cho FMC", () => {
    const fmc = solve("x", 1, 30, { fmc: { timeUsedMs: 0, notes: "" } });
    expect(averagesAt([fmc], fmc)).toBeNull();
  });
});
