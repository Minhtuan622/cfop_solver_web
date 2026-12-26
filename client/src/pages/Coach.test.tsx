import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Coach from "./Coach";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import type { SolveHistoryEntry, SplitPhase } from "@/lib/solveHistory";
import { PHONE_GROUPS, NAV_GROUPS } from "@/components/nav/navDestinations";

const DAY = 24 * 60 * 60 * 1000;
const PHASES: SplitPhase[] = ["Cross", "F2L", "OLL", "PLL"];
function solve(id: string, days: number, overrides: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return { id, createdAt: Date.now() - days * DAY, elapsedMs: 10_000, inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual", ...overrides };
}
const save = (entries: SolveHistoryEntry[]) => localStorage.setItem("cfop-solve-history-v1", JSON.stringify(entries));
const mount = () => render(<LanguageProvider><Coach /></LanguageProvider>);
const section = (heading: string) => within(screen.getByRole("heading", { name: heading }).closest("section")!);
const splitDurations = [1000, 7000, 1000, 1000];
const splits = PHASES.map((phase, i) => ({ phase, elapsedMs: splitDurations[i], markedAtMs: splitDurations.slice(0, i + 1).reduce((sum, ms) => sum + ms, 0) }));

beforeEach(() => { localStorage.clear(); localStorage.setItem("cfop-language", "vi"); });
afterEach(cleanup);

describe("Rubik Coach dashboard", () => {
  it("offers a useful starting step without fabricating a weak phase", () => {
    mount();
    expect(screen.getByRole("heading", { name: "Rubik Coach" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Xây dữ liệu nền" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mở Bấm giờ" }).getAttribute("href")).toBe("/timer");
    expect(screen.getByText(/Chưa đủ mẫu để nhận xét xu hướng/)).toBeTruthy();
    expect(screen.getByText(/Chưa có dữ liệu thời gian theo giai đoạn/)).toBeTruthy();
    expect(screen.queryByText(/Gợi ý tập trung/)).toBeNull();
  });

  it("updates after local/cloud history changes and excludes partial/video/non-3×3 data", () => {
    mount();
    const entries = Array.from({ length: 5 }, (_, i) => solve(`valid-${i}`, 1, { penalty: i === 0 ? "+2" : "none" }));
    save([...entries, solve("dnf", 2, { penalty: "DNF" }), solve("oh", 1, { eventId: "333oh" }), solve("case", 1, { tags: ["OLL-01"] }), solve("video", 1, { source: "video" })]);
    act(() => window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
    expect(screen.getByRole("heading", { name: "Đo đủ các giai đoạn" })).toBeTruthy();
    expect(screen.getByText(/0\/5 lượt hợp lệ có đủ 4 mốc/)).toBeTruthy();
    expect(section("Tổng quan").getByText("00:10.40")).toBeTruthy();
    expect(screen.queryByText(/Gợi ý tập trung/)).toBeNull();
  });

  it("shows actual phase evidence, supports a focused exercise and compares adequate weekly samples", () => {
    save([...Array.from({ length: 5 }, (_, i) => solve(`recent-${i}`, 1, { phaseSplits: splits })),
      ...Array.from({ length: 5 }, (_, i) => solve(`prior-${i}`, 8, { elapsedMs: 12_000 }))]);
    mount();
    expect(screen.getByRole("heading", { name: "Gợi ý tập trung: F2L" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mở thư viện công thức" }).getAttribute("href")).toBe("/learn/catalog");
    expect(screen.getByText(/5\/10 lượt hợp lệ có đủ 4 mốc/)).toBeTruthy();
    expect(section("Thời gian theo giai đoạn CFOP").getByText(/00:07.00 · 70\s*%/)).toBeTruthy();
    expect(screen.getByText(/Trung bình tuần gần nhất nhanh hơn 00:02.00/)).toBeTruthy();
  });

  it("prioritizes measurable penalties before guessing about phase timing", () => {
    save(Array.from({ length: 10 }, (_, i) => solve(`penalty-${i}`, 1, { penalty: i === 0 ? "DNF" : i === 1 ? "+2" : "none" })));
    mount();
    expect(screen.getByRole("heading", { name: "Ưu tiên giảm lỗi và hình phạt" })).toBeTruthy();
    expect(screen.getByText(/2\/10 lượt \(20\s*%\) bị \+2 hoặc DNF/)).toBeTruthy();
    expect(section("Kế hoạch luyện tiếp theo").getByRole("link", { name: "Xem Kết quả" }).getAttribute("href")).toBe("/history");
  });

  it("renders a complete English empty state", () => {
    localStorage.setItem("cfop-language", "en");
    mount();
    expect(screen.getByRole("heading", { name: "Build your baseline" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open Timer" }).getAttribute("href")).toBe("/timer");
    expect(screen.getByText(/No phase timing is available/)).toBeTruthy();
    expect(screen.getByText(/No external AI or additional data transfer/)).toBeTruthy();
  });

  it("is reachable through every desktop and phone navigation style", () => {
    for (const groups of [...Object.values(NAV_GROUPS), ...Object.values(PHONE_GROUPS)]) {
      const destinations = groups.flatMap(group => group.items).filter(item => item.href === "/coach");
      expect(destinations).toHaveLength(1);
      expect(destinations[0].active("/coach")).toBe(true);
    }
  });
});
