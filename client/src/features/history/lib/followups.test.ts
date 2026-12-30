import { beforeEach, describe, expect, it, vi } from "vitest";
import { readSolveHistory, importSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { deleteWithUndo } from "./deleteWithUndo";
import { phaseAverage, phaseSummary, type PhaseTrendRow } from "./phaseTrend";

const toast = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));

describe("xoá một lượt", () => {
  beforeEach(() => localStorage.clear());

  it("xoá ngay và Hoàn tác trả lại lượt đó", () => {
    importSolveHistory([{ id: "a", createdAt: 1, elapsedMs: 12000 }]);
    let shown: SolveHistoryEntry[] = readSolveHistory();
    deleteWithUndo(shown[0]!, next => { shown = next; }, key => key);
    expect(shown).toEqual([]);
    toast.mock.calls[0]![1].action.onClick();
    // Bản khôi phục mang id mới, để thiết bị khác không xoá lại theo dấu đã xoá.
    expect(shown.map(entry => entry.elapsedMs)).toEqual([12000]);
  });
});

describe("trung bình theo giai đoạn", () => {
  it("cộng nhận diện với thực hiện, bỏ lượt không có giai đoạn đó", () => {
    const row = (f2lExecution: number | null, f2lRecognition: number | null) => ({ f2lExecution, f2lRecognition }) as PhaseTrendRow;
    expect(phaseAverage([row(3, 1), row(2, null), row(null, null)], "F2L")).toBe(3);
    expect(phaseAverage([], "F2L")).toBeNull();
    expect(phaseSummary([row(3,1),row(0,null),row(null,null)],"F2L")).toEqual({mean:2,count:2});
    expect(phaseSummary([],"F2L")).toEqual({mean:null,count:0});
  });
});
