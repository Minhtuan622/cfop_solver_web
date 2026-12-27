import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { PracticeCaseTrendCard } from "./PracticeCaseTrendCard";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function seed() {
  const now = Date.now(), day = 86_400_000;
  const common = {
    eventId: "333", source: "manual", inputKind: "scramble",
    input: "R U R' U R U2 R'", tags: ["OLL-26"], sessionId: "practice:oll",
    penalty: "none", inspectionMs: 0, moves: 0, solution: "", note: "", phaseSplits: [],
  };
  const entries = [
    ...Array.from({ length: 5 }, (_, i) => ({ ...common, id: `new-${i}`, createdAt: now - day, elapsedMs: 2000 + i * 1000 })),
    ...Array.from({ length: 5 }, (_, i) => ({ ...common, id: `old-${i}`, createdAt: now - 8 * day, elapsedMs: 8000 + i * 1000 })),
    { ...common, id: "invalid-scramble", createdAt: now - day, elapsedMs: 1000, input: "R U" },
  ];
  const raw = JSON.stringify(entries);
  localStorage.setItem("cfop-solve-history-v1", raw);
  localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([{ id: "practice:oll", eventId: "333", kind: "practice", name: "Luyện OLL", createdAt: now - 20 * day }]));
  return raw;
}
const renderCard = () => render(<LanguageProvider><PracticeCaseTrendCard eventId="333" /></LanguageProvider>);

describe("PracticeCaseTrendCard", () => {
  it("uses the actual catalog and reports observed elapsed time, no new write", async () => {
    const raw = seed();
    renderCard();
    const card = screen.getByRole("region", { name: "Xu hướng luyện case theo thời gian" });
    expect(await within(card).findByText("Chênh trung vị kỳ này − kỳ trước: -6s")).toBeTruthy();
    expect(within(card).getAllByText("5/5 lượt hợp lệ")).toHaveLength(2);
    expect(within(card).getByText(/Bỏ 1 lượt có đề không khớp/)).toBeTruthy();
    expect(within(card).getByText(/không chứng minh tốc độ xoay thực tế/)).toBeTruthy();
    expect(within(card).getByRole("combobox", { name: "Case đã ghi" })).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
  });

  it("shows no timed evidence from a Study aggregate alone", () => {
    localStorage.setItem("cfop-cfop-study-v1", JSON.stringify({ records: { "oll:OLL-26": { attempts: 100, averageMs: 2500, lastReviewedAt: Date.now() } } }));
    renderCard();
    const card = screen.getByRole("region", { name: "Xu hướng luyện case theo thời gian" });
    expect(within(card).getByText(/Chưa có lượt luyện case/)).toBeTruthy();
    expect(within(card).queryByText(/Chênh trung vị/)).toBeNull();
  });

  it("localizes the empty state and explicitly distinguishes recorded elapsed time", () => {
    localStorage.setItem("cfop-language", "en");
    renderCard();
    const card = screen.getByRole("region", { name: "Timed case practice trend" });
    expect(within(card).getByText(/Study review averages are not reconstructed/)).toBeTruthy();
    expect(within(card).getByText(/not verified physical execution speed/)).toBeTruthy();
  });
});
