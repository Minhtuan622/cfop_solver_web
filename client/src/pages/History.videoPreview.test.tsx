import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import History from "./History";
import type { SolveHistoryEntry } from "@/lib/solveHistory";

const base: SolveHistoryEntry = { id: "target", createdAt: Date.now(), input: "R U", inputKind: "scramble", elapsedMs: 12_340, inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  localStorage.setItem("cfop-solve-history-v1", JSON.stringify([base, { ...base, id: "video", elapsedMs: 23_450, source: "video" }]));
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn() }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("offers a direct preview link in real History for the exact regular Timer solve, not a video-derived row", () => {
  render(<LanguageProvider><History /></LanguageProvider>);
  const list = screen.getByRole("region", { name: /Solve list/ });
  fireEvent.click(within(list).getByRole("button", { name: /^23\.45/ }));
  expect(screen.queryByTestId("history-video-preview")).toBeNull();
  cleanup(); // close the modal detail drawer before the next independent selection
  render(<LanguageProvider><History /></LanguageProvider>);
  fireEvent.click(within(screen.getByRole("region", { name: /Solve list/ })).getByRole("button", { name: /^12\.34/ }));
  expect(screen.getAllByTestId("history-video-preview").some(link => link.getAttribute("href") === "/video#solve=target")).toBe(true);
});
