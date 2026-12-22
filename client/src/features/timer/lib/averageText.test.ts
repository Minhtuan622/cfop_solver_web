import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { averageText } from "./averageText";

const solve = (id: string, elapsedMs: number, input: string, penalty: SolveHistoryEntry["penalty"] = "none") =>
  ({ id, elapsedMs, penalty, input, inputKind: "scramble" }) as SolveHistoryEntry;

describe("averageText", () => {
  it("lists solves oldest first with trimmed ones in brackets", () => {
    const newestFirst = [solve("c", 12_000, "R U", "+2"), solve("b", 9_000, "F  R"), solve("a", 75_000, "L D")];
    const lines = averageText("Ao5: 11.00", newestFirst, { b: "best", a: "worst" }).split("\n");
    expect(lines).toHaveLength(5);
    expect(lines[0]).toBe("Ao5: 11.00");
    expect(lines[2]).toMatch(/^1\. \(01:15\.\d+\) {3}L D$/);
    expect(lines[3]).toMatch(/^2\. \(09\.\d+\) {3}F R$/);
    expect(lines[4]).toMatch(/^3\. 14\.\d+.* {3}R U$/);
  });
});
