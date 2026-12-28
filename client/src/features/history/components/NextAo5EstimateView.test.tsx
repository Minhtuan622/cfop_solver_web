import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
afterEach(cleanup);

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
});
