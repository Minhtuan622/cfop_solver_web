import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { solveListText } from "./solveText";

const solve = (createdAt: number, elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}) =>
  ({ createdAt, elapsedMs, penalty: "none", eventId: "333", inputKind: "scramble", input: "R U", ...extra }) as SolveHistoryEntry;

describe("solveListText", () => {
  it("xếp cũ trước mới sau, ghi +2, DNF và bỏ scramble khi là trạng thái", () => {
    const text = solveListText([solve(3, 11_000, { penalty: "DNF" }), solve(1, 10_000, { penalty: "+2" }), solve(2, 62_000, { inputKind: "state" })], "Ba lượt");
    expect(text).toBe("Ba lượt\n1. 12.00+ R U\n2. 01:02.00\n3. DNF R U");
  });
});
