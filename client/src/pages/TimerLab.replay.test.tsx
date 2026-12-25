// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { fireEvent, screen, waitFor, within } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";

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

const replayFixture: SolveHistoryEntry = {
  id: "replay-fixture",
  createdAt: 1_700_000_000_000,
  elapsedMs: 4_000,
  inspectionMs: 0,
  input: "R U",
  inputKind: "scramble",
  moves: 2,
  penalty: "none",
  solution: "D' L'",
  note: "Fixture replay only",
  tags: ["test"],
  phaseSplits: [],
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("Timer replay với solution đã lưu", () => {
  it("giữ kết quả vừa hoàn tất trên timer khi scramble kế tiếp được tạo", async () => {
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><TimerLab /></LanguageProvider>);
    fireEvent.click(await screen.findByTestId("solve-timer"));
    await waitFor(() => expect(screen.getByTestId("solve-timer")).toHaveTextContent("00:30.00"));
    expect(screen.queryByText("Đã lưu lượt vào nhật ký.")).not.toBeInTheDocument();
  });

  it("mở dialog phát lại solution: khối Cubing.js tự chạy cả chuỗi", async () => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([replayFixture]));

    render(<LanguageProvider><TimerLab /></LanguageProvider>);
    fireEvent.click(screen.getByRole("button", { name: /Tốt nhất/ }));

    const replayAction = await screen.findByRole("button", { name: "Phát lời giải" });
    fireEvent.click(replayAction);

    expect(await screen.findByText("PHÁT LẠI LỜI GIẢI THỰC TẾ")).toBeInTheDocument();
    expect(screen.getByText("D' L'")).toBeInTheDocument();
    const replayDialog = screen.getByRole("dialog", { name: "PHÁT LẠI LỜI GIẢI THỰC TẾ" });
    expect(within(replayDialog).getByText("Số nước")).toBeInTheDocument();
    expect(within(replayDialog).getByText(/TPS 0\.50/)).toBeInTheDocument();
    expect(screen.queryByText(/0 \/ 2/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nước trước" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nước sau" })).not.toBeInTheDocument();
    expect(screen.getAllByTestId("puzzle-preview").at(-1)).toHaveTextContent("333 preview");

    const replayPlay = within(replayDialog).getByRole("button", {
      name: "Phát lời giải",
    });
    fireEvent.click(replayPlay);
    expect(screen.getByText("PHÁT LẠI LỜI GIẢI THỰC TẾ")).toBeInTheDocument();
  });

  it("tách event Timer, tạo scramble mới và tắt công cụ CFOP khi chọn puzzle khác 3×3", async () => {
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><TimerLab /></LanguageProvider>);

    const eventSelect = screen.getByLabelText("Loại khối");
    fireEvent.click(eventSelect);
    fireEvent.click(screen.getByRole("option", { name: "Pyraminx" }));

    expect(await screen.findByText("pyram scramble")).toBeInTheDocument();
    expect(screen.getAllByText("Pyraminx").length).toBeGreaterThan(0);
    // Khối chỉ có một nội dung thì không hiện ô kiểu giải.
    expect(screen.queryByLabelText("Kiểu giải")).not.toBeInTheDocument();
    expect(screen.getByTestId("puzzle-preview")).toHaveTextContent("pyram preview");
    expect(screen.queryByText(/Các công cụ CFOP\/3D chỉ áp dụng cho 3×3/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tùy chọn" })).toBeInTheDocument();

    fireEvent.click(eventSelect);
    fireEvent.click(screen.getByRole("option", { name: "4×4×4" }));
    expect(await screen.findByText("444 scramble")).toBeInTheDocument();
    expect(screen.getByTestId("puzzle-preview")).toHaveTextContent("444 preview");

    fireEvent.click(eventSelect);
    fireEvent.click(screen.getByRole("option", { name: "3×3×3" }));
    fireEvent.click(screen.getByLabelText("Kiểu giải"));
    fireEvent.click(screen.getByRole("option", { name: "BLD" }));
    expect(await screen.findByText("333bf scramble")).toBeInTheDocument();
    expect(screen.getByTestId("puzzle-preview")).toHaveTextContent("333bf preview");
  });

  it("ghi điểm Multi-BLD từ số khối giải đúng và thời gian sau khi dừng timer", async () => {
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><TimerLab /></LanguageProvider>);
    fireEvent.click(screen.getByLabelText("Kiểu giải"));
    fireEvent.click(screen.getByRole("option", { name: "MBLD" }));
    expect(await screen.findByText("2 SCRAMBLE RIÊNG · MỖI KHỐI MỘT SCRAMBLE")).toBeInTheDocument();
    expect(screen.queryByTestId("puzzle-preview")).not.toBeInTheDocument();
    expect(screen.getByText("Multi-BLD tập trung vào bộ scramble riêng cho từng khối.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Số khối thử Multi-BLD"), { target: { value: "4" } });
    expect(screen.getByText("Hãy tạo đủ một scramble riêng cho mỗi khối trước khi bắt đầu Multi-BLD.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tạo scramble Multi-BLD" }));
    expect(await screen.findByText("4 SCRAMBLE RIÊNG · MỖI KHỐI MỘT SCRAMBLE")).toBeInTheDocument();
    expect(screen.getAllByText("333 scramble")).toHaveLength(4);
    fireEvent.click(screen.getByTestId("solve-timer"));
    expect(await screen.findByText("Xác nhận kết quả Multi-BLD")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Số khối giải đúng Multi-BLD"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu điểm Multi-BLD" }));
    await waitFor(() => expect(screen.queryByText("Xác nhận kết quả Multi-BLD")).not.toBeInTheDocument());
    const saved = JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]");
    expect(saved[0]).toMatchObject({ eventId: "333mbf" });
  });
});
