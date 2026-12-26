// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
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

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  scrambleState.failed = false;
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
