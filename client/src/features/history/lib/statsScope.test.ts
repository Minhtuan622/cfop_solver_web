import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { statsScope } from "./statsScope";

const solve = (id: string, eventId: string): SolveHistoryEntry => ({
  id, createdAt: 1, elapsedMs: 10_000, inspectionMs: 0, input: "", inputKind: "scramble", moves: 0, penalty: "none",
  solution: "", note: "", tags: [], phaseSplits: [], eventId,
});

describe("statsScope", () => {
  it("một loại Rubik thì dùng nguyên danh sách", () => {
    expect(statsScope([solve("a", "333"), solve("b", "333")])).toBeNull();
    expect(statsScope([])).toBeNull();
  });

  it("nhiều loại thì lấy loại có nhiều lượt nhất, hoà thì lấy loại mới hơn", () => {
    const scope = statsScope([solve("a", "666"), solve("b", "333"), solve("c", "333")]);
    expect(scope?.event).toBe("333");
    expect(scope?.entries.map(entry => entry.id)).toEqual(["b", "c"]);
    expect(statsScope([solve("a", "666"), solve("b", "333")])?.event).toBe("666");
  });
});
