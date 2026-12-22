import { cleanup, render } from "@testing-library/react";
import { fireEvent, screen, within } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { translate } from "@/lib/i18n";
import History from "./History";

// Trên màn rộng, khung chi tiết cũng hiện lượt đầu, nên tìm trong danh sách thôi.
const listRegion = () => screen.getByRole("region", { name: new RegExp(`^${translate("vi", "history.listLabel")}`) });

const entries = [
  { id: "three", createdAt: 1_700_000_000_000, eventId: "333", input: "R U R' U'", inputKind: "scramble" as const, elapsedMs: 12_340, inspectionMs: 0, penalty: "none" as const, solution: "", moves: 0, note: "", tags: [], phaseSplits: [] },
  { id: "fto", createdAt: 1_700_000_010_000, eventId: "fto", input: "U R F'", inputKind: "scramble" as const, elapsedMs: 18_760, inspectionMs: 0, penalty: "none" as const, solution: "", moves: 0, note: "", tags: [], phaseSplits: [] },
  { id: "three-oh", createdAt: 1_700_000_020_000, eventId: "333oh", input: "R U", inputKind: "scramble" as const, elapsedMs: 15_000, inspectionMs: 0, penalty: "none" as const, solution: "", moves: 0, note: "", tags: [], phaseSplits: [] },
];

vi.mock("@/contexts/LanguageContext", async () => {
  const { translate } = await import("@/lib/i18n");
  return {
    useLanguage: () => ({
      language: "vi" as const,
      t: (key: string, params?: Record<string, string | number>) => translate("vi", key, params),
    }),
  };
});
vi.mock("@/features/timer", () => ({ LiveCaseHints: () => null }));
vi.mock("@/components/common/LiveSolutionPreview", () => ({ LiveSolutionPreview: () => null }));
vi.mock("@/components/common/MoveComposer", () => ({ MoveComposer: ({ label }: { label: string }) => <div>{label}</div> }));
vi.mock("@/components/ui/StudioDialog", () => ({ Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => open ? <>{children}</> : null, DialogContent: ({ children }: { children: React.ReactNode }) => <>{children}</>, DialogDescription: ({ children }: { children: React.ReactNode }) => <>{children}</>, DialogFooter: ({ children }: { children: React.ReactNode }) => <>{children}</>, DialogHeader: ({ children }: { children: React.ReactNode }) => <>{children}</>, DialogTitle: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("recharts", () => ({ Line: () => null, LineChart: ({ children }: { children: React.ReactNode }) => <>{children}</>, ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <>{children}</>, Tooltip: () => null, XAxis: () => null, YAxis: () => null }));
vi.mock("@/lib/fastCube", () => ({ SOLVED_FAST_STATE: "", stateFromScramble: () => "", validateRecordedSolution: () => ({ valid: true, normalized: "", moves: [] }) }));
vi.mock("@/lib/timerEvents", () => ({ TIMER_EVENTS: [{ id: "333", labelVi: "3×3×3" }, { id: "333oh", labelVi: "3×3 OH" }, { id: "fto", labelVi: "FTO" }], normalizeTimerEventId: (id: string | undefined) => id === "fto" ? "fto" : id === "333oh" ? "333oh" : "333", timerEventLabel: (id: string) => id === "fto" ? "FTO" : id === "333oh" ? "3×3 OH" : "3×3×3" }));
vi.mock("@/lib/solutionNotation", () => ({ hasSolutionPreview: () => false, supportsSolutionInput: () => true, tokenizeSolution: (_: string, s: string) => s.split(/\s+/).filter(Boolean), solutionNotationFor: () => ({ kind: "none" }) }));
vi.mock("@/lib/solveHistory", () => ({ readSolveHistory: () => entries, effectiveTime: (entry: { elapsedMs: number; penalty: string }) => entry.penalty === "DNF" ? null : entry.elapsedMs, exportSolveHistory: () => entries, importSolveHistory: () => entries, formatSolveResult: (entry: { elapsedMs: number }) => `${entry.elapsedMs / 1000}s`, formatSolveTime: (value: number) => `${value / 1000}s`, updateSolveHistory: () => entries, deleteSolveHistory: () => entries, deleteSolveHistoryMany: () => entries }));

afterEach(cleanup);

describe("History theo loại Rubik", () => {
  it("labels every solve and filters the mixed history by event", () => {
    render(<History />);

    const list = within(listRegion());
    expect(list.getByText("R U R' U'")).toBeTruthy();
    expect(list.getByText("U R F'")).toBeTruthy();
    expect(list.getByText("3×3×3")).toBeTruthy();
    expect(list.getByText("FTO")).toBeTruthy();

    fireEvent.click(screen.getByLabelText("Loại khối"));
    fireEvent.click(screen.getByRole("option", { name: "FTO" }));
    expect(screen.queryByText("R U R' U'")).toBeNull();
    expect(within(listRegion()).getByText("U R F'")).toBeTruthy();
  });

  it("shows the solution editor for every event with solution input, including in All mode", () => {
    render(<History />);
    fireEvent.click(screen.getByLabelText("Loại khối"));
    fireEvent.click(screen.getByRole("option", { name: "Mọi loại Rubik" }));

    const openEditor = (index: number) => {
      fireEvent.keyDown(screen.getAllByLabelText("Tuỳ chọn lượt giải")[index], { key: "Enter" });
      fireEvent.click(screen.getByRole("menuitem", { name: "Chỉnh sửa lượt" }));
    };
    openEditor(0);
    expect(screen.getByText("Lời giải thực tế")).toBeTruthy();
    fireEvent.click(screen.getByText("Hủy"));

    openEditor(2);
    expect(screen.getByText("Lời giải thực tế")).toBeTruthy();
  });

  it("nhóm theo ngày và bấm một dòng mở chi tiết lượt giải", () => {
    render(<History />);
    // Ngày có nhiều loại Rubik chỉ hiện số lượt, không so lượt tốt nhất giữa các loại.
    expect(screen.getAllByText(/^\d+ lượt( · tốt nhất .+)?$/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /^(?!Hành).*12\.34s/ }));
    const detail = screen.getByRole("article", { name: "Chi tiết lượt giải" });
    expect(detail).toBeTruthy();
    expect(within(detail).getByText("R U R' U'")).toBeTruthy();
  });
});
