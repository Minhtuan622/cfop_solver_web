import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { drawPractice, loadPracticeCases, practiceTag } from "@/features/timer/lib/practiceScrambles";
import { renderRecapCard } from "@/features/recap/lib/recapCard";
import { sendMascotCard } from "@/components/common/mascot/mascotCard";
import Recap from "./Recap";

vi.mock("@/features/recap/lib/recapCard", () => ({ renderRecapCard: vi.fn() }));
vi.mock("@/components/common/mascot/mascotCard", () => ({ sendMascotCard: vi.fn() }));
vi.mock("@/features/case-study/reviewStreak", () => ({ readReviewDayKeys: () => ["2026-05-11"] }));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  vi.spyOn(Date, "now").mockReturnValue(new Date(2026, 4, 12, 12).getTime());
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 4, 12, 12));
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL() { return "blob:recap-test"; }
    static revokeObjectURL() {}
  });
  vi.mocked(renderRecapCard).mockResolvedValue(new Blob(["test-card"], {type: "image/png"}));
  vi.mocked(sendMascotCard).mockResolvedValue("saved");
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("shareable Recap card", () => {
  it("passes honest full-solve values to the PNG renderer and shares that image on explicit click", async () => {
    const draw = drawPractice("ollcp", await loadPracticeCases("ollcp"), { exactId: "OLLCP-01-1", random: () => 0 });
    const rows = Array.from({length: 10}, (_, i) => ({
      id: String(i), createdAt: new Date(2026, 4, i + 1, 12).getTime(), eventId: "333",
      elapsedMs: i < 5 ? 2000 : 20000, penalty: "none", inputKind: "scramble", input: i < 5 ? draw.scramble : "R U",
      inspectionMs: 0, moves: 0, note: "", solution: "", tags: i < 5 ? [practiceTag(draw)] : ["OLLCP notes"], phaseSplits: [], source: "manual",
    }));
    const raw = JSON.stringify(rows);
    localStorage.setItem("cfop-solve-history-v1", raw);
    render(<LanguageProvider><Recap /></LanguageProvider>);
    await waitFor(() => expect(screen.getByRole("img", { name: /2026 recap/ })).toBeTruthy());
    expect(vi.mocked(renderRecapCard).mock.calls.at(-1)?.[0].stats).toEqual([
      { label: "solves", value: "10" }, { label: "days practised", value: "11" },
      { label: "3×3×3 PB", value: "20.00" }, { label: "Best 3×3×3 Ao5", value: "20.00" },
      { label: "longest day streak", value: "11" },
    ]);
    expect(sendMascotCard).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save or share image" }));
    await waitFor(() => expect(sendMascotCard).toHaveBeenCalledOnce());
    const file = vi.mocked(sendMascotCard).mock.calls[0][0];
    expect(file).toMatchObject({name: "cfop-2026.png", type: "image/png"});
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });
  it("reads real stored normal session metadata instead of combining Ao5 across sessions", async () => {
    const sessions = ["a", "b"].map(id => ({id, name: id, kind: "normal", eventId: "333", createdAt: 0}));
    const rawSessions = JSON.stringify(sessions);
    localStorage.setItem("cfop-solve-sessions-v1", rawSessions);
    const rows = Array.from({length: 5}, (_, i) => ({
      id: String(i), createdAt: new Date(2026, 4, i + 1, 12).getTime(), eventId: "333",
      elapsedMs: 10000, penalty: "none", inputKind: "scramble", input: "R U",
      inspectionMs: 0, moves: 0, note: "", solution: "", tags: [], phaseSplits: [], source: "manual",
      sessionId: i % 2 === 0 ? "a" : "b",
    }));
    const raw = JSON.stringify(rows);
    localStorage.setItem("cfop-solve-history-v1", raw);
    render(<LanguageProvider><Recap /></LanguageProvider>);
    await waitFor(() => expect(screen.getByRole("img", { name: /2026 recap/ })).toBeTruthy());
    expect(vi.mocked(renderRecapCard).mock.calls.at(-1)?.[0].stats).toContainEqual({ label: "3×3×3 PB", value: "10.00" });
    expect(vi.mocked(renderRecapCard).mock.calls.at(-1)?.[0].stats).toContainEqual({ label: "Best 3×3×3 Ao5", value: "–" });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
    expect(localStorage.getItem("cfop-solve-sessions-v1")).toBe(rawSessions);
  });
});
