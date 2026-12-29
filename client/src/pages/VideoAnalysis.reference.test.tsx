import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import VideoAnalysis from "./VideoAnalysis";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { autoReadVideo } from "@/features/video-analysis/engine/autoRead";
import { solveVideoReference } from "@/features/video-analysis/lib/videoReferenceSolver";
import { compareVideoReference, type VideoReferenceComparison, type VideoReferenceInput } from "@/features/video-analysis/lib/videoReferenceComparison";
import { applyFastMoves } from "@/lib/fastCube";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolverResult } from "@/lib/solverRuntime";

vi.mock("@/features/video-analysis/engine/autoRead", () => ({ autoReadVideo: vi.fn() }));
vi.mock("@/features/video-analysis/lib/detectFps", () => ({ detectFps: vi.fn(async () => 30), probeDurationMs: vi.fn(async () => 20_000) }));
vi.mock("@/features/video-analysis/lib/videoReferenceSolver", () => ({ solveVideoReference: vi.fn() }));
const entry: SolveHistoryEntry = { id: "exact", createdAt: 1000, input: "R U", inputKind: "scramble", elapsedMs: 12340, inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
const history = JSON.stringify([entry]);
const draft = JSON.stringify({ version: 1, session: { scramble: "F", inspection: "", startMs: null, endMs: null, moves: [] } });
const confirm = () => fireEvent.click(screen.getByRole("button", { name: "I reviewed the correct clip, starting grip and every move" }));
const run = async () => fireEvent.click(await screen.findByRole("button", { name: "Generate reference solution" }));
const makeResult = (input: VideoReferenceInput): VideoReferenceComparison => compareVideoReference(input, { initial_state: input.initialState, final_state: applyFastMoves(input.initialState, "D' L'"), phases: [{ moves: ["D'", "L'"] }] } as SolverResult);

async function mountReady() {
  window.history.replaceState(null, "", "/video#solve=exact");
  const view = render(<LanguageProvider><VideoAnalysis /></LanguageProvider>);
  fireEvent.change(screen.getByTestId("known-video-file"), { target: { files: [new File(["fixture"], "solve.webm", { type: "video/webm" })] } });
  fireEvent.click(screen.getByRole("button", { name: "White bottom, green front (z2)" }));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await screen.findByRole("button", { name: "I reviewed the correct clip, starting grip and every move" });
  return view;
}
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  localStorage.setItem("cfop-solve-history-v1", history);
  localStorage.setItem("cfop-video-draft-v1", draft);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:test"), revokeObjectURL: vi.fn() }));
  vi.mocked(autoReadVideo).mockResolvedValue({ scramble: "F", moves: ["D'", "L'", "x"].map((move, i) => ({ move, startMs: i * 500 + 100, endMs: i * 500 + 300, confidence: 0.8 })), stills: 3, runs: 3, threshold: 0.4, lostFrames: 0 });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });

it("requires review and explicit opt-in with exact held scramble, then renders counts without any history/draft write", async () => {
  vi.mocked(solveVideoReference).mockImplementation(async input => makeResult(input));
  await mountReady();
  expect(solveVideoReference).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Generate reference solution" })).toBeNull();
  confirm();
  expect(solveVideoReference).not.toHaveBeenCalled();
  await run();
  const result = await screen.findByTestId("video-reference-result");
  expect(within(result).getByRole("row", { name: /ETM.*3.*2/ })).toBeTruthy();
  expect(within(result).getByRole("row", { name: /Solved.*2.*2/ })).toBeTruthy();
  expect(solveVideoReference).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
});

it("cancels stale calculation on a sequence edit, clears confirmation and drops a late result", async () => {
  let finish!: (value: VideoReferenceComparison) => void;
  vi.mocked(solveVideoReference).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  await mountReady(); confirm(); await run();
  await waitFor(() => expect(solveVideoReference).toHaveBeenCalledTimes(1));
  const [input, signal] = vi.mocked(solveVideoReference).mock.calls[0];
  fireEvent.click(screen.getByRole("button", { name: "Remove move 3" }));
  expect(signal.aborted).toBe(true);
  expect(screen.queryByRole("button", { name: "Generate reference solution" })).toBeNull();
  await act(async () => finish(makeResult(input)));
  expect(screen.queryByTestId("video-reference-result")).toBeNull();
});

it("cancels on record invalidation, even if worker later returns, and never writes history", async () => {
  let finish!: (value: VideoReferenceComparison) => void;
  vi.mocked(solveVideoReference).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  await mountReady(); confirm(); await run();
  await waitFor(() => expect(solveVideoReference).toHaveBeenCalledTimes(1));
  const [input, signal] = vi.mocked(solveVideoReference).mock.calls[0];
  const changed = JSON.stringify([{ ...entry, elapsedMs: 5000 }]);
  localStorage.setItem("cfop-solve-history-v1", changed);
  act(() => window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
  expect(signal.aborted).toBe(true);
  await act(async () => finish(makeResult(input)));
  expect(screen.queryByTestId("video-reference-result")).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(changed);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
});

it("explicit cancel aborts a pending reference, retains the reviewed sequence and allows a new request", async () => {
  let finish!: (value: VideoReferenceComparison) => void;
  vi.mocked(solveVideoReference).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  vi.mocked(solveVideoReference).mockImplementationOnce(async input => makeResult(input));
  await mountReady(); confirm(); await run();
  await waitFor(() => expect(solveVideoReference).toHaveBeenCalledTimes(1));
  const [input, signal] = vi.mocked(solveVideoReference).mock.calls[0];
  fireEvent.click(screen.getByRole("button", { name: "Cancel Solver" }));
  expect(signal.aborted).toBe(true);
  await act(async () => finish(makeResult(input)));
  expect(screen.queryByTestId("video-reference-result")).toBeNull();
  await run();
  expect(await screen.findByTestId("video-reference-result")).toBeTruthy();
  expect(solveVideoReference).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
});

it("does not cancel a reviewed reference when focusing and leaving unchanged move notation", async () => {
  let finish!: (value: VideoReferenceComparison) => void;
  vi.mocked(solveVideoReference).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  await mountReady(); confirm(); await run();
  await waitFor(() => expect(solveVideoReference).toHaveBeenCalledTimes(1));
  const [input, signal] = vi.mocked(solveVideoReference).mock.calls[0];
  const field = screen.getByLabelText("Edit move 1");
  fireEvent.focus(field);
  fireEvent.blur(field);
  expect(signal.aborted).toBe(false);
  await act(async () => finish(makeResult(input)));
  expect(await screen.findByTestId("video-reference-result")).toBeTruthy();
  const rotation = screen.getByLabelText("Edit move 3");
  fireEvent.focus(rotation);
  fireEvent.change(rotation, { target: { value: "y" } });
  fireEvent.blur(rotation);
  expect(screen.queryByTestId("video-reference-result")).toBeNull();
  expect(screen.queryByRole("button", { name: "Generate reference solution" })).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
});


it("requires fresh reference review after an unsuccessful video reread, even when the prior moves survive", async () => {
  await mountReady(); confirm();
  expect(screen.getByRole("button", {name:"Generate reference solution"})).toBeTruthy();
  vi.mocked(autoReadVideo).mockRejectedValueOnce(new Error("failed reread"));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await screen.findByRole("alert");
  expect(screen.getByLabelText("Edit move 1")).toBeTruthy();
  expect(screen.getByRole("button", {name:"I reviewed the correct clip, starting grip and every move"})).toBeTruthy();
  expect(screen.queryByRole("button", {name:"Generate reference solution"})).toBeNull();
  expect(solveVideoReference).not.toHaveBeenCalled();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
});
