import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { paceOf } from "./pace";

const solve = (elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}) =>
  ({ id: String(elapsedMs), createdAt: 1, elapsedMs, penalty: "none", phaseSplits: [], ...extra }) as SolveHistoryEntry;

describe("linh vật chạy theo kỷ lục", () => {
  it("lấy single tốt nhất, tính +2, bỏ DNF và phiên luyện", () => {
    const entries = [solve(9_000, { penalty: "DNF" }), solve(10_000, { penalty: "+2" }), solve(11_000), solve(8_000, { sessionId: "drill" })];
    expect(paceOf(entries, "333", new Set(["drill"]))?.ms).toBe(11_000);
  });

  it("dùng mốc giai đoạn của chính lượt kỷ lục khi có đủ", () => {
    const phaseSplits = (["Cross", "F2L", "OLL", "PLL"] as const).map((phase, index) => ({ phase, markedAtMs: (index + 1) * 2_500, elapsedMs: 2_500 }));
    expect(paceOf([solve(10_000, { phaseSplits })], "333")?.phases.map(phase => phase.end)).toEqual([0.25, 0.5, 0.75, 1]);
    expect(paceOf([solve(10_000)], "333")?.phases[0]?.end).toBe(0.12);
  });

  it("không chạy đua khi chưa có kỷ lục, FMC, MBLD; khối khác không chia giai đoạn", () => {
    expect(paceOf([], "333")).toBeNull();
    expect(paceOf([solve(10_000)], "333fm")).toBeNull();
    expect(paceOf([solve(10_000)], "333mbf")).toBeNull();
    expect(paceOf([solve(10_000)], "222")?.phases).toEqual([]);
  });
});
