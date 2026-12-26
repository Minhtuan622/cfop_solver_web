import { beforeEach, describe, expect, it, vi } from "vitest";
import { cfopCompetitionRooms, cfopCompetitionRounds } from "../drizzle/schema";

vi.mock("./db/core", () => ({ requireDb: vi.fn() }));
import { requireDb } from "./db/core";
import { startCompetitionRound } from "./db/competition";

describe("chuyển lượt phòng thi trong giao dịch", () => {
  const trace: string[] = [];
  const next = { id: 23, roomId: 9, sequence: 2, scramble: "R U", status: "active" };
  const dbRoom = { status: "active", currentRound: 1 };
  const lockedRoom = vi.fn();
  const insert = vi.fn();
  const tx = {
    select: vi.fn(() => ({ from: (table: unknown) => ({ where: () => ({
      for: (mode: string) => {
        expect(table).toBe(cfopCompetitionRooms);
        expect(mode).toBe("update");
        trace.push("lock-room");
        return lockedRoom();
      },
      limit: () => {
        expect(table).toBe(cfopCompetitionRounds);
        trace.push("read-new");
        return [next];
      },
    }) }) })),
    update: vi.fn((table: unknown) => ({ set: (values: unknown) => ({ where: async () => {
      if (table === cfopCompetitionRounds) {
        expect(values).toMatchObject({ status: "finished" });
        trace.push("finish-old");
      } else {
        expect(table).toBe(cfopCompetitionRooms);
        expect(values).toMatchObject({ status: "active", currentRound: 2 });
        trace.push("advance-room");
      }
    } }) })),
    insert: vi.fn((table: unknown) => ({ values: async (values: unknown) => {
      expect(table).toBe(cfopCompetitionRounds);
      expect(values).toMatchObject({ roomId: 9, sequence: 2, scramble: "R U" });
      trace.push("insert-new");
      return insert();
    } })),
  };
  const transaction = vi.fn(async (callback: (t: typeof tx) => unknown) => callback(tx));

  beforeEach(() => {
    vi.clearAllMocks();
    trace.length = 0;
    lockedRoom.mockResolvedValue([dbRoom]);
    insert.mockResolvedValue(undefined);
    vi.mocked(requireDb).mockResolvedValue({ transaction } as unknown as Awaited<ReturnType<typeof requireDb>>);
  });

  it("khoá phòng và chỉ ghi trong cùng giao dịch", async () => {
    await expect(startCompetitionRound(9, 2, "R U")).resolves.toEqual(next);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(trace).toEqual(["lock-room", "finish-old", "insert-new", "read-new", "advance-room"]);
  });

  it.each([{ status: "finished", currentRound: 1 }, { status: "active", currentRound: 2 }])(
    "không ghi khi trạng thái phòng đã đổi: %o", async room => {
      lockedRoom.mockResolvedValueOnce([room]);
      await expect(startCompetitionRound(9, 2, "R U")).resolves.toBeNull();
      expect(trace).toEqual(["lock-room"]);
      expect(tx.update).not.toHaveBeenCalled();
    }
  );

  it("lỗi insert thoát khỏi giao dịch để MySQL rollback, không cập nhật phòng", async () => {
    insert.mockRejectedValueOnce(new Error("insert failed"));
    await expect(startCompetitionRound(9, 2, "R U")).rejects.toThrow("insert failed");
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(trace).toEqual(["lock-room", "finish-old", "insert-new"]);
  });
});
