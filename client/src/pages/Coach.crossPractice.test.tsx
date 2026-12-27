// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import { crossPracticeKey, readCrossPractice } from "@/features/coach/lib/coachCrossPractice";
import Coach from "./Coach";
import { generateTimerScramble } from "@/lib/timerEvents";

vi.mock("@/lib/timerEvents", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/timerEvents")>()),
  generateTimerScramble: vi.fn(async () => "R U F' D2 L B2"),
}));

let clock = 100;
const mount = () => render(<LanguageProvider><Coach /></LanguageProvider>);
const card = () => within(screen.getByRole("region", { name: "Luyện Cross riêng" }));
const click = (name: string) => fireEvent.click(card().getByRole("button", { name }));
const open = async () => {
  click("Mở bài luyện Cross");
  await card().findByRole("button", { name: "Bắt đầu Cross" });
};
async function time(ms = 2300) {
  click("Bắt đầu Cross");
  clock += ms;
  click("Dừng Cross");
}
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "vi");
  localStorage.setItem("cfop-solve-history-v1", "[]");
  localStorage.setItem("cfop-timer-event", "222");
  clock = 100;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Coach Cross-only drill through actual entry", () => {
  it("requires a genuine measured stop and explicit self-confirmation, then retains local results across reload", async () => {
    let view = mount();
    await open();
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
    await time();
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
    click("Lưu Cross đúng");
    expect(readCrossPractice(crossPracticeKey())).toEqual([expect.objectContaining({ elapsedMs: 2300, outcome: "correct" })]);
    expect(card().getByText(/1 lượt đã lưu · 1 đúng tự xác nhận · 0 DNF/)).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe("[]");
    expect(localStorage.getItem("cfop-timer-event")).toBe("222");
    view.unmount();
    view = mount();
    expect(card().getByText(/1 lượt đã lưu · 1 đúng tự xác nhận · 0 DNF/)).toBeTruthy();
    await open();
    await time();
    click("Lưu DNF");
    expect(card().getByText(/2 lượt đã lưu · 1 đúng tự xác nhận · 1 DNF/)).toBeTruthy();
    click("Xóa nhật ký Cross riêng");
    click("Hủy");
    expect(readCrossPractice(crossPracticeKey())).toHaveLength(2);
    click("Xóa nhật ký Cross riêng");
    click("Xác nhận xóa");
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
  });

  it("cancels hidden, stopped-but-discarded, and switched-owner attempts without saving", async () => {
    mount();
    await open();
    click("Bắt đầu Cross");
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(card().getByText(/Lượt đang luyện đã hủy/)).toBeTruthy();
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    await open();
    await time();
    click("Hủy");
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
    await open();
    await time();
    localStorage.setItem(ACCOUNT_OWNER_KEY, "7");
    act(() => window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
    expect(card().queryByRole("button", { name: "Lưu Cross đúng" })).toBeNull();
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
    expect(localStorage.getItem("cfop-coach-cross-v1:guest")).toBeNull();
  });

  it("discards a stale scramble request and an unconfirmed stop on reload", async () => {
    let resolve!: (value: string) => void;
    vi.mocked(generateTimerScramble).mockImplementationOnce(() => new Promise<string>(done => { resolve = done; }));
    let view = mount();
    click("Mở bài luyện Cross");
    click("Đóng bài luyện");
    await act(async () => resolve("R U"));
    expect(card().queryByRole("button", { name: "Bắt đầu Cross" })).toBeNull();
    await open();
    await time();
    view.unmount();
    view = mount();
    expect(card().queryByRole("button", { name: "Lưu Cross đúng" })).toBeNull();
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
  });

  it("keeps the unsaved result pending after a storage failure, with no false success", async () => {
    mount();
    await open();
    await time();
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => { throw new Error("quota"); });
    click("Lưu Cross đúng");
    expect(card().getByText(/Không lưu được lượt này/)).toBeTruthy();
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
    click("Lưu Cross đúng");
    expect(readCrossPractice(crossPracticeKey())).toHaveLength(1);
  });
});
