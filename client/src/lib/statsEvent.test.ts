import { beforeEach, describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "./solveHistory";
import { pickStatsEvent, statsEvents, writeStatsEvent } from "./statsEvent";

const solve = (eventId: string, extra: Partial<SolveHistoryEntry> = {}) => ({ eventId, ...extra }) as SolveHistoryEntry;

beforeEach(() => localStorage.clear());

describe("statsEvent", () => {
  it("xếp loại giải nhiều nhất trước, bỏ FMC và nhiều khối BLD", () => {
    const entries = [solve("333"), solve("666"), solve("666"), solve("333fm", { fmc: { timeUsedMs: 0, notes: "" } }), solve("333mbf", { multiBlind: { attempted: 2, solved: 2 } })];
    expect(statsEvents(entries)).toEqual(["666", "333"]);
  });

  it("ưu tiên lựa chọn đã lưu, rồi 3x3, rồi loại nhiều nhất", () => {
    expect(pickStatsEvent(["666", "333"])).toBe("333");
    writeStatsEvent("666");
    expect(pickStatsEvent(["666", "333"])).toBe("666");
    expect(pickStatsEvent(["333oh"])).toBe("333oh");
    expect(pickStatsEvent([])).toBe("333");
  });
});
