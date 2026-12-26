import { beforeEach, describe, expect, it, vi } from "vitest";
import { cfopGroupCompCompetitors, cfopGroupCompResults, cfopGroupComps } from "../drizzle/schema";
import type { CompAttempt } from "../shared/groupComp";

vi.mock("./db/core", () => ({ requireDb: vi.fn() }));
import { requireDb } from "./db/core";
import { saveCompResult } from "./db/groupComps";

describe("lưu kết quả CLB sau đổi thể thức", () => {
  const t = (ms: number): CompAttempt => ({ ms, penalty: "none" });
  const five = [t(10_000), t(11_000), t(12_000), t(13_000), t(14_000)];
  const formatRows = vi.fn();
  const competitorRows = vi.fn();
  const trace: string[] = [];
  const values = vi.fn();
  const tx = {
    select: vi.fn(() => ({ from: (table: unknown) => ({
      where: () => {
        if (table === cfopGroupComps || table === cfopGroupCompCompetitors) return {
          for: (mode: string) => {
            expect(mode).toBe("update");
            trace.push(table === cfopGroupComps ? "lock-comp" : "lock-competitor");
            return table === cfopGroupComps ? formatRows() : competitorRows();
          },
        };
        expect(table).toBe(cfopGroupCompResults);
        trace.push("read-attempts");
        return [{ attempts: JSON.stringify(five) }];
      },
    }) })),
    insert: vi.fn((table: unknown) => ({
      values: (row: unknown) => {
        expect(table).toBe(cfopGroupCompResults);
        trace.push("insert-attempts");
        values(row);
        return { onDuplicateKeyUpdate: async () => undefined };
      },
    })),
    delete: vi.fn(),
  };
  const transaction = vi.fn(async (callback: (t: typeof tx) => unknown) => callback(tx));
  const save = () => saveCompResult({ compId: 7, competitorId: 11, eventId: "333", format: "mo3", attempts: [null, null, null], base: five.slice(0, 3) });

  beforeEach(() => {
    vi.clearAllMocks();
    trace.length = 0;
    formatRows.mockResolvedValue([{ events: JSON.stringify([{ eventId: "333", format: "mo3" }]) }]);
    competitorRows.mockResolvedValue([{ id: 11 }]);
    vi.mocked(requireDb).mockResolvedValue({ transaction } as unknown as Awaited<ReturnType<typeof requireDb>>);
  });

  it("khoá giải trước người thi rồi giữ lại các lượt ẩn khi xoá toàn bộ ba lượt hiện tại", async () => {
    await expect(save()).resolves.toBe(true);
    expect(trace).toEqual(["lock-comp", "lock-competitor", "read-attempts", "insert-attempts"]);
    expect(values).toHaveBeenCalledWith({ compId: 7, competitorId: 11, eventId: "333", attempts: JSON.stringify([null, null, null, ...five.slice(3)]) });
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it("đổi thể thức giữa kiểm tra router và lúc giữ khoá DB: không ghi", async () => {
    formatRows.mockResolvedValueOnce([{ events: JSON.stringify([{ eventId: "333", format: "bo3" }]) }]);
    await expect(save()).resolves.toBe("stale");
    expect(trace).toEqual(["lock-comp"]);
    expect(tx.insert).not.toHaveBeenCalled();
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it("người thi bị xoá trước lúc ghi: không ghi", async () => {
    competitorRows.mockResolvedValueOnce([]);
    await expect(save()).resolves.toBe("stale");
    expect(trace).toEqual(["lock-comp", "lock-competitor"]);
    expect(tx.insert).not.toHaveBeenCalled();
  });
});
