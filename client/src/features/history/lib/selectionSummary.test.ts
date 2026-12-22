import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { selectionSummary } from "./selectionSummary";

const solve = (elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}) => ({ elapsedMs, penalty: "none", eventId: "333", ...extra }) as SolveHistoryEntry;

describe("selectionSummary", () => {
  it("tính trung bình và lượt tốt nhất, +2 cộng vào, DNF chỉ đếm riêng", () => {
    expect(selectionSummary([solve(10_000), solve(11_000, { penalty: "+2" }), solve(5_000, { penalty: "DNF" })])).toEqual({ mean: 11_500, best: 10_000, dnf: 1 });
  });

  it("không tính khi chỉ một lượt, trộn loại Rubik hoặc toàn DNF", () => {
    expect(selectionSummary([solve(10_000)])).toBeNull();
    expect(selectionSummary([solve(10_000), solve(20_000, { eventId: "333oh" })])).toBeNull();
    expect(selectionSummary([solve(1, { penalty: "DNF" }), solve(2, { penalty: "DNF" })])).toBeNull();
  });
});
