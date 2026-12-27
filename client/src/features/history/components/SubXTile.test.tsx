import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { SubXTile } from "./SubXTile";
const NOW = new Date(2026, 11, 27, 12).getTime();
const entry = (id: string, patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id, createdAt: NOW - 1, elapsedMs: 12000, inspectionMs: 0, input: "R U", inputKind: "scramble",
  eventId: "333", source: "manual", penalty: "none", moves: 0, solution: "", note: "", tags: [], phaseSplits: [], ...patch,
});
const view = (entries: SolveHistoryEntry[]) => <LanguageProvider><SubXTile entries={entries} /></LanguageProvider>;
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-history-subx-target", "13");
  localStorage.setItem("cfop-language", "en");
  vi.spyOn(Date, "now").mockReturnValue(NOW);
});
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });
describe("Sub-X tile evidence and stored target", () => {
  it("withholds scored seconds and retains the target for timed history", () => {
    const { rerender } = render(view([entry("fmc", { eventId: "333fm" })]));
    expect(screen.queryByRole("region")).toBeNull();
    rerender(view([entry("valid"), entry("dnf", { elapsedMs: 0, penalty: "DNF" })]));
    expect(screen.getByText("50%")).toBeTruthy();
    expect(localStorage.getItem("cfop-history-subx-target")).toBe("13");
  });
  it("does not imply 0% when no eligible sample exists", () => {
    const { rerender } = render(view([entry("invalid", { elapsedMs: 0 })]));
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByText("0%")).toBeNull();
    rerender(view([entry("real-dnf", { elapsedMs: 0, penalty: "DNF" })]));
    expect(screen.getByText("0%")).toBeTruthy();
  });
});
