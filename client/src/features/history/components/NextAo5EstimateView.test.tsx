import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickOption } from "@/test/pickView";
import { NextAo5EstimateView } from "./NextAo5EstimateView";
import { drawPractice, loadPracticeCases, practiceTag } from "@/features/timer/lib/practiceScrambles";
import { LanguageProvider } from "@/contexts/LanguageContext";

function seed(count: number) {
  const now = Date.now();
  const entries = Array.from({ length: count }, (_, index) => ({
    id: String(index), createdAt: now - index * 1000, eventId: "333",
    elapsedMs: 15_000, penalty: "none", inputKind: "scramble", input: "R U",
    inspectionMs: 0, moves: 0, note: "", solution: "", tags: [], phaseSplits: [],
  }));
  const raw = JSON.stringify(entries);
  localStorage.setItem("cfop-solve-history-v1", raw);
  return raw;
}

const renderView = () => render(<LanguageProvider><NextAo5EstimateView /></LanguageProvider>);
const panel = () => screen.getByRole("region", { name: "Ước tính Ao5 kế tiếp" });

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("NextAo5EstimateView", () => {
  it("renders all three targets with the same explicit denominator; no history mutation", () => {
    const raw = seed(24);
    renderView();
    expect(within(panel()).getByText("Mẫu lượt thứ 5: 20 lượt trước đó")).toBeTruthy();
    expect(within(panel()).getByText("100%")).toBeTruthy();
    expect(within(panel()).getAllByText("0%")).toHaveLength(2);
    expect(within(panel()).getByText("20/20 trường hợp dưới mốc")).toBeTruthy();
    expect(within(panel()).getByText(/không phải xác suất chắc chắn/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Về Kết quả" }).getAttribute("href")).toBe("/history");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Ước tính Ao5 kế tiếp", level: 1 }));
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it("withholds percentages until minimum sample", () => {
    seed(6);
    renderView();
    expect(within(panel()).getByText("Mẫu lượt thứ 5: 2 lượt trước đó")).toBeTruthy();
    expect(within(panel()).getByText(/thêm 18/)).toBeTruthy();
    expect(within(panel()).queryByText("Sub-20")).toBeNull();
  });

  it("does not unlock the estimate with a persisted isolated OLLCP practice attempt", async () => {
    seed(23);
    const entries = JSON.parse(localStorage.getItem("cfop-solve-history-v1")!);
    const draw = drawPractice("ollcp", await loadPracticeCases("ollcp"), { exactId: "OLLCP-01-1", random: () => 0 });
    // Legacy/metadata-less case practice is stored in the default session.
    const drill = { ...entries[0], id: "legacy-ollcp", createdAt: entries.at(-1).createdAt - 1000,
      elapsedMs: 1000, input: draw.scramble, tags: [practiceTag(draw)] };
    const raw = JSON.stringify([...entries, drill]);
    localStorage.setItem("cfop-solve-history-v1", raw);
    renderView();
    expect(within(panel()).getByText("Mẫu lượt thứ 5: 19 lượt trước đó")).toBeTruthy();
    expect(within(panel()).queryByText("Sub-20")).toBeNull();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it("shows a bilingual empty state", () => {
    localStorage.setItem("cfop-language", "en");
    renderView();
    expect(screen.getByRole("heading", { name: "Next Ao5 estimate", level: 1 })).toBeTruthy();
    expect(screen.getByText(/Need 4 more eligible attempts/)).toBeTruthy();
    expect(screen.getByText(/0% or 100% describe the sample only/)).toBeTruthy();
  });
  it("refreshes rolling and calendar-week evidence when choosing a session after midnight", () => {
    const before = new Date(2026, 0, 11, 23, 59, 59, 500).getTime();
    expect(new Date(before).getDay()).toBe(0);
    const clock = vi.spyOn(Date, "now").mockReturnValue(before);
    const sessions = JSON.stringify([{ id: "boundary", name: "Boundary session", eventId: "333", kind: "normal", createdAt: before - 31 * 86_400_000 }]);
    localStorage.setItem("cfop-solve-sessions-v1", sessions);
    seed(24);
    const entries = JSON.parse(localStorage.getItem("cfop-solve-history-v1")!);
    const raw = JSON.stringify(entries.map((row: object, index: number) => ({
      ...row, sessionId: "boundary", createdAt: index === 23 ? before - 30 * 86_400_000 : before - index * 1000,
    })));
    localStorage.setItem("cfop-solve-history-v1", raw);
    renderView();
    clock.mockReturnValue(before + 1000);
    pickOption("Phiên 3×3 thường", "Boundary session");
    expect.soft(within(panel()).queryByText("Mẫu lượt thứ 5: 19 lượt trước đó")).toBeTruthy();
    expect.soft(within(panel()).queryByText("Sub-20")).toBeNull();
    const weekly = screen.getByRole("region", { name: "Xu hướng đạt mốc Ao5 theo tuần" });
    expect.soft(within(weekly).queryByText("Tuần đủ mẫu: 1/52; tuần có lượt: 2/52. Tổng lượt ghi: 24 (DNF: 0).")).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
    expect(localStorage.getItem("cfop-solve-sessions-v1")).toBe(sessions);
  });
});
