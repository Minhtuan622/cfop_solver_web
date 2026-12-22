import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { behindBest } from "./averagesAt";

const solve = (id: string, elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}) =>
  ({ id, elapsedMs, penalty: "none", eventId: "333", ...extra }) as SolveHistoryEntry;

describe("behindBest", () => {
  it("so với PB cùng loại, tính cả +2 và bỏ qua DNF", () => {
    const item = solve("a", 11_000, { penalty: "+2" });
    const entries = [item, solve("b", 10_000), solve("c", 5_000, { penalty: "DNF" }), solve("d", 1_000, { eventId: "222" })];
    expect(behindBest(entries, item)).toBe(3_000);
    expect(behindBest(entries, entries[1])).toBe(0);
    expect(behindBest(entries, entries[2])).toBeNull();
    const near = solve("e", 10_009);
    expect(behindBest([near, solve("f", 10_001)], near)).toBe(0);
  });
});
