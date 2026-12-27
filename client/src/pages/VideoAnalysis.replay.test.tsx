import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import VideoAnalysis from "./VideoAnalysis";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { viewSession, type ManualSession } from "@/features/video-analysis/lib/manualSession";
import { autoReadVideo } from "@/features/video-analysis/engine/autoRead";
import { VideoReplayPanel } from "@/features/video-analysis/components/VideoReplayPanel";

vi.mock("@/features/video-analysis/engine/autoRead", () => ({ autoReadVideo: vi.fn() }));
vi.mock("@/features/video-analysis/lib/detectFps", () => ({ detectFps: vi.fn(async () => 30), probeDurationMs: vi.fn(async () => 1000) }));
// Observe the real panel's opt-in integration boundary without asking jsdom for WebGL.
const model = vi.fn(({ state }: { state: string }) => <div data-testid="mock-replay-3d">{state}</div>);
vi.mock("@/components/common/Cube3DGuide", () => ({ Cube3DGuide: (props: { state: string }) => model(props) }));
const target = { id: "right", createdAt: 1000, input: "R U", inputKind: "scramble", elapsedMs: 12_340, inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
const history = JSON.stringify([target]);
const session: ManualSession = { scramble: "R U", inspection: "", startMs: 100, endMs: 500, moves: [
  { move: "U'", startMs: 100, endMs: 200, confidence: 0.8 },
  { move: "R'", startMs: 300, endMs: 500, confidence: 0.9 },
] };
const states = viewSession(session).states;
const file = (testId: string) => fireEvent.change(screen.getByTestId(testId), { target: { files: [new File(["fixture"], "solve.webm", { type: "video/webm" })] } });
const mount = (hash = "") => {
  window.history.replaceState(null, "", "/video" + hash);
  return render(<LanguageProvider><VideoAnalysis /></LanguageProvider>);
};
const panel = () => screen.getByTestId("video-replay");
const cursor = () => within(panel()).getByTestId("video-replay-cursor").getAttribute("data-step");
const clock = (ms: number) => {
  const video = screen.getByLabelText("Solve video") as HTMLVideoElement;
  video.currentTime = ms / 1000;
  fireEvent.timeUpdate(video);
};
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  localStorage.setItem("cfop-solve-history-v1", history);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:test"), revokeObjectURL: vi.fn() }));
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.mocked(autoReadVideo).mockResolvedValue({ ...session, stills: 3, runs: 2, threshold: 0.3, lostFrames: 0 });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });

it("follows the standalone player clock, opt-in 3D receives exact token-boundary state, reverse seek does not mutate history", async () => {
  mount();
  file("video-file");
  await waitFor(() => expect(panel()).toBeTruthy());
  expect(model).not.toHaveBeenCalled();
  clock(150);
  expect(cursor()).toBe("0");
  expect(screen.getByTestId("video-replay-in-move")).toBeTruthy();
  fireEvent.click(within(panel()).getByRole("button", { name: "View 3D" }));
  expect(screen.getByTestId("mock-replay-3d").textContent).toBe(states[0]);
  clock(200);
  expect(cursor()).toBe("1");
  expect(screen.getByTestId("mock-replay-3d").textContent).toBe(states[1]);
  clock(500);
  expect(cursor()).toBe("2");
  expect(screen.getByTestId("mock-replay-3d").textContent).toBe(states[2]);
  clock(0);
  expect(cursor()).toBe("0");
  expect(screen.getByTestId("mock-replay-3d").textContent).toBe(states[0]);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it("follows known Timer preview clock and restores manual state on selecting a move without a clock; no source-record edits", async () => {
  mount("#solve=right");
  file("known-video-file");
  fireEvent.click(screen.getByRole("button", { name: "White top, green front" }));
  expect(cursor()).toBe("0");
  fireEvent.click(screen.getByTestId("known-video-read"));
  await waitFor(() => expect(screen.getByText(/This sequence solves the recorded scramble/)).toBeTruthy());
  clock(300);
  expect(cursor()).toBe("1");
  clock(600);
  expect(cursor()).toBe("2");
  clock(0);
  expect(cursor()).toBe("0");
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBeNull();
});

it("falls back to explicit step review for invalid or tied marks without fabricating timing", () => {
  const ambiguous = { ...session, moves: session.moves.map(move => ({ ...move, startMs: 100, endMs: 100 })) };
  const select = vi.fn();
  const result = render(<LanguageProvider><VideoReplayPanel session={ambiguous} selected={1} timeMs={900} hasVideo onSelect={select} /></LanguageProvider>);
  expect(cursor()).toBe("1");
  expect(screen.getByText(/Tied, overlapping or disordered marks/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Previous move" }));
  expect(select).toHaveBeenCalledWith(-1);
  result.rerender(<LanguageProvider><VideoReplayPanel session={session} selected={2} timeMs={null} hasVideo={false} onSelect={select} /></LanguageProvider>);
  expect(cursor()).toBe("2");
  expect(screen.getByText(/No attached video/)).toBeTruthy();
});
