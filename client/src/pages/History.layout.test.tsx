import { cleanup, render } from "@testing-library/react";
import { screen, within } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translate } from "@/lib/i18n";
import History from "./History";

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

function stubMatchMedia(desk: boolean) {
  window.matchMedia = ((query: string) => ({ matches: query === "(min-width: 1024px)" || (desk && query === "(min-width: 64rem) and (pointer: fine)"), media: query, onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false })) as typeof window.matchMedia;
}

// Mặc định là tablet ngang rộng (có cột chi tiết); ca máy tính tự bật pointer fine.
beforeEach(() => {
  localStorage.clear();
  stubMatchMedia(false);
});
afterEach(cleanup);

const setLayout = (value: unknown) => localStorage.setItem("cfop-layout-v1", JSON.stringify({ history: value }));
const metrics = () => screen.queryByRole("region", { name: translate("vi", "history.metricsLabel") });
const detailPanel = () => screen.queryByRole("region", { name: translate("vi", "history.detail.title") });
// Trên màn rộng, khung chi tiết cũng hiện scramble của lượt đầu, nên tìm trong danh sách thôi.
const listRegion = () => screen.getByRole("region", { name: new RegExp(`^${translate("vi", "history.listLabel")}`) });

describe("History bố cục tùy chỉnh", () => {
  it("shows charts and the detail column by default", () => {
    render(<History />);
    expect(metrics()).toBeTruthy();
    expect(detailPanel()).toBeTruthy();
  });

  it("focus preset hides the charts but keeps the list and detail", () => {
    setLayout({ preset: "focus" });
    render(<History />);
    expect(metrics()).toBeNull();
    expect(within(listRegion()).getByText("R U R' U'")).toBeTruthy();
    expect(detailPanel()).toBeTruthy();
  });

  it("lets the detail column be switched off and the list stays visible", () => {
    setLayout({ preset: "balanced", overrides: { detail: false, list: false } });
    render(<History />);
    expect(detailPanel()).toBeNull();
    expect(within(listRegion()).getByText("R U R' U'")).toBeTruthy();
  });

  it("follows the saved block order", () => {
    setLayout({ preset: "balanced", order: ["list", "summary", "phase", "detail"] });
    render(<History />);
    const list = screen.getByRole("heading", { name: new RegExp(translate("vi", "history.listLabel")) });
    expect(list.compareDocumentPosition(metrics() as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("on desktop keeps charts and list on one screen and opens solve details in a dialog", () => {
    stubMatchMedia(true);
    render(<History />);
    expect(metrics()).toBeTruthy();
    expect(screen.getByText("R U R' U'")).toBeTruthy();
    expect(detailPanel()).toBeNull();
  });

  it("keeps a space between the list heading and its count", () => {
    setLayout({ preset: "balanced" });
    render(<History />);
    const heading = screen.getByRole("heading", { name: new RegExp(`^${translate("vi", "history.listLabel")} \\d+$`) });
    expect(heading).toBeTruthy();
  });
});
