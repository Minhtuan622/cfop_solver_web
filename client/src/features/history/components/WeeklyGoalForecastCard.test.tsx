import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { WeeklyGoalForecastCard } from "./WeeklyGoalForecastCard";
import { completedGoalWeeks } from "../lib/weeklyGoalForecast";

const now = new Date(2026, 0, 7, 12).getTime();
const weeks = completedGoalWeeks(now)!.weeks;
const common: Omit<SolveHistoryEntry, "id" | "createdAt" | "elapsedMs"> = {
  eventId: "333", source: "manual", penalty: "none", inputKind: "scramble", input: "R U",
  inspectionMs: 0, moves: 0, solution: "", note: "", tags: [], phaseSplits: [],
};
const rows = (index: number, ms: number) => Array.from({ length: 10 }, (_, i) => ({ ...common, id: `${index}-${i}`, createdAt: weeks[index].start + i, elapsedMs: ms }));
const renderCard = (entries: SolveHistoryEntry[]) => render(<LanguageProvider><WeeklyGoalForecastCard entries={entries} sessions={[]} sessionId="default" now={now} /></LanguageProvider>);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("WeeklyGoalForecastCard", () => {
  it("reports observations, does not produce a forecast with sparse history", () => {
    renderCard([...rows(51, 14_000), ...rows(50, 15_000)]);
    const card = screen.getByRole("region", { name: "Xu hướng đạt mốc Ao5 theo tuần" });
    expect(within(card).getByText("2/2 tuần đủ mẫu đã đạt mốc")).toBeTruthy();
    expect(within(card).getByText("1/2 tuần đủ mẫu đã đạt mốc")).toBeTruthy();
    expect(within(card).getByText("0/2 tuần đủ mẫu đã đạt mốc")).toBeTruthy();
    expect(within(card).getAllByText(/Chưa dự báo: cần 44 tuần đủ mẫu/)).toHaveLength(3);
    expect(within(card).queryByText("70%")).toBeNull();
  });

  it("shows conditional estimate and both chronological test diagnostics only when they pass", () => {
    const good = [true, true, true, false, true, true, true, false, true, true, true, false];
    const sequence = [...Array(12).fill(false), true, true, true, true, true, true, true, false, ...good, ...good] as boolean[];
    renderCard(sequence.flatMap((hit, index) => rows(52 - sequence.length + index, hit ? 9000 : 30_000)));
    const card = screen.getByRole("region", { name: "Xu hướng đạt mốc Ao5 theo tuần" });
    expect(within(card).getAllByText("70%")).toHaveLength(3);
    expect(within(card).getAllByText(/Ước tính thử nghiệm nếu tuần trọn vẹn kế tiếp/)).toHaveLength(3);
    expect(within(card).getAllByText("Khối kiểm tra theo thời gian 1")).toHaveLength(3);
    expect(within(card).getAllByText("Khối kiểm tra theo thời gian 2")).toHaveLength(3);
    expect(within(card).getAllByText(/Sai số Brier: mô hình/)).toHaveLength(6);
    expect(within(card).getByText(/không bảo đảm đã hiệu chuẩn/)).toBeTruthy();
  });

  it("shows an English no-data state with no invented probability", () => {
    localStorage.setItem("cfop-language", "en");
    renderCard([]);
    const card = screen.getByRole("region", { name: "Weekly Ao5 goal attainment" });
    expect(within(card).getAllByText("0/0 qualifying weeks hit target")).toHaveLength(3);
    expect(within(card).getAllByText(/No forecast: need 44 qualifying weeks/)).toHaveLength(3);
    expect(within(card).getByText(/weeks with little or no practice are not misses/)).toBeTruthy();
    expect(within(card).getByText(/not guaranteed calibration/)).toBeTruthy();
  });
});
