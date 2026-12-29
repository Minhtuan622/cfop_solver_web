// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { LanguageProvider } from "@/contexts/LanguageContext";

vi.mock("@/components/common/CubeNet", () => ({ CubeNet: () => <div data-testid="cube-net" />, CUBE_COLOR: { U: "#fff", R: "#f00", F: "#0a0", D: "#ff0", L: "#f80", B: "#00f" } }));
vi.mock("@/components/common/PuzzleScramblePreview", () => ({ PuzzleScramblePreview: ({ eventId }: { eventId: string }) => <div data-testid="puzzle-preview">{eventId} preview</div> }));
vi.mock("@/components/common/SolveTimer", async () => {
  const { useState } = await import("react");
  return { SolveTimer: ({ onComplete, header }: { header?: React.ReactNode; onComplete: (completion: { elapsedMs: number; inspectionMs: number; automaticPenalty: "none"; phaseSplits: [] }) => void }) => { const [readout, setReadout] = useState("00:00.00"); return <div>{header}<button data-testid="solve-timer" onClick={() => { setReadout("00:30.00"); onComplete({ elapsedMs: 30_000, inspectionMs: 0, automaticPenalty: "none", phaseSplits: [] }); }}>{readout}</button></div>; } };
});
vi.mock("@/features/last-layerStudyLab", () => ({ LastLayerStudyLab: () => <div data-testid="last-layer-study" /> }));
vi.mock("recharts", () => ({ Bar: () => null, BarChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, Line: () => null, LineChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>, Tooltip: () => null, XAxis: () => null, YAxis: () => null }));
vi.mock("@/lib/timerEvents", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/timerEvents")>()), generateTimerScramble: async (eventId: string) => `${eventId} scramble` }));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({ feed: { shareRecord: { useMutation: () => ({ mutate: () => undefined }) } }, wca: { records: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) } }, cfopAccount: { me: { useQuery: () => ({ data: null, isLoading: false, isError: false }) }, wca: { profile: { useQuery: () => ({ data: null, isLoading: false, isError: false }) } } } }));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

import TimerLab from "./TimerLab";
import { applyCfopCloudState, createCfopCloudState, mergeCfopCloudStates } from "@/lib/cloudSync";
import { addSolveHistory, readSolveHistory } from "@/lib/solveHistory";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("Timer sau khi đồng bộ cloud", () => {
  it("hiện ngay lượt kéo về mà vẫn giữ lượt vừa giải trên máy", async () => {
    // Lượt có sẵn trên cloud: tạo ở "máy khác" rồi xoá sạch máy này.
    addSolveHistory({ elapsedMs: 12_340, inspectionMs: 0, penalty: "none", phaseSplits: [], input: "R U", inputKind: "scramble", moves: 0, eventId: "333" });
    const remote = createCfopCloudState();
    localStorage.clear();
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-layout-v1", JSON.stringify({ timer: { preset: "analysis", overrides: {}, order: [] } }));
    const view = render(<LanguageProvider><TimerLab /></LanguageProvider>);
    fireEvent.click(await screen.findByTestId("solve-timer"));
    expect(view.container).not.toHaveTextContent("12.34");

    act(() => applyCfopCloudState(mergeCfopCloudStates(createCfopCloudState(), remote)));

    expect(view.container).toHaveTextContent("12.34");
    expect(readSolveHistory().map(entry => entry.elapsedMs).sort()).toEqual([12_340, 30_000]);
    expect(view.container).toHaveTextContent("30.00");
  });
  it("báo lỗi khi không lưu được lượt vừa giải, không thay đổi lịch sử", async () => {
    addSolveHistory({ elapsedMs: 12_340, inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0, eventId: "333" });
    const previous = localStorage.getItem("cfop-solve-history-v1");
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "cfop-solve-history-v1") throw new DOMException("full", "QuotaExceededError");
      return original.call(this, key, value);
    });
    const failure = vi.spyOn(toast, "error");
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><TimerLab /></LanguageProvider>);
    fireEvent.click(await screen.findByTestId("solve-timer"));
    expect(failure).toHaveBeenCalledWith(expect.stringContaining("Không lưu được lịch sử"), expect.objectContaining({ duration: Number.POSITIVE_INFINITY }));
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(previous);
    expect(readSolveHistory().map(entry => entry.elapsedMs)).toEqual([12_340]);
    // Lượt chưa lưu còn giữ trong trang: bộ nhớ dùng lại được thì "Thử lưu lại" ghi đúng một lượt.
    const retry = (failure.mock.calls.at(-1)![1] as unknown as { action: { onClick: () => void } }).action.onClick;
    act(() => retry());
    expect(readSolveHistory()).toHaveLength(1);
    vi.mocked(Storage.prototype.setItem).mockRestore();
    act(() => retry());
    expect(readSolveHistory()).toHaveLength(2);
    act(() => retry());
    expect(readSolveHistory()).toHaveLength(2);
  });

});
