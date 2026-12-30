import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Coach from "./Coach";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { readCoachTimerRequest } from "@/lib/coachTimerLink";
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
afterEach(() => { cleanup(); sessionStorage.clear(); window.history.replaceState(null, "", "/"); vi.restoreAllMocks(); });

describe("Rubik Coach dashboard", () => {
  it("offers a useful starting step without fabricating a weak phase", () => {
    mount();
    expect(screen.getByRole("heading", { name: "Rubik Coach" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Xây dữ liệu nền" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mở Bấm giờ" })).toBeTruthy();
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

  it("requests a confirmed full 3×3 setup with CFOP split capture for the measure recommendation", () => {
    localStorage.setItem("cfop-timer-event", "222");
    save(Array.from({ length: 5 }, (_, i) => solve(`unmeasured-${i}`, 1)));
    window.history.replaceState(null, "", "/coach");
    mount();
    expect(screen.getByRole("heading", { name: "Đo đủ các giai đoạn" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mở Bấm giờ" }));
    expect(readCoachTimerRequest(window.location.search)).toBe("remeasure");
    expect(localStorage.getItem("cfop-timer-event")).toBe("222");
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

  it("shows pooled coverage plus separate adequate phase evidence for mixed measurement sources", () => {
    const smartDurations = [4000, 3000, 1000, 2000];
    const smartSplits = PHASES.map((phase, i) => ({ phase, elapsedMs: smartDurations[i], markedAtMs: smartDurations.slice(0, i + 1).reduce((sum, ms) => sum + ms, 0) }));
    const manual = Array.from({ length: 5 }, (_, i) => solve(`manual-${i}`, 1, { phaseSplits: splits }));
    const smart = Array.from({ length: 5 }, (_, i) => solve(`smart-${i}`, 1, { phaseSplits: smartSplits, source: "smartcube" }));
    const other = [solve("legacy", 1, { source: undefined, phaseSplits: splits }), solve("ble", 1, { source: "bluetooth", phaseSplits: smartSplits })];
    const excluded = [solve("practice", 1, { phaseSplits: splits, sessionId: "practice:f2l" }), solve("video", 1, { phaseSplits: smartSplits, source: "video" }), solve("penalty", 1, { phaseSplits: smartSplits, source: "smartcube", penalty: "+2" })];
    save([...manual, ...smart, ...other, ...excluded]);
    mount();
    const card = section("Thời gian theo giai đoạn CFOP");
    expect(card.getByText(/Nguồn mẫu đủ mốc: thủ công 5 · Smart Cube 5 · Bluetooth hoặc không rõ 2/)).toBeTruthy();
    expect(card.getByText(/Tổng quan và gợi ý giai đoạn dùng tất cả mẫu đủ mốc/)).toBeTruthy();
    expect(card.getByText(/00:02.50 · 25\s*%/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Gợi ý tập trung: Cross" })).toBeTruthy();
    expect(card.getByText(/ghi mốc thủ công · 5 mẫu: Cross 00:01.00.*F2L 00:07.00/)).toBeTruthy();
    expect(card.getByText(/Smart Cube · 5 mẫu: Cross 00:04.00.*F2L 00:03.00/)).toBeTruthy();
    save([...manual, ...smart.slice(0, 4), ...other, ...excluded]);
    act(() => window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
    expect(card.getByText(/Nguồn mẫu đủ mốc: thủ công 5 · Smart Cube 4 · Bluetooth hoặc không rõ 2/)).toBeTruthy();
    expect(card.getByText(/Smart Cube: 4\/5 mẫu, chưa đủ để hiện riêng/)).toBeTruthy();
    expect(card.queryByText(/Smart Cube · 5 mẫu:/)).toBeNull();
    expect(card.getByText(/ghi mốc thủ công · 5 mẫu:/)).toBeTruthy();
  });

  it("labels unknown source coverage but neither guesses the method nor repeats a single known method", () => {
    save(Array.from({ length: 5 }, (_, i) => solve(`manual-${i}`, 1, { phaseSplits: splits })));
    mount();
    const card = section("Thời gian theo giai đoạn CFOP");
    expect(card.getByText(/Nguồn mẫu đủ mốc: thủ công 5 · Smart Cube 0 · Bluetooth hoặc không rõ 0/)).toBeTruthy();
    expect(card.queryByText(/Tổng quan và gợi ý giai đoạn dùng tất cả mẫu đủ mốc/)).toBeNull();
    expect(card.queryByText(/ghi mốc thủ công · 5 mẫu:/)).toBeNull();
    save([...Array.from({ length: 5 }, (_, i) => solve(`manual-${i}`, 1, { phaseSplits: splits })), solve("one-unknown", 1, { phaseSplits: splits, source: undefined })]);
    act(() => window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
    expect(card.getByText(/Nguồn mẫu đủ mốc: thủ công 5 · Smart Cube 0 · Bluetooth hoặc không rõ 1/)).toBeTruthy();
    expect(card.getByText(/Tổng quan và gợi ý giai đoạn dùng tất cả mẫu đủ mốc/)).toBeTruthy();
    expect(card.getByText(/ghi mốc thủ công · 5 mẫu:/)).toBeTruthy();
    expect(card.queryByText(/Smart Cube · .* mẫu:/)).toBeNull();
    save(Array.from({ length: 5 }, (_, i) => solve(`legacy-${i}`, 1, { phaseSplits: splits, source: i % 2 ? "bluetooth" : undefined })));
    act(() => window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
    expect(card.getByText(/Nguồn mẫu đủ mốc: thủ công 0 · Smart Cube 0 · Bluetooth hoặc không rõ 5/)).toBeTruthy();
    expect(card.getByText(/Tổng quan và gợi ý giai đoạn dùng tất cả mẫu đủ mốc/)).toBeTruthy();
    expect(card.queryByText(/ghi mốc thủ công · 5 mẫu:/)).toBeNull();
    expect(card.queryByText(/Smart Cube · 5 mẫu:/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Gợi ý tập trung: F2L" })).toBeTruthy();
  });

  it("prioritizes measurable penalties before guessing about phase timing", () => {
    save(Array.from({ length: 10 }, (_, i) => solve(`penalty-${i}`, 1, { penalty: i === 0 ? "DNF" : i === 1 ? "+2" : "none" })));
    mount();
    expect(screen.getByRole("heading", { name: "Ưu tiên giảm lỗi và hình phạt" })).toBeTruthy();
    expect(screen.getByText(/2\/10 lượt \(20\s*%\) bị \+2 hoặc DNF/)).toBeTruthy();
    expect(section("Kế hoạch luyện tiếp theo").getByRole("link", { name: "Xem Kết quả" }).getAttribute("href")).toBe("/history");
  });

  it("explains adequate and insufficient measured-source evidence in English", () => {
    localStorage.setItem("cfop-language", "en");
    save([...Array.from({ length: 5 }, (_, i) => solve(`manual-${i}`, 1, { phaseSplits: splits })), solve("smart", 1, { phaseSplits: splits, source: "smartcube" }), solve("unknown", 1, { phaseSplits: splits, source: undefined })]);
    mount();
    expect(screen.getByText(/Complete split sample sources: manual 5 · Smart Cube 1 · Bluetooth or unknown 1/)).toBeTruthy();
    expect(screen.getByText(/The overview and phase suggestion use all complete split samples, pooling sources when present/)).toBeTruthy();
    expect(screen.getByText(/manual splits · 5 samples: Cross 00:01.00/)).toBeTruthy();
    expect(screen.getByText(/Smart Cube: 1\/5 samples, not enough for a separate summary/)).toBeTruthy();
  });

  it("renders a complete English empty state", () => {
    localStorage.setItem("cfop-language", "en");
    mount();
    expect(screen.getByRole("heading", { name: "Build your baseline" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open Timer" })).toBeTruthy();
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


describe("Coach weekly practice goal", () => {
  const heading = "Mục tiêu luyện tuần";
  const choose = (name: string) => fireEvent.click(section(heading).getByRole("button", { name }));

  it("does not imply achievement with no attempts or a one-solve sample, and remembers the goal after remount", () => {
    const view = mount();
    expect(section(heading).getByRole("button", { name: "Không đặt" }).getAttribute("aria-pressed")).toBe("true");
    choose("Sub-20");
    expect(section(heading).getByText(/Chưa có lượt giải 3×3/)).toBeTruthy();
    expect(section(heading).queryByRole("progressbar")).toBeNull();
    save([solve("one", 1, { elapsedMs: 12_000 })]);
    act(() => window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
    expect(section(heading).getByText("1/1 lượt đạt Sub-20")).toBeTruthy();
    expect(section(heading).getByText(/Cần thêm 9 lượt/)).toBeTruthy();
    expect(section(heading).queryByText(/Đạt mục tiêu luyện tuần theo/)).toBeNull();
    expect(section(heading).queryByRole("progressbar")).toBeNull();
    view.unmount();
    mount();
    expect(section(heading).getByRole("button", { name: "Sub-20" }).getAttribute("aria-pressed")).toBe("true");
    choose("Không đặt");
    expect(localStorage.getItem("cfop-coach-goal-v1")).toBeNull();
    expect(section(heading).queryByText(/1\/1 lượt/)).toBeNull();
  });

  it("labels weekly achievement only from adequate hit-rate and valid mean evidence", () => {
    save([...Array.from({ length: 8 }, (_, i) => solve(`under-${i}`, 1, { elapsedMs: 15_000 })),
      solve("exact", 1, { elapsedMs: 18_000, penalty: "+2" }),
      solve("dnf", 1, { penalty: "DNF" }),
      ...Array.from({ length: 10 }, (_, i) => solve(`prior-${i}`, 8, { elapsedMs: i < 3 ? 15_000 : 25_000 }))]);
    mount();
    choose("Sub-20");
    let card = section(heading);
    expect(card.getByText("8/10 lượt đạt Sub-20")).toBeTruthy();
    expect(card.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("8");
    expect(card.getByText(/Đạt mục tiêu luyện tuần theo/)).toBeTruthy();
    expect(card.getByText(/7 ngày liền trước: 3\/10 lượt dưới mốc \(30\s*%\)/)).toBeTruthy();
    choose("Sub-15");
    card = section(heading);
    expect(card.getByText("0/10 lượt đạt Sub-15")).toBeTruthy();
    expect(card.getByText("Chưa đạt mục tiêu luyện tuần.")).toBeTruthy();
  });

  it("does not claim persistence when local storage rejects the goal", () => {
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "cfop-coach-goal-v1") throw new DOMException("full", "QuotaExceededError");
      original.call(this, key, value);
    });
    mount();
    choose("Sub-10");
    expect(section(heading).getByText(/Không lưu được lựa chọn/)).toBeTruthy();
    expect(section(heading).getByRole("button", { name: "Sub-10" }).getAttribute("aria-pressed")).toBe("true");
    expect(localStorage.getItem("cfop-coach-goal-v1")).toBeNull();
  });

  it("exposes the goal rules and controls in English", () => {
    localStorage.setItem("cfop-language", "en");
    localStorage.setItem("cfop-coach-goal-v1", "10000");
    save(Array.from({ length: 10 }, (_, i) => solve(`dnf-${i}`, 1, { penalty: "DNF" })));
    mount();
    const card = section("Weekly practice goal");
    expect(card.getByText("0/10 attempts under Sub-10")).toBeTruthy();
    expect(card.getByText("Weekly practice goal not yet met.")).toBeTruthy();
    expect(card.getByText(/DNF misses the target and is excluded from the mean/)).toBeTruthy();
    expect(card.getByText(/not an official WCA Ao5/)).toBeTruthy();
  });
});
