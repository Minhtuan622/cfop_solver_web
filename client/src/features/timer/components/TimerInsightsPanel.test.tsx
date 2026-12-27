import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { TimerInsightsPanel } from "./TimerInsightsPanel";

const entry = (id: number, ms: number): SolveHistoryEntry =>
  ({
    id: String(id),
    createdAt: Date.now() - id * 3_600_000,
    elapsedMs: ms,
    penalty: "none",
  }) as SolveHistoryEntry;

function renderPanel(entries: SolveHistoryEntry[]) {
  return render(
    <LanguageProvider>
      <TimerInsightsPanel entries={entries} />
    </LanguageProvider>
  );
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("TimerInsightsPanel", () => {
  it("shows an empty state without solves", () => {
    renderPanel([]);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/lượt giải/i)).toBeTruthy();
  });

  it("shows matched-period evidence in existing table cells with explicit seconds and sample counts", () => {
    const now = new Date(2026, 11, 21, 12).getTime();
    const monday = new Date(2026, 11, 21).getTime();
    const priorMonday = new Date(2026, 11, 14).getTime();
    const date = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      renderPanel([
        ...Array.from({ length: 10 }, (_, i) => ({ ...entry(i + 1, 10009 + i * 1000), createdAt: monday + i })),
        ...Array.from({ length: 10 }, (_, i) => ({ ...entry(i + 20, 20000), createdAt: priorMonday + i })),
        { ...entry(99, 0), createdAt: monday + 11, penalty: "DNF" },
      ]);
      const table = screen.getByRole("table");
      expect(within(table).getAllByText("Hợp lệ 10 / 10 · DNF 1 / 0")).toHaveLength(1); // weekly row only
      expect(within(table).getByText("Trung vị 14.50s / 20.00s")).toBeTruthy();
      expect(within(table).getByText("IQR 4.50s / 0.00s")).toBeTruthy();
      expect(screen.getByText(/chỉ hiện cho kỳ có ≥10 lượt hợp lệ/)).toBeTruthy();
    } finally { date.mockRestore(); }
  });

  it("renders the heatmap, the sub-X picker and the comparison table", () => {
    renderPanel([entry(1, 9000), entry(2, 9500), entry(3, 11_200)]);
    expect(screen.getByRole("img")).toBeTruthy();
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: /Sub-X|Mốc/i }).textContent).toMatch(/Sub-/);
  });
});


describe("Timer time consistency card", () => {
  const card = () => screen.getByRole("region", { name: "Độ ổn định thời gian" });

  it("shows median, IQR, Q1/Q3 and historical DNF rate with sample size", () => {
    const entries = Array.from({ length: 10 }, (_, i) => entry(i + 1, (i + 1) * 1000));
    renderPanel([...entries, { ...entry(11, 0), penalty: "DNF" }]);
    expect(within(card()).getByText("10/11 lượt có thời gian hợp lệ")).toBeTruthy();
    expect(within(card()).getByText("5,5s")).toBeTruthy();
    expect(within(card()).getByText("4,5s")).toBeTruthy();
    expect(within(card()).getByText("3,25s – 7,75s")).toBeTruthy();
    expect(within(card()).getByText("1/11 lượt · 9%")).toBeTruthy();
    expect(within(card()).getByText(/Cần đủ 100 lượt/)).toBeTruthy();
  });

  it("does not display spurious dispersion or rate for small sample", () => {
    renderPanel([entry(1, 10_000)]);
    expect(within(card()).getByText("1/1 lượt có thời gian hợp lệ")).toBeTruthy();
    expect(within(card()).getByText("0/1 lượt")).toBeTruthy();
    expect(within(card()).queryByText(/%$/)).toBeNull();
    expect(within(card()).getByText(/ít nhất 10 lượt hợp lệ/)).toBeTruthy();
    expect(within(card()).getByText(/ít nhất 10 lượt để hiển thị tỉ lệ DNF/)).toBeTruthy();
  });

  it("shows disjoint windows when available, without claims of faster solving", () => {
    const entries = Array.from({ length: 100 }, (_, i) => entry(i + 1, i < 50 ? 10_000 : 20_000));
    renderPanel(entries);
    expect(within(card()).getByText("50 lượt gần nhất")).toBeTruthy();
    expect(within(card()).getByText("50 lượt liền trước")).toBeTruthy();
    expect(within(card()).getByText("10s")).toBeTruthy();
    expect(within(card()).getByText("20s")).toBeTruthy();
    expect(within(card()).getByText(/không đồng nghĩa nhanh hơn/)).toBeTruthy();
  });

  it("does not label FMC moves or MBLD points as timed consistency", () => {
    renderPanel([{ ...entry(1, 10_000), eventId: "333fm", fmc: { timeUsedMs: 100_000, notes: "" } }]);
    expect(screen.queryByRole("region", { name: "Độ ổn định thời gian" })).toBeNull();
    cleanup();
    renderPanel([{ ...entry(1, 10_000), eventId: "333mbf", multiBlind: { attempted: 3, solved: 3 } }]);
    expect(screen.queryByRole("region", { name: "Độ ổn định thời gian" })).toBeNull();
  });

  it("localizes English without a fabricated percentage from one DNF", () => {
    localStorage.setItem("cfop-language", "en");
    renderPanel([{ ...entry(1, 0), penalty: "DNF" }]);
    const section = screen.getByRole("region", { name: "Time consistency" });
    expect(within(section).getByText("1/1 attempts")).toBeTruthy();
    expect(within(section).getByText(/At least 10 valid times/)).toBeTruthy();
    expect(within(section).queryByText("100%")).toBeNull();
  });
});
