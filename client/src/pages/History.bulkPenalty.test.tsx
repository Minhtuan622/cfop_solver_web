import { act, cleanup, render } from "@testing-library/react";
import { fireEvent, screen, within } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { readSolveHistory } from "@/lib/solveHistory";
import { competitiveEntries, createSession, readStoredSessions } from "@/lib/solveSessions";
import History from "./History";

const toast = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));
vi.mock("@/features/timer", () => ({ LiveCaseHints: () => null }));
vi.mock("@/components/common/LiveSolutionPreview", () => ({ LiveSolutionPreview: () => null }));
vi.mock("@/components/common/MoveComposer", () => ({ MoveComposer: () => null }));
vi.mock("recharts", () => ({ Line: () => null, LineChart: () => null, ResponsiveContainer: () => null, Tooltip: () => null, XAxis: () => null, YAxis: () => null }));

const entry = (id: string, minute: number, penalty: string) => ({
  id, createdAt: 1_700_000_000_000 + minute * 60_000, eventId: "333", input: "R U R' U'", inputKind: "scramble",
  elapsedMs: 12_000 + minute * 1000, inspectionMs: 0, penalty, solution: "", moves: 0, note: "", tags: [], phaseSplits: [],
});
const penalties = () => Object.fromEntries(readSolveHistory().map(item => [item.id, item.penalty]));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "vi");
  localStorage.setItem("cfop-solve-history-v1", JSON.stringify([entry("c", 3, "DNF"), entry("b", 2, "+2"), entry("a", 1, "none")]));
  toast.mockClear();
});
afterEach(cleanup);

const openDialog = () => {
  fireEvent.click(screen.getAllByRole("checkbox", { name: /^Chọn tất cả \d+ lượt khớp$/ })[0]);
  fireEvent.click(screen.getAllByRole("button", { name: "Đổi phạt cho lượt đã chọn" })[0]);
  return within(screen.getByRole("dialog"));
};

describe("Kết quả: đổi phạt cho nhiều lượt đã chọn", () => {
  it("đổi mọi lượt đã chọn, báo số lượt thật sự đổi, hoàn tác trả lại phạt cũ của từng lượt", () => {
    render(<LanguageProvider><History /></LanguageProvider>);
    fireEvent.click(openDialog().getByRole("button", { name: "DNF" }));
    expect(penalties()).toEqual({ a: "DNF", b: "DNF", c: "DNF" });
    expect(screen.queryByRole("dialog")).toBeNull();

    const [message, options] = toast.mock.calls[0];
    expect(message).toBe("Đã đổi phạt 2 lượt");
    act(() => options.action.onClick());
    expect(penalties()).toEqual({ a: "none", b: "+2", c: "DNF" });
  });

  it("không cộng +2 cho lượt FMC, và báo khi không có gì để đổi", () => {
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{ ...entry("f", 1, "none"), eventId: "333fm", moves: 30, elapsedMs: 30_000, fmc: { timeUsedMs: 1000, notes: "" } }]));
    render(<LanguageProvider><History /></LanguageProvider>);
    fireEvent.click(openDialog().getByRole("button", { name: "+2" }));
    expect(penalties()).toEqual({ f: "none" });
    expect(toast.mock.calls[0][0]).toBe("Không có lượt nào cần đổi");
  });

  it("bấm Hủy thì không đổi gì", () => {
    render(<LanguageProvider><History /></LanguageProvider>);
    fireEvent.click(openDialog().getByRole("button", { name: "Hủy" }));
    expect(penalties()).toEqual({ a: "none", b: "+2", c: "DNF" });
    expect(toast).not.toHaveBeenCalled();
  });
});

describe("Kết quả: chuyển lượt đã chọn sang phiên", () => {
  it("chuyển lượt cùng loại Rubik và hoàn tác trả lại phiên cũ", () => {
    const session = createSession({ name: "Tập F2L", eventId: "333" });
    render(<LanguageProvider><History /></LanguageProvider>);
    fireEvent.click(screen.getAllByRole("checkbox", { name: /^Chọn tất cả \d+ lượt khớp$/ })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: "Chuyển lượt đã chọn sang phiên" })[0]);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Tập F2L/ }));
    expect(readSolveHistory().every(item => item.sessionId === session.id)).toBe(true);
    const [message, options] = toast.mock.calls[0];
    expect(message).toBe("Đã chuyển 3 lượt");
    act(() => options.action.onClick());
    expect(readSolveHistory().every(item => item.sessionId === undefined)).toBe(true);
  });
  it("warns before transfers across practice and ordinary sessions, while keeping both directions and undo", () => {
    const practice = createSession({ name: "Luyện F2L", eventId: "333", kind: "practice" });
    render(<LanguageProvider><History /></LanguageProvider>);
    const open = () => fireEvent.click(screen.getAllByRole("button", { name: "Chuyển lượt đã chọn sang phiên" })[0]);
    fireEvent.click(screen.getAllByRole("checkbox", { name: /^Chọn tất cả \d+ lượt khớp$/ })[0]);
    open();
    expect(within(screen.getByRole("dialog")).getByText(/Chuyển từ phiên luyện sang phiên thường/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Luyện F2L/ }));
    expect(competitiveEntries(readSolveHistory(), readStoredSessions())).toHaveLength(0);
    expect(readSolveHistory().every(item => item.sessionId === practice.id)).toBe(true);
    open();
    expect(within(screen.getByRole("dialog")).getByText(/Chuyển từ phiên luyện sang phiên thường/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Mặc định/ }));
    expect(competitiveEntries(readSolveHistory(), readStoredSessions())).toHaveLength(3);
    const [, options] = toast.mock.calls.at(-1)!;
    act(() => options.action.onClick());
    expect(competitiveEntries(readSolveHistory(), readStoredSessions())).toHaveLength(0);
  });

});

describe("Kết quả: chọn dải bằng Shift", () => {
  it("giữ Shift bấm ô thứ hai thì chọn cả dải và hiện trung bình", () => {
    render(<LanguageProvider><History /></LanguageProvider>);
    const boxes = screen.getAllByRole("checkbox", { name: /^Chọn lượt / });
    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[2], { shiftKey: true });
    expect(screen.getAllByText("Đã chọn 3").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^Trung bình .* · tốt nhất .*DNF 1$/).length).toBeGreaterThan(0);
  });
});
