import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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

  it("renders the heatmap, the sub-X picker and the comparison table", () => {
    renderPanel([entry(1, 9000), entry(2, 9500), entry(3, 11_200)]);
    expect(screen.getByRole("img")).toBeTruthy();
    const heatmap = screen.getByRole("region", { name: "Bản đồ nhiệt luyện tập" });
    const disclosure = heatmap.querySelector("details")!;
    expect(disclosure.open).toBe(false);
    expect(disclosure.querySelector("summary")?.textContent).toMatch(/Số lượt theo ngày/);
    expect(disclosure.textContent).toContain("Ngày không liệt kê có 0 lượt.");
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: /Sub-X|Mốc/i }).textContent).toMatch(/Sub-/);
  });
});


describe("Heatmap accessible daily counts", () => {
  it("exposes actual active day counts newest first, including DNF, without zero-day clutter", () => {
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    const yesterday = new Date(noon);
    yesterday.setDate(yesterday.getDate() - 1);
    const old = new Date(noon);
    old.setDate(old.getDate() - 90);
    renderPanel([
      { ...entry(1, 10000), createdAt: noon.getTime() },
      { ...entry(2, 0), penalty: "DNF", createdAt: noon.getTime() },
      { ...entry(3, 12000), createdAt: yesterday.getTime() },
      { ...entry(4, 9000), createdAt: old.getTime() },
    ]);
    const region = screen.getByRole("region", { name: "Bản đồ nhiệt luyện tập" });
    const details = region.querySelector("details")!;
    expect(details.querySelector("summary")?.textContent).toContain("2 ngày hoạt động");
    const rows = [...details.querySelectorAll("li")].map(row => row.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/: 2 lượt$/);
    expect(rows[1]).toMatch(/: 1 lượt$/);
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
