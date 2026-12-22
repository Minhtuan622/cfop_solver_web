import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { recordMarks } from "./recordMarks";

const solve = (id: string, createdAt: number, elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id, createdAt, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble", moves: 0, penalty: "none",
  solution: "", note: "", tags: [], phaseSplits: [], eventId: "333", ...extra,
});

describe("recordMarks", () => {
  it("đánh dấu lượt phá kỷ lục single và lượt chốt ao5 kỷ lục, riêng từng loại Rubik", () => {
    const entries = [
      solve("a", 1, 12_000), solve("b", 2, 13_000), solve("c", 3, 11_000), solve("d", 4, 12_500), solve("e", 5, 12_200),
      solve("f", 6, 11_800), solve("g", 7, 11_500, { penalty: "+2" }), solve("h", 8, 10_900),
      solve("oh", 9, 20_000, { eventId: "333oh" }),
    ];
    const marks = recordMarks(entries.reverse());
    expect(marks.get("a")).toEqual(["single"]);
    expect(marks.get("b")).toBeUndefined();
    expect(marks.get("c")).toEqual(["single"]);
    expect(marks.get("e")).toEqual(["ao5"]);
    expect(marks.get("f")).toEqual(["ao5"]);
    expect(marks.get("h")).toEqual(["single"]);
    expect(marks.get("oh")).toEqual(["single"]);
  });
});
