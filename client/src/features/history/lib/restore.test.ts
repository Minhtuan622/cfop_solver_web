import { beforeEach, describe, expect, it } from "vitest";
import { readSessions, restoreSessions, writeSessions, type SolveSession } from "@/lib/solveSessions";
import { missingFromBackup } from "./backup";
import { readViewState, writeViewState } from "./viewState";

const session = (id: string, name: string, deletedAt?: number): SolveSession => ({ id, name, eventId: "333", kind: "normal", createdAt: 1, deletedAt });

describe("khôi phục bản sao lưu", () => {
  beforeEach(() => localStorage.clear());

  it("đếm các lượt đang có mà file không chứa", () => {
    const current = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(missingFromBackup(current, { entries: [{ id: "a" }] })).toBe(2);
    expect(missingFromBackup(current, [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }])).toBe(0);
    expect(missingFromBackup(current, { nothing: true })).toBe(0);
  });

  it("đưa lại phiên đã mất hoặc đã xoá, giữ tên phiên đang có", () => {
    writeSessions([session("kept", "Tên mới"), session("gone", "Đã xoá", 5)]);
    restoreSessions([session("kept", "Tên cũ"), session("gone", "Buổi tối"), session("other", "Ở trường")]);
    expect(readSessions().map(item => item.name).sort()).toEqual(["Buổi tối", "Tên mới", "Ở trường"].sort());
  });
});

describe("chỗ đang xem của trang Kết quả", () => {
  it("ghi thêm vào mục lịch sử mà không mất dữ liệu khác", () => {
    window.history.replaceState({ other: 1 }, "");
    writeViewState({ visibleCount: 100 });
    writeViewState({ paneScroll: 250 });
    expect(readViewState()).toEqual({ visibleCount: 100, paneScroll: 250 });
    expect((window.history.state as { other: number }).other).toBe(1);
    window.history.replaceState(null, "");
    expect(readViewState()).toEqual({});
  });
});
