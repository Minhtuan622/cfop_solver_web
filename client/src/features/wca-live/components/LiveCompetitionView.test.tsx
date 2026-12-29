// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { screen, waitFor } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { LiveCompetitionView } from "./LiveCompetitionView";

const state = vi.hoisted(() => ({ detail: {} as object, results: {} as object }));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  wca: {
    liveCompetition: { useQuery: () => state.detail },
    liveRound: { useQuery: () => state.results },
    competitionInfo: { useQuery: () => ({ data: { name: "Da Nang New Year 2027" } }) },
  },
}));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));

const show = () => render(<LanguageProvider><LiveCompetitionView competitionId="DaNangNew2027" /></LanguageProvider>);
const round = { id: "r1", eventId: "333", eventName: "3x3x3", number: 1, status: "live", startsAt: "2026-12-23T02:00:00Z" };
const row = { position: 1, name: "Nguyễn Minh Anh", countryIso2: "VN", attempts: [], average: "8.40", best: "6.90", singleRecord: null, averageRecord: null, advancing: true, advancingQuestionable: false };

describe("LiveCompetitionView", () => {
  afterEach(cleanup);

  it("mất mạng khi làm mới thì giữ bảng cũ và nói rõ là số cũ", () => {
    state.detail = { data: { name: "Hanoi", timezone: "Asia/Ho_Chi_Minh", rounds: [round] }, isError: true, refetch: vi.fn() };
    state.results = { data: { roundId: "r1", attemptCount: 5, sortBy: "average", rows: [row] }, isError: true, dataUpdatedAt: Date.now(), refetch: vi.fn() };
    show();
    expect(screen.getByText("Nguyễn Minh Anh")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("đang giữ kết quả lần trước");
    expect(screen.getByText(/giờ theo giải \(GMT\+7\)/)).toBeInTheDocument();
  });

  it("bảng toàn màn hình cũng nói rõ là số cũ", () => {
    state.detail = { data: { name: "Hanoi", timezone: "Asia/Ho_Chi_Minh", rounds: [round] }, refetch: vi.fn() };
    state.results = { data: { roundId: "r1", attemptCount: 5, sortBy: "average", rows: [row] }, isError: true, dataUpdatedAt: Date.now(), refetch: vi.fn() };
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    show();
    fireEvent.click(screen.getByRole("button", { name: /toàn màn hình/i }));
    expect(screen.getByRole("alert")).toHaveTextContent("đang giữ kết quả lần trước");
  });

  it("toàn màn hình: che phần còn lại của trang, Esc thoát và focus về nút đã mở", async () => {
    state.detail = { data: { name: "Hanoi", timezone: "Asia/Ho_Chi_Minh", rounds: [round] }, refetch: vi.fn() };
    state.results = { data: { roundId: "r1", attemptCount: 5, sortBy: "average", rows: [row] }, dataUpdatedAt: Date.now(), refetch: vi.fn() };
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    show();
    const enter = screen.getByRole("button", { name: "Toàn màn hình" });
    fireEvent.click(enter);
    expect(screen.queryByRole("button", { name: "Toàn màn hình" })).toBeNull();
    expect(screen.getByRole("button", { name: "Thoát toàn màn hình" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(enter).toHaveFocus());
  });

  it("vào thẳng bằng ?tv=1 thì thoát ra focus ở tiêu đề trang", async () => {
    window.history.replaceState(null, "", "/wca/live/DaNangNew2027?tv=1");
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Thoát toàn màn hình" }));
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveFocus());
    window.history.replaceState(null, "", "/");
  });

  it("giải chưa có kết quả trực tiếp thì gọi bằng tên và không báo đang thi", () => {
    state.detail = { isError: true, error: { data: { code: "NOT_FOUND" }, message: "x" }, refetch: vi.fn() };
    state.results = { dataUpdatedAt: 0 };
    show();
    expect(screen.getByRole("heading", { name: "Da Nang New Year 2027" })).toBeInTheDocument();
    expect(screen.getByText("Giải này chưa có kết quả trực tiếp trên WCA Live")).toBeInTheDocument();
    expect(screen.queryByText("Đang thi")).not.toBeInTheDocument();
  });
});
