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
  it.each([
    ["en", /50 before that 98%/, /100 before that 99%/],
    ["vi", /50 lượt trước đó 98%/, /100 lượt trước đó 99%/],
  ] as const)("labels the actual previous sample in %s and keeps the minimum coverage", (language, partialLabel, fullLabel) => {
    localStorage.setItem("cfop-language", language);
    const recent = Array.from({ length: 100 }, (_, i) => entry(`recent-${i}`, { createdAt: NOW - 1000 - i, elapsedMs: 14000 }));
    const previous = Array.from({ length: 100 }, (_, i) => entry(`previous-${i}`, {
      createdAt: NOW - 2000 - i, elapsedMs: i === 0 ? 0 : 12000, penalty: i === 0 ? "DNF" : "none",
    }));
    const { rerender } = render(view([...recent, ...previous.slice(0, 49)]));
    expect(screen.queryByText(/before that|lượt trước đó/)).toBeNull();
    rerender(view([...recent, ...previous.slice(0, 50)]));
    expect(screen.getByText(partialLabel)).toBeTruthy();
    rerender(view([...recent, ...previous]));
    expect(screen.getByText(fullLabel)).toBeTruthy();
    expect(localStorage.getItem("cfop-history-subx-target")).toBe("13");
  });
  it("selects the current-window default without overwriting a user's stored preference", () => {
    localStorage.removeItem("cfop-history-subx-target");
    const recent = Array.from({ length: 100 }, (_, i) => entry(`recent-${i}`, {
      createdAt: NOW - 1000 - i, elapsedMs: i === 0 ? 17000 : 0, penalty: i === 0 ? "+2" : "DNF",
    }));
    const older = Array.from({ length: 99 }, (_, i) => entry(`older-${i}`, { createdAt: NOW - 2000 - i, elapsedMs: 10000 }));
    render(view([...recent, ...older]));
    expect(screen.getByRole("combobox", { name: "Target seconds" }).textContent).toContain("sub-19");
    expect(localStorage.getItem("cfop-history-subx-target")).toBeNull();
  });
});
