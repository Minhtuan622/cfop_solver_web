// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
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
vi.mock("@/lib/timerEvents", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/timerEvents")>()), generateTimerScramble: async (eventId: string) => `${eventId} scramble` }));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({ feed: { shareRecord: { useMutation: () => ({ mutate: () => undefined }) } }, wca: { records: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) } }, cfopAccount: { me: { useQuery: () => ({ data: null, isLoading: false, isError: false }) }, wca: { profile: { useQuery: () => ({ data: null, isLoading: false, isError: false }) } } } }));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

import TimerLab from "./TimerLab";

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

const renderRelay = () => {
  localStorage.setItem("cfop-language", "vi");
  localStorage.setItem("cfop-timer-relay", "relay-2-4");
  return render(<LanguageProvider><TimerLab /></LanguageProvider>);
};

describe("Bấm giờ relay", () => {
  it("shows one scramble per puzzle and switches between them", async () => {
    renderRelay();
    expect(await screen.findByText("222 scramble")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "4×4" }));
    expect(screen.getByText("444 scramble")).toBeInTheDocument();
    expect(screen.getByTestId("puzzle-preview")).toHaveTextContent("444 preview");
  });

  it("runs a custom set picked earlier", async () => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-timer-relay", "relay-custom:333oh,pyram");
    render(<LanguageProvider><TimerLab /></LanguageProvider>);
    expect(await screen.findByText("333oh scramble")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pyra" }));
    expect(screen.getByText("pyram scramble")).toBeInTheDocument();
  });

  it("saves a relay without touching the single-puzzle history", async () => {
    renderRelay();
    await screen.findByText("222 scramble");
    fireEvent.click(screen.getByTestId("solve-timer"));
    const saved = JSON.parse(localStorage.getItem("cfop-relay-results-v1") ?? "[]");
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ relayId: "relay-2-4", elapsedMs: 30_000, scrambles: ["222 scramble", "333 scramble", "444 scramble"] });
    expect(localStorage.getItem("cfop-solve-history-v1")).toBeNull();
    await screen.findByText("222 scramble");
  });
});
