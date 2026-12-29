import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import VideoAnalysis from "./VideoAnalysis";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { autoReadVideo } from "@/features/video-analysis/engine/autoRead";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import type { SolveHistoryEntry } from "@/lib/solveHistory";

vi.mock("@/features/video-analysis/engine/autoRead", () => ({ autoReadVideo: vi.fn() }));
vi.mock("@/features/video-analysis/lib/detectFps", () => ({ detectFps: vi.fn(async () => 30), probeDurationMs: vi.fn(async () => 20_000) }));

const target: SolveHistoryEntry = { id: "right", createdAt: 1000, input: "R U", inputKind: "scramble", elapsedMs: 12_340, inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
const other = { ...target, id: "other", input: "F R", elapsedMs: 22_000 };
const history = JSON.stringify([other, target]);
const draft = JSON.stringify({ version: 1, session: { scramble: "F", inspection: "", startMs: null, endMs: null, moves: [] } });
const moves = (tokens: string[]) => tokens.map((move, index) => ({ move, startMs: index * 400 + 100, endMs: index * 400 + 300, confidence: 0.3 }));
const result = (tokens: string[]) => ({ moves: moves(tokens), scramble: "B", stills: 3, runs: 2, threshold: 0.3, lostFrames: 0 });
const mount = (hash = "#solve=right") => {
  window.history.replaceState(null, "", "/video" + hash);
  return render(<LanguageProvider><VideoAnalysis /></LanguageProvider>);
};
const file = () => fireEvent.change(screen.getByTestId("known-video-file"), { target: { files: [new File(["fixture"], "solve.webm", { type: "video/webm" })] } });

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  localStorage.setItem("cfop-solve-history-v1", history);
  localStorage.setItem("cfop-video-draft-v1", draft);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:test"), revokeObjectURL: vi.fn() }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });

describe("known Timer video preview", () => {
  it("loads only the chosen solve and passes its stored scramble and chosen orientation to the engine", async () => {
    vi.mocked(autoReadVideo).mockResolvedValue(result(["D'", "L'"]));
    mount();
    expect(screen.getByTestId("known-video-scramble").textContent).toBe("R U");
    expect(screen.getByText("00:12.34")).toBeTruthy();
    expect(screen.queryByText("F R")).toBeNull();
    file();
    expect((screen.getByTestId("known-video-read") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "White bottom, green front (z2)" }));
    expect(screen.getByTestId("known-video-cube-net")).toBeTruthy();
    fireEvent.click(screen.getByTestId("known-video-read"));
    await waitFor(() => expect(screen.getByText(/This sequence solves the recorded scramble, but does not prove/)).toBeTruthy());
    expect(autoReadVideo).toHaveBeenCalledWith(expect.objectContaining({ scramble: target.input, inspection: "z2", durationMs: 20_000, fps: 30 }));
    expect(screen.queryByRole("button", { name: "Save to history" })).toBeNull();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
    expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
  });

  it("rejects wrong moves instead of replacing the known scramble with their inverse", async () => {
    vi.mocked(autoReadVideo).mockResolvedValue(result(["F'"]));
    mount();
    file();
    fireEvent.click(screen.getByRole("button", { name: "White top, green front" }));
    fireEvent.click(screen.getByTestId("known-video-read"));
    await waitFor(() => expect(screen.getByText(/The current sequence does not solve/)).toBeTruthy());
    expect(screen.getByTestId("known-video-scramble").textContent).toBe(target.input);
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  });

  it("does not fall through to standalone saving when the selected ID is absent", () => {
    mount("#solve=missing");
    expect(screen.getByRole("alert").textContent).toContain("This solve is unavailable");
    expect(screen.queryByTestId("video-drop")).toBeNull();
    expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
  });

  it("abandons a running preview if cloud sync changes the selected solve", async () => {
    let finish: (value: ReturnType<typeof result>) => void = () => {};
    vi.mocked(autoReadVideo).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    mount();
    file();
    fireEvent.click(screen.getByRole("button", { name: "White top, green front" }));
    fireEvent.click(screen.getByTestId("known-video-read"));
    await waitFor(() => expect(autoReadVideo).toHaveBeenCalledTimes(1));
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{ ...target, deletedAt: 3000 }]));
    act(() => window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT)));
    await act(async () => finish(result(["U'", "R'"])));
    expect(screen.getByRole("alert").textContent).toContain("The selected solve has changed");
    expect(screen.queryByTestId("known-video-read")).toBeNull();
    expect(screen.queryByText(/This sequence solves the recorded scramble/)).toBeNull();
    expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
  });

  it("returns to the standalone video page on a same-path navigation", () => {
    mount();
    act(() => window.history.pushState(null, "", "/video"));
    expect(screen.getByTestId("video-drop")).toBeTruthy();
    expect(screen.queryByTestId("known-video-preview")).toBeNull();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
    expect(JSON.parse(localStorage.getItem("cfop-video-draft-v1")!).session.scramble).toBe("F");
  });

  it("requires a fresh target when the Timer record changes and ignores cancelled work", async () => {
    let finish: (value: ReturnType<typeof result>) => void = () => {};
    vi.mocked(autoReadVideo).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    mount();
    file();
    fireEvent.click(screen.getByRole("button", { name: "White top, green front" }));
    fireEvent.click(screen.getByTestId("known-video-read"));
    await waitFor(() => expect(autoReadVideo).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await act(async () => finish(result(["U'", "R'"])));
    expect(screen.queryByText(/This sequence solves the recorded scramble/)).toBeNull();
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{ ...target, elapsedMs: 10_000 }]));
    fireEvent.click(screen.getByTestId("known-video-read"));
    expect(screen.getByRole("alert").textContent).toContain("The selected solve has changed");
    expect(autoReadVideo).toHaveBeenCalledTimes(1);
  });
});

it("does not overwrite the final move of a full known-solve reconstruction while correcting the beginning", async () => {
  const tokens = ["U'", "R'", ...Array.from({length:398},(_,i)=>i%2?"F'":"F")];
  vi.mocked(autoReadVideo).mockResolvedValue({ ...result(tokens), moves: tokens.map((move,i)=>({move,startMs:100+40*i,endMs:120+40*i,confidence:0.3})) });
  mount();
  file();
  fireEvent.click(screen.getByRole("button", { name: "White top, green front" }));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await waitFor(() => expect(screen.getByText(/This sequence solves the recorded scramble/)).toBeTruthy());
  const text=screen.getByLabelText("Enter moves (Enter adds them at the current time)") as HTMLInputElement;
  fireEvent.change(text,{target:{value:"R"}});
  fireEvent.keyDown(text,{key:"Enter"});
  expect(text.value).toBe("R");
  expect((screen.getByLabelText("Edit move 1") as HTMLInputElement).value).toBe("U'");
  expect((screen.getByLabelText("Edit move 400") as HTMLInputElement).value).toBe("F'");
  expect(screen.getByText(/This sequence solves the recorded scramble/)).toBeTruthy();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
});

async function openCorrectedKnownPreview() {
  vi.mocked(autoReadVideo).mockResolvedValueOnce(result(["U'", "F'"]));
  mount();
  file();
  fireEvent.click(screen.getByRole("button", { name: "White top, green front" }));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await waitFor(() => expect(screen.getByText(/The current sequence does not solve/)).toBeTruthy());
  const second = screen.getByLabelText("Edit move 2") as HTMLInputElement;
  fireEvent.change(second, {target:{value:"R'"}});
  fireEvent.blur(second);
  expect(screen.getByText(/This sequence solves the recorded scramble/)).toBeTruthy();
}
const pendingInput = () => screen.getByLabelText("Enter moves (Enter adds them at the current time)") as HTMLInputElement;
const rawPendingText = "F  B' unfinished";
const typePendingInput = () => fireEvent.change(pendingInput(), {target:{value:rawPendingText}});

function expectCorrectedKnownPreview() {
  expect((screen.getByLabelText("Edit move 1") as HTMLInputElement).value).toBe("U'");
  expect((screen.getByLabelText("Edit move 2") as HTMLInputElement).value).toBe("R'");
  expect(screen.queryByLabelText("Edit move 3")).toBeNull();
  expect(screen.getByText(/This sequence solves the recorded scramble/)).toBeTruthy();
  expect(screen.getByText(/Next uncertain move \(2\)/)).toBeTruthy();
  expect(screen.getByRole("button", {name:"U' · Seek to 00:00.30"})).toBeTruthy();
  expect(screen.getByRole("button", {name:"R' · Seek to 00:00.70"})).toBeTruthy();
  expect(screen.getByText(/Estimated first-to-last move duration: 00:00.60/)).toBeTruthy();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
}

it.each(["empty", "failure", "over-capacity", "error"])("keeps manual corrections when a same-source reread ends with %s", async outcome => {
  await openCorrectedKnownPreview();
  typePendingInput();
  if (outcome === "empty") vi.mocked(autoReadVideo).mockResolvedValueOnce(result([]));
  else if (outcome === "failure") vi.mocked(autoReadVideo).mockResolvedValueOnce({ ...result(["F'"]), failure: "no-cube" });
  else if (outcome === "over-capacity") vi.mocked(autoReadVideo).mockResolvedValueOnce(result(Array.from({length:401},()=>"U")));
  else vi.mocked(autoReadVideo).mockRejectedValueOnce(new Error("fixture error"));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await screen.findByText(outcome === "over-capacity" ? "Too many moves (max 400)."
    : outcome === "error" ? "This video could not be read."
    : "No moves could be read. Try a clearer video or enter them by hand.");
  expectCorrectedKnownPreview();
  expect(pendingInput().value).toBe(rawPendingText);
  if (outcome === "empty") {
    fireEvent.change(pendingInput(), {target:{value:"F F'"}});
    fireEvent.keyDown(pendingInput(), {key:"Enter"});
    expect(pendingInput().value).toBe("");
    expect(screen.getByLabelText("Edit move 4")).toBeTruthy();
    expect(screen.getByText(/This sequence solves the recorded scramble/)).toBeTruthy();
  }
});

it("retains manual corrections on cancellation and replaces them only after a successful new read", async () => {
  await openCorrectedKnownPreview();
  typePendingInput();
  let finish: (value: ReturnType<typeof result>) => void = () => {};
  vi.mocked(autoReadVideo).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await waitFor(() => expect(autoReadVideo).toHaveBeenCalledTimes(2));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expectCorrectedKnownPreview();
  expect(pendingInput().value).toBe(rawPendingText);
  await act(async () => finish(result(["F'", "B'", "D'"])));
  expectCorrectedKnownPreview();
  expect(pendingInput().value).toBe(rawPendingText);
  vi.mocked(autoReadVideo).mockResolvedValueOnce(result(["U'", "R'", "F", "F'"]));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await waitFor(() => expect((screen.getByLabelText("Edit move 4") as HTMLInputElement).value).toBe("F'"));
  expect(pendingInput().value).toBe("");
  expect(screen.getByText(/This sequence solves the recorded scramble/)).toBeTruthy();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
});

it.each(["file", "orientation"])("ignores a late cancelled reread after a %s change", async change => {
  await openCorrectedKnownPreview();
  typePendingInput();
  let finish: (value: ReturnType<typeof result>) => void = () => {};
  let signal: AbortSignal | undefined;
  vi.mocked(autoReadVideo).mockImplementationOnce(options => new Promise(resolve => { finish = resolve; signal = options.signal; }));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await waitFor(() => expect(autoReadVideo).toHaveBeenCalledTimes(2));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(signal?.aborted).toBe(true);
  if (change === "file") {
    file();
    fireEvent.click(screen.getByRole("button", {name:"White top, green front"}));
  } else fireEvent.click(screen.getByRole("button", {name:"White bottom, green front (z2)"}));
  expect(pendingInput().value).toBe("");
  expect(screen.queryByLabelText("Edit move 1")).toBeNull();
  await act(async () => finish(result(["U'", "R'"])));
  expect(pendingInput().value).toBe("");
  expect(screen.queryByLabelText("Edit move 1")).toBeNull();
  expect(screen.queryByText(/This sequence solves the recorded scramble/)).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(draft);
});
