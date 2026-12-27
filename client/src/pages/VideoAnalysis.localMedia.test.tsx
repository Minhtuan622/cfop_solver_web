import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import VideoAnalysis from "./VideoAnalysis";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { autoReadVideo } from "@/features/video-analysis/engine/autoRead";
import { detectFps, probeDurationMs } from "@/features/video-analysis/lib/detectFps";
import { LocalVideoError } from "@/features/video-analysis/lib/localMedia";

vi.mock("@/features/video-analysis/engine/autoRead", () => ({ autoReadVideo: vi.fn() }));
vi.mock("@/features/video-analysis/lib/detectFps", () => ({ detectFps: vi.fn(), probeDurationMs: vi.fn() }));
const target = { id: "right", createdAt: 1000, input: "R U", inputKind: "scramble", elapsedMs: 12_340, inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
const history = JSON.stringify([target]);
const file = (testId: string) => fireEvent.change(screen.getByTestId(testId), { target: { files: [new File(["fixture"], "solve.webm", { type: "video/webm" })] } });
const mount = (hash = "") => {
  window.history.replaceState(null, "", "/video" + hash);
  render(<LanguageProvider><VideoAnalysis /></LanguageProvider>);
};
let signal: AbortSignal | undefined;
const pendingProbe = () => vi.mocked(probeDurationMs).mockImplementation((_blob, incoming) => new Promise((_resolve, reject) => {
  signal = incoming;
  incoming?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
}));
beforeEach(() => {
  vi.resetAllMocks();
  signal = undefined;
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  localStorage.setItem("cfop-solve-history-v1", history);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:test"), revokeObjectURL: vi.fn() }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });

it("cancels standalone during metadata and returns to picker; a decode error remains retryable without entering false manual review", async () => {
  pendingProbe();
  mount();
  file("video-file");
  expect(signal?.aborted).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.getByTestId("video-drop")).toBeTruthy());
  expect(signal?.aborted).toBe(true);
  expect(autoReadVideo).not.toHaveBeenCalled();
  expect(detectFps).not.toHaveBeenCalled();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  vi.mocked(probeDurationMs).mockRejectedValueOnce(new LocalVideoError("decode"));
  file("video-file");
  await waitFor(() => expect(screen.getByText(/unsupported codec/)).toBeTruthy());
  expect(screen.getByTestId("video-drop")).toBeTruthy();
  expect(screen.queryByTestId("video-editor")).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it("aborts linked preflight and preserves selected exact record and independent draft during retry", async () => {
  const draft = JSON.stringify({ version: 1, session: { scramble: "F", inspection: "", startMs: null, endMs: null, moves: [] } });
  localStorage.setItem("cfop-video-draft-v1", draft);
  pendingProbe();
  mount("#solve=right");
  file("known-video-file");
  fireEvent.click(screen.getByRole("button", { name: "White top, green front" }));
  fireEvent.click(screen.getByTestId("known-video-read"));
  expect(signal?.aborted).toBe(false);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Cancel" })));
  expect(signal?.aborted).toBe(true);
  expect(autoReadVideo).not.toHaveBeenCalled();
  vi.mocked(probeDurationMs).mockRejectedValueOnce(new LocalVideoError("duration"));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await waitFor(() => expect(screen.getByText(/duration could not be determined/)).toBeTruthy());
  expect(screen.getByTestId("known-video-scramble").textContent).toBe("R U");
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});
