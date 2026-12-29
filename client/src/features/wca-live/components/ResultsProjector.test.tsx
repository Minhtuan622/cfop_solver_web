// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { WcaLiveRow } from "@shared/wcaLive";
import { ResultsProjector } from "./ResultsProjector";

const size = { width: 0, height: 0 };
let resize = () => {};

const rows = (count: number): WcaLiveRow[] =>
  Array.from({ length: count }, (_, i) => ({
    position: i + 1, name: `Người ${i + 1}`, wcaId: `2020TEST${String(i + 1).padStart(2, "0")}`, countryIso2: "VN",
    attempts: Array.from({ length: 5 }, () => ({ text: "9.12", mark: null })),
    average: "9.12", best: "9.12", singleRecord: null, averageRecord: null, advancing: false, advancingQuestionable: false,
  }));
const view = (count: number) => (
  <LanguageProvider>
    <ResultsProjector eventId="333" data={{ roundId: "r1", attemptCount: 5, sortBy: "average", rows: rows(count), updatedAt: "" }} />
  </LanguageProvider>
);
const setSize = (width: number, height: number) => act(() => {
  Object.assign(size, { width, height });
  resize();
});
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const board = () => screen.getByTestId("live-board-rows");

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(size, { width: 1344, height: 700 });
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => size.width);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(() => size.height);
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { resize = callback; }
    observe() {}
    disconnect() {}
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ResultsProjector", () => {
  it("mờ ở 9.400 ms và sang trang ở 10.000 ms", () => {
    render(view(21));
    tick(9_399);
    expect(board()).toHaveStyle({ opacity: 1 });
    tick(1);
    expect(board()).toHaveStyle({ opacity: 0 });
    tick(599);
    expect(screen.getByText("Người 1")).toBeInTheDocument();
    tick(1);
    expect(board()).toHaveStyle({ opacity: 1 });
    expect(screen.queryByText("Người 1")).toBeNull();
  });

  it("phóng to màn giữa lúc đang mờ, chỉ còn một trang, thì bảng hiện lại", () => {
    render(view(21));
    tick(9_500);
    expect(board()).toHaveStyle({ opacity: 0 });
    setSize(3744, 1960);
    expect(board()).toHaveStyle({ opacity: 1 });
    expect(screen.getByText("Người 21")).toBeInTheDocument();
    tick(30_000);
    expect(board()).toHaveStyle({ opacity: 1 });
  });

  it("dữ liệu mới giữa lúc đang mờ, còn một trang hay không còn ai, đều không để bảng trống", () => {
    const { rerender } = render(view(21));
    tick(9_500);
    rerender(view(4));
    expect(board()).toHaveStyle({ opacity: 1 });
    rerender(view(0));
    expect(screen.getByRole("status")).toHaveTextContent("Vòng này chưa có kết quả");
    rerender(view(21));
    expect(board()).toHaveStyle({ opacity: 1 });
  });

  it("tạm dừng thì không lật, chuyển tay được, tiếp tục thì lật lại; thoát thì không còn timer", () => {
    const { unmount } = render(view(21));
    fireEvent.click(screen.getByRole("button", { name: "Tạm dừng lật trang" }));
    tick(30_000);
    expect(screen.getByText("Người 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    expect(screen.queryByText("Người 1")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Trang trước" }));
    fireEvent.click(screen.getByRole("button", { name: "Tiếp tục lật trang" }));
    tick(10_000);
    expect(screen.queryByText("Người 1")).toBeNull();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("màn hẹp hiện hạng, tên, kết quả và mở được từng lượt; mở ra thì dừng lật trang", () => {
    Object.assign(size, { width: 358, height: 400 });
    render(view(21));
    expect(screen.getAllByRole("columnheader").map(cell => cell.textContent)).toEqual(["#", "Tên", "Trung bình"]);
    fireEvent.click(screen.getByRole("button", { name: "Xem lượt của Người 1, hạng 1" }));
    expect(screen.getByRole("dialog", { name: "Người 1" })).toHaveTextContent("Lượt 5");
    tick(30_000);
    expect(board()).toHaveTextContent("Người 1");
    expect(board()).toHaveStyle({ opacity: 1 });
  });
});
