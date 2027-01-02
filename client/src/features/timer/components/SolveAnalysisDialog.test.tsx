// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";

vi.mock("@/contexts/LanguageContext", async () => {
  const { translate } = await import("@/lib/i18n");
  return {
    useLanguage: () => ({
      language: "vi" as const,
      t: (key: string, params?: Record<string, string | number>) => translate("vi", key, params),
    }),
  };
});
vi.mock("@/features/puzzle-solver", () => ({
  SolutionStage: ({ cursor }: { cursor: number }) => <div data-testid="stage" data-cursor={cursor} />,
}));
vi.mock("wouter", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
const compare = vi.fn();
vi.mock("../lib/solverComparison", () => ({ compareWithSolver: (...args: unknown[]) => compare(...args) }));

import { SolveAnalysisDialog } from "./SolveAnalysisDialog";

const SOLUTION = "R U R' U R U2 R'";
const entry = (overrides: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id: "a",
  createdAt: 1,
  elapsedMs: 3_000,
  inspectionMs: 0,
  input: "R U2 R' U' R U' R'",
  inputKind: "scramble",
  moves: 7,
  penalty: "none",
  solution: SOLUTION,
  moveTimes: [0, 150, 300, 450, 2_000, 2_150, 3_000],
  note: "",
  tags: [],
  phaseSplits: [
    { phase: "Cross", markedAtMs: 0, elapsedMs: 0 },
    { phase: "F2L", markedAtMs: 0, elapsedMs: 0 },
    { phase: "OLL", markedAtMs: 3_000, elapsedMs: 3_000 },
    { phase: "PLL", markedAtMs: 3_000, elapsedMs: 0 },
  ],
  eventId: "333",
  source: "smartcube",
  ...overrides,
});

afterEach(() => {
  cleanup();
  compare.mockReset();
});

describe("SolveAnalysisDialog", () => {
  it("hiện bảng giai đoạn, quãng dừng và case", async () => {
    render(<SolveAnalysisDialog entry={entry()} onClose={() => undefined} />);
    const table = await screen.findByTestId("analysis-phases");
    const oll = within(table).getByText("OLL").closest("tr")!;
    expect(within(oll).getAllByRole("cell")[1].textContent).toBe("7");
    const pauses = await screen.findByTestId("analysis-pauses");
    expect(within(pauses).getByText("1.55s")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Đang tải…")).toBeNull(), { timeout: 10_000 });
    const link = (await screen.findAllByRole("link", { name: "Luyện trường hợp" }))[0];
    expect(link.getAttribute("href")).toMatch(/^\/learn\/review\?lane=cfop&case=OLL-(26|27)$/);
  });

  it("retains phase navigation but separates marked duration and last endpoint in explicit video records", async () => {
    const sample = entry({ input: "R U", solution: "U' R'", moves: 2, elapsedMs: 1000, moveTimes: [100, 900], phaseSplits: [] });
    const onClose = () => undefined;
    const page = render(<SolveAnalysisDialog entry={{ ...sample, source: "video" }} onClose={onClose} />);
    expect(screen.queryByTestId("analysis-pauses")).toBeNull();
    expect(screen.queryByTestId("analysis-phases")).toBeNull();
    const table = await screen.findByTestId("analysis-video-endpoints");
    const pll = within(table).getByRole("button", { name: "PLL" }).closest("tr")!;
    expect(Array.from(within(pll).getAllByRole("cell")).map(cell => cell.textContent)).toEqual(["PLL", "0.80s", "0.90s"]);
    expect(screen.getByText("1.00s")).toBeTruthy();
    fireEvent.click(within(table).getByRole("button", { name: "PLL" }));
    expect(screen.getByTestId("stage").getAttribute("data-cursor")).toBe("2");
    await waitFor(() => expect(screen.queryByText("Đang tải…")).toBeNull());
    page.rerender(<SolveAnalysisDialog entry={sample} onClose={onClose} />);
    expect(await screen.findByTestId("analysis-phases")).toBeTruthy();
    expect(await screen.findByTestId("analysis-pauses")).toBeTruthy();
    expect(screen.queryByTestId("analysis-video-endpoints")).toBeNull();
  });

  it("plays the first move after switching to another solve record", async () => {
    const onClose = () => undefined;
    const { rerender } = render(<SolveAnalysisDialog entry={entry()} onClose={onClose} />);
    const stage = await screen.findByTestId("stage");
    expect(stage.getAttribute("data-cursor")).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: /^Sau$/ }));
    expect(stage.getAttribute("data-cursor")).toBe("1");
    rerender(<SolveAnalysisDialog entry={entry({ id: "b" })} onClose={onClose} />);
    await waitFor(() => expect(screen.getByTestId("stage").getAttribute("data-cursor")).toBe("0"));
    fireEvent.click(screen.getByRole("button", { name: /^Sau$/ }));
    expect(screen.getByTestId("stage").getAttribute("data-cursor")).toBe("1");
  });

  it("so với bộ giải bằng bộ giải thật khi bấm nút", async () => {
    compare.mockResolvedValue({ phases: { Cross: 0, F2L: 0, OLL: 5, PLL: 0 }, total: 5 });
    render(<SolveAnalysisDialog entry={entry()} onClose={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "So với bộ giải" }));
    const table = await screen.findByTestId("analysis-comparison");
    // Mặt Cross của lượt giải là D theo thế cầm WCA, tức màu vàng; giao diện ghi tên màu.
    expect(compare).toHaveBeenCalledWith("R U2 R' U' R U' R'", "D");
    expect(screen.getByText("Mặt Cross:", { exact: false }).textContent).toContain("Vàng");
    const total = within(table).getByText("Tổng").closest("tr")!;
    expect(Array.from(within(total).getAllByRole("cell")).map(cell => cell.textContent)).toEqual(["Tổng", "7", "5", "+2"]);
  });

  it("báo lỗi dễ hiểu khi bộ giải không chạy được", async () => {
    compare.mockRejectedValue(new Error("boom"));
    render(<SolveAnalysisDialog entry={entry()} onClose={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "So với bộ giải" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
  });

  it("báo không có dữ liệu khi solve không có nhịp từng nước", async () => {
    render(<SolveAnalysisDialog entry={entry({ moveTimes: undefined })} onClose={() => undefined} />);
    expect(await screen.findByText(/không có nhịp từng nước/)).toBeTruthy();
  });
});
