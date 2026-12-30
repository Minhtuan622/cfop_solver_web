// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";

vi.mock("@/components/common/CubeNet", () => ({ CubeNet: () => <div data-testid="cube-net" />, CUBE_COLOR: { U: "#fff", R: "#f00", F: "#0a0", D: "#ff0", L: "#f80", B: "#00f" } }));
vi.mock("@/components/common/PuzzleScramblePreview", () => ({ PuzzleScramblePreview: ({ eventId }: { eventId: string }) => <div data-testid="puzzle-preview">{eventId} preview</div> }));
vi.mock("@/components/common/SolveTimer", async () => {
  const { useState } = await import("react");
  return { SolveTimer: ({ onComplete, header }: { header?: React.ReactNode; onComplete: (completion: { elapsedMs: number; inspectionMs: number; automaticPenalty: "none"; phaseSplits: [] }) => void }) => { const [readout, setReadout] = useState("00:00.00"); return <div>{header}<button data-testid="solve-timer" onClick={() => { setReadout("00:30.00"); onComplete({ elapsedMs: 30_000, inspectionMs: 0, automaticPenalty: "none", phaseSplits: [] }); }}>{readout}</button></div>; } };
});
vi.mock("@/features/last-layerStudyLab", () => ({ LastLayerStudyLab: () => <div data-testid="last-layer-study" /> }));
vi.mock("recharts", () => ({ Bar: () => null, BarChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, Line: () => null, LineChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, Tooltip: () => null, XAxis: () => null, YAxis: () => null }));
const scrambleState = vi.hoisted(() => ({ failed: false }));
vi.mock("@/lib/timerEvents", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/timerEvents")>()), generateTimerScramble: async (eventId: string) => { if (scrambleState.failed) throw new Error("private-test"); return `${eventId} scramble`; } }));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({ feed: { shareRecord: { useMutation: () => ({ mutate: () => undefined }) } }, wca: { records: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) } }, cfopAccount: { me: { useQuery: () => ({ data: null, isLoading: false, isError: false }) }, wca: { profile: { useQuery: () => ({ data: null, isLoading: false, isError: false }) } } } }));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

import { translate } from "@/lib/i18n";
import TimerLab from "./TimerLab";
import Coach from "./Coach";
import { ACCOUNT_OWNER_KEY } from "@/lib/accountData";
import { readCoachTimerRequest } from "@/lib/coachTimerLink";
import { readSolveHistory } from "@/lib/solveHistory";
import { readPendingScramble, writePendingScramble } from "@/features/timer/lib/pendingScramble";
import { toast } from "sonner";

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  scrambleState.failed = false;
  window.history.replaceState(null, "", "/");
});

const recentHeading = () => screen.queryByRole("heading", { name: translate("vi", "timer.recent.title") });
const renderTimer = (layout?: unknown) => {
  localStorage.setItem("cfop-language", "vi");
  if (layout) localStorage.setItem("cfop-layout-v1", JSON.stringify({ timer: layout }));
  return render(<LanguageProvider><TimerLab /></LanguageProvider>);
};

describe("Timer bố cục tùy chỉnh", () => {
  it("balanced shows the stats but not the recent list", async () => {
    renderTimer();
    await screen.findByTestId("solve-timer");
    expect(screen.getByRole("button", { name: /Tốt nhất/ })).toBeInTheDocument();
    expect(recentHeading()).toBeNull();
    expect(screen.queryByRole("link", { name: "Báo lỗi này (mở tab mới)" })).toBeNull();
  });

  it("offers a contextual report only when scramble generation fails", async () => {
    scrambleState.failed = true;
    renderTimer();
    const link = await screen.findByRole("link", { name: "Báo lỗi này (mở tab mới)" });
    expect(link).toHaveAttribute("href", "/report-bug?category=timer");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link.closest("[data-focus-hide]")).toBeInTheDocument();
    expect(screen.getByText(/Không thể tạo scramble/)).toBeInTheDocument();
    expect(screen.queryByText("private-test")).toBeNull();
  });

  it("analysis adds the recent list, an override can hide the stats", async () => {
    renderTimer({ preset: "analysis", overrides: { stats: false }, order: [] });
    await screen.findByTestId("solve-timer");
    expect(recentHeading()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tốt nhất/ })).toBeNull();
  });
});

describe("Coach baseline to Timer journey", () => {
  it("asks before switching a previous 2×2 Timer to normal 3×3; records only a user-started solve", async () => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-timer-event", "222");
    window.history.replaceState(null, "", "/coach");
    const coach = render(<LanguageProvider><Coach /></LanguageProvider>);
    fireEvent.click(screen.getByText("Mở Bấm giờ", { exact: true }));
    expect(window.location.pathname).toBe("/timer");
    coach.unmount();
    renderTimer();
    const dialog = await screen.findByRole("dialog", {name: "Thiết lập luyện từ Coach"});
    expect(localStorage.getItem("cfop-timer-event")).toBe("222");
    expect(localStorage.getItem("cfop-solve-history-v1")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", {name: "Áp dụng thiết lập"}));
    expect(localStorage.getItem("cfop-timer-event")).toBe("333");
    expect(localStorage.getItem("cfop-timer-practice")).toBe("standard");
    await screen.findByTestId("solve-timer");
    expect(localStorage.getItem("cfop-solve-history-v1")).toBeNull();
    fireEvent.click(screen.getByTestId("solve-timer"));
    expect(JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]")).toEqual([expect.objectContaining({ eventId: "333", elapsedMs: 30000 })]);
    expect(readCoachTimerRequest(window.location.search)).toBeNull();
    cleanup();
    window.history.replaceState(null, "", "/coach");
    render(<LanguageProvider><Coach /></LanguageProvider>);
    expect(screen.getByText(/0\/1 lượt hợp lệ có đủ 4 mốc/)).toBeTruthy();
  });
});

describe("Coach Timer request safeguards", () => {
  it("keeps the previous Timer selection on cancel, and rejects a stale account request", async () => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-timer-event", "222");
    for (const stale of [false, true]) {
      window.history.replaceState(null, "", "/coach");
      const coach = render(<LanguageProvider><Coach /></LanguageProvider>);
      fireEvent.click(screen.getByRole("button", {name: "Mở Bấm giờ"}));
      const search = window.location.search;
      expect(readCoachTimerRequest(search)).toBe("baseline");
      coach.unmount();
      if (stale) localStorage.setItem(ACCOUNT_OWNER_KEY, "7");
      const timer = renderTimer();
      await screen.findByTestId("solve-timer");
      if (stale) {
        expect(screen.queryByRole("dialog", {name: "Thiết lập luyện từ Coach"})).toBeNull();
      } else {
        const dialog = await screen.findByRole("dialog", {name: "Thiết lập luyện từ Coach"});
        fireEvent.click(within(dialog).getByRole("button", {name: "Giữ thiết lập hiện tại"}));
        expect(readCoachTimerRequest(search)).toBeNull();
      }
      expect(localStorage.getItem("cfop-timer-event")).toBe("222");
      expect(localStorage.getItem("cfop-solve-history-v1")).toBeNull();
      timer.unmount();
    }
  });
});

describe("External typed Timer reading recovery", () => {
  it("retains the exact input and pending scramble on a History write failure, then saves only one real reading on retry", async () => {
    const originalScramble = "R U R'";
    localStorage.setItem("cfop-timer-event", "333");
    writePendingScramble({ eventId: "333", practiceKind: "standard", scramble: originalScramble, draw: null });
    renderTimer();
    await screen.findByTestId("solve-timer");
    fireEvent.click(screen.getByRole("button", { name: "Tùy chọn" }));
    const options = await screen.findByRole("dialog", { name: "Tùy chọn" });
    const input = within(options).getByRole("textbox", { name: "Nhập thời gian" });
    fireEvent.change(input, { target: { value: "12.347" } });
    const originalWrite = Storage.prototype.setItem;
    const failed = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function(this: Storage, key, value) {
      if (this === localStorage && key === "cfop-solve-history-v1") throw new DOMException("quota", "QuotaExceededError");
      return originalWrite.call(this, key, value);
    });
    const notify = vi.spyOn(toast, "error").mockImplementation(() => "");
    try {
      fireEvent.click(within(options).getByRole("button", { name: "Lưu lượt" }));
      expect(notify).toHaveBeenCalledWith(translate("vi", "timer.historySaveFailed"));
      expect(readSolveHistory()).toEqual([]);
      expect(readPendingScramble("333", "standard")?.scramble).toBe(originalScramble);
      expect(options).toBeInTheDocument();
      expect(input).toHaveValue("12.347");
      failed.mockRestore();
      fireEvent.click(within(options).getByRole("button", { name: "Lưu lượt" }));
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Tùy chọn" })).toBeNull());
      expect(readSolveHistory()).toEqual([expect.objectContaining({
        eventId: "333", elapsedMs: 12347, inspectionMs: 0, input: originalScramble,
        penalty: "none", source: "manual", phaseSplits: [], moves: 0, solution: "",
      })]);
      await waitFor(() => expect(readPendingScramble("333", "standard")?.scramble).toBe("333 scramble"));
      fireEvent.click(screen.getByRole("button", { name: "Tùy chọn" }));
      expect(within(await screen.findByRole("dialog", { name: "Tùy chọn" })).getByRole("textbox", { name: "Nhập thời gian" })).toHaveValue("");
    } finally {
      failed.mockRestore();
      notify.mockRestore();
    }
  });
});
