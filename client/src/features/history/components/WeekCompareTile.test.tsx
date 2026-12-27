import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { WeekCompareTile } from "./WeekCompareTile";

const NOW = new Date(2026, 11, 21, 12).getTime();
const monday = new Date(2026, 11, 21).getTime();
const priorMonday = new Date(2026, 11, 14).getTime();
function solve(id: string, createdAt: number, elapsedMs: number, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return {
    id, createdAt, elapsedMs, inspectionMs: 0, input: "R U", inputKind: "scramble",
    source: "manual", eventId: "333", penalty: "none", moves: 0, solution: "", note: "", tags: [], phaseSplits: [], ...patch,
  };
}
const mount = (entries: SolveHistoryEntry[]) => render(<LanguageProvider><WeekCompareTile entries={entries} /></LanguageProvider>);
beforeEach(() => { localStorage.clear(); vi.spyOn(Date, "now").mockReturnValue(NOW); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("History matched-period evidence in the existing comparison tile", () => {
  it("shows valid/DNF counts and median/IQR with explicit seconds, preserving prior zero IQR", () => {
    mount([
      ...Array.from({ length: 10 }, (_, i) => solve(`current-${i}`, monday + i, 10009 + i * 1000)),
      ...Array.from({ length: 10 }, (_, i) => solve(`prior-${i}`, priorMonday + i, 20000)),
      solve("dnf", monday + 20, 0, { penalty: "DNF" }),
    ]);
    const region = screen.getByRole("region", { name: /Tuần này so với tuần trước/ });
    expect(within(region).getByText("Hợp lệ 10 / 10 · DNF 1 / 0")).toBeTruthy();
    expect(within(region).getByText("Trung vị 14.50s / 20.00s")).toBeTruthy();
    expect(within(region).getByText("IQR 4.50s / 0.00s")).toBeTruthy();
    expect(within(region).getByText(/chỉ hiện cho kỳ có ≥10 lượt hợp lệ/)).toBeTruthy();
  });

  it("shows evidence counts but withholds sparse time quantiles; omits timed evidence for FMC", () => {
    localStorage.setItem("cfop-language", "en");
    mount([solve("one", monday, 15000)]);
    expect(screen.getByText("Valid 1 / 0 · DNF 0 / 0")).toBeTruthy();
    expect(screen.getByText("Median — / —")).toBeTruthy();
    expect(screen.getByText("IQR — / —")).toBeTruthy();
    cleanup();
    mount([solve("fmc", monday, 25000, { eventId: "333fm", fmc: { timeUsedMs: 10000, notes: "" } })]);
    expect(screen.queryByText(/Valid 1/)).toBeNull();
    expect(screen.queryByText(/Median/)).toBeNull();
  });
});
