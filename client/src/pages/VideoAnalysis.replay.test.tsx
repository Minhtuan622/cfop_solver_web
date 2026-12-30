import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import VideoAnalysis from "./VideoAnalysis";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { viewSession, type ManualSession } from "@/features/video-analysis/lib/manualSession";
import { autoReadVideo } from "@/features/video-analysis/engine/autoRead";
import { captureReadVideo } from "@/features/video-analysis/engine/captureRead";
import type { VideoPlayerHandle } from "@/features/video-analysis/components/VideoPlayer";
import { probeDurationMs } from "@/features/video-analysis/lib/detectFps";
import { readVideoDraft, writeVideoDraft } from "@/features/video-analysis/lib/sessionDraft";
import { VideoReplayPanel } from "@/features/video-analysis/components/VideoReplayPanel";
import { readSolveHistory } from "@/lib/solveHistory";

vi.mock("@/features/video-analysis/engine/autoRead", () => ({ autoReadVideo: vi.fn() }));
vi.mock("@/features/video-analysis/engine/captureRead", async importOriginal => ({
  ...(await importOriginal<typeof import("@/features/video-analysis/engine/captureRead")>()),
  captureSupported: () => true, captureReadVideo: vi.fn(),
}));
// Synthetic embedded player handle: no network or camera capture in this route test.
vi.mock("@/features/video-analysis/components/YouTubePlayer", async () => {
  const { forwardRef, useImperativeHandle, useRef } = await import("react");
  return { YouTubePlayer: forwardRef<VideoPlayerHandle, { videoId: string }>(function SyntheticPlayer({ videoId }, ref) {
    const surface = useRef<HTMLDivElement>(null);
    useImperativeHandle(ref, () => ({
      currentMs: () => 400, seekMs: () => undefined, durationMs: () => 1000,
      captureElement: () => surface.current,
    }));
    return <div ref={surface} data-testid="synthetic-youtube-player">{videoId}</div>;
  }) };
});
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


function openRestoredReview(value:ManualSession = session) {
  writeVideoDraft({session:value});
  const page = mount();
  expect(screen.getByText(/No attached video/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", {name:"Options"}));
  fireEvent.click(screen.getByRole("button", {name:/Attach reference video for review/}));
  return page;
}

it("reattaches a user-selected original clip for review without rereading or writing the restored reconstruction", async () => {
  vi.mocked(probeDurationMs).mockResolvedValueOnce(1000);
  const page = openRestoredReview();
  fireEvent.click(screen.getByRole("button", {name:"I reviewed the moves and timestamps against the footage"}));
  expect(screen.getByTestId("video-metrics-rate").textContent).not.toContain("—");
  const raw=localStorage.getItem("cfop-video-draft-v1");
  file("video-review-file");
  await screen.findByLabelText("Solve video");
  expect(autoReadVideo).not.toHaveBeenCalled();
  expect(probeDurationMs).toHaveBeenCalled();
  expect(screen.getByText(/cannot verify that it is the original footage/i)).toBeTruthy();
  expect(screen.getByTestId("video-metrics-rate").textContent).toContain("—");
  clock(200);
  expect(cursor()).toBe("1");
  clock(500);
  expect(cursor()).toBe("2");
  expect(readVideoDraft()?.session).toEqual(session);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  fireEvent.click(screen.getByRole("button", {name:"I reviewed the moves and timestamps against the footage"}));
  expect(screen.getByTestId("video-metrics-rate").textContent).not.toContain("—");
  fireEvent.click(screen.getByRole("button", {name:"Options"}));
  fireEvent.click(screen.getByRole("button", {name:"Detach reference video"}));
  expect(screen.queryByLabelText("Solve video")).toBeNull();
  expect(screen.getByText(/No attached video/)).toBeTruthy();
  expect(screen.getByTestId("video-metrics-rate").textContent).toContain("—");
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
  page.unmount();
  mount();
  expect(screen.getByText(/No attached video/)).toBeTruthy();
  expect(readVideoDraft()?.session).toEqual(session);
});

it.each(["short", "long", "metadata-error"])("refuses a review file with %s duration, keeping the old draft", async outcome => {
  if (outcome === "metadata-error") vi.mocked(probeDurationMs).mockRejectedValueOnce(new Error("cannot probe"));
  else vi.mocked(probeDurationMs).mockResolvedValueOnce(outcome === "short" ? 499 : 61000);
  openRestoredReview();
  const raw=localStorage.getItem("cfop-video-draft-v1");
  file("video-review-file");
  await screen.findByRole("alert");
  expect(screen.queryByLabelText("Solve video")).toBeNull();
  expect(screen.getByText(/No attached video/)).toBeTruthy();
  expect(autoReadVideo).not.toHaveBeenCalled();
  expect(readVideoDraft()?.session).toEqual(session);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it("ignores a late reattachment after clearing the old review", async () => {
  let resolve!: (duration: number)=>void;
  let signal: AbortSignal | undefined;
  vi.mocked(probeDurationMs).mockImplementationOnce((_,s)=>new Promise(r=>{resolve=r;signal=s;}));
  openRestoredReview(); file("video-review-file");
  await waitFor(()=>expect(signal).toBeDefined());
  fireEvent.click(screen.getByRole("button", {name:"Options"}));
  fireEvent.click(screen.getByRole("button", {name:"Read another video"}));
  expect(signal?.aborted).toBe(true);
  await act(async()=>resolve(1000));
  expect(screen.queryByLabelText("Solve video")).toBeNull();
  expect(screen.getByTestId("video-drop")).toBeTruthy();
  expect(autoReadVideo).not.toHaveBeenCalled();
  expect(readVideoDraft()).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});


it("refuses tied timestamps without probing footage, preserving the original trace", async () => {
  const ambiguous = {...session,moves:session.moves.map(move=>({...move,startMs:100,endMs:100}))};
  openRestoredReview(ambiguous);
  const raw=localStorage.getItem("cfop-video-draft-v1");
  file("video-review-file");
  expect(await screen.findByText(/Move timestamps cannot support video sync/)).toBeTruthy();
  expect(probeDurationMs).not.toHaveBeenCalled();
  expect(autoReadVideo).not.toHaveBeenCalled();
  expect(screen.queryByLabelText("Solve video")).toBeNull();
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it("cancels pending attachment without losing or replacing draft, even when the original check finishes late", async () => {
  let resolve!: (duration: number)=>void;
  let signal: AbortSignal | undefined;
  vi.mocked(probeDurationMs).mockImplementationOnce((_,s)=>new Promise(r=>{resolve=r;signal=s;}));
  openRestoredReview();
  const raw=localStorage.getItem("cfop-video-draft-v1");
  file("video-review-file");
  await waitFor(()=>expect(signal).toBeDefined());
  fireEvent.click(screen.getByRole("button", {name:"Cancel"}));
  expect(signal?.aborted).toBe(true);
  await act(async()=>resolve(1000));
  expect(screen.queryByLabelText("Solve video")).toBeNull();
  expect(screen.queryByText(/Checking reference video/)).toBeNull();
  expect(autoReadVideo).not.toHaveBeenCalled();
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  vi.mocked(probeDurationMs).mockResolvedValueOnce(1000);
  file("video-review-file");
  expect(await screen.findByLabelText("Solve video")).toBeTruthy();
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
});

it("does not associate a just-attached reference with a subsequently imported independent reconstruction", async () => {
  vi.mocked(probeDurationMs).mockResolvedValueOnce(1000);
  openRestoredReview();
  const replacement:ManualSession={...session,scramble:"F",moves:[{move:"F'",startMs:100,endMs:500,confidence:0.4}]};
  let finishImport!: (text:string)=>void;
  const jsonFile = new File(["fixture"], "replacement.json", {type:"application/json"});
  Object.defineProperty(jsonFile,"text",{value:()=>new Promise<string>(resolve=>{finishImport=resolve;})});
  fireEvent.change(screen.getByLabelText("Import JSON"),{target:{files:[jsonFile]}});
  file("video-review-file");
  expect(await screen.findByLabelText("Solve video")).toBeTruthy();
  await act(async()=>finishImport(JSON.stringify({schema:"cfop-video-session",version:1,session:replacement})));
  expect(screen.queryByLabelText("Solve video")).toBeNull();
  expect(screen.getByText(/No attached video/)).toBeTruthy();
  expect(readVideoDraft()?.session).toEqual(replacement);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});


it("an ambiguous linked read keeps the player and explains how to choose a local file for manual review", async () => {
  vi.mocked(captureReadVideo).mockResolvedValueOnce({
    moves: [], scramble: "", failure: "no-observed-turns", stills: 2, runs: 1, threshold: 0.3, lostFrames: 0,
  });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Paste a YouTube link" }));
  fireEvent.change(screen.getByLabelText("Paste a YouTube link"), { target: { value: "https://www.youtube.com/watch?v=aaaaaaaaaaa" } });
  fireEvent.click(screen.getByRole("button", { name: /^Open$/ }));
  expect(await screen.findByTestId("synthetic-youtube-player")).toBeTruthy();
  fireEvent.click(screen.getByTestId("video-auto-read"));
  await screen.findByText("No distinguishable turn was observed. Review the video, or choose a local video file to enter moves manually.");
  expect(screen.getByTestId("synthetic-youtube-player")).toBeTruthy();
  expect(screen.queryByTestId("video-editor")).toBeNull();
  expect(screen.queryByTestId("video-result")).toBeNull();
  expect(readVideoDraft()).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  fireEvent.click(screen.getByRole("button", { name: "Choose another video" }));
  expect(await screen.findByTestId("video-file")).toBeTruthy();
});

it.each(["file", "youtube"] as const)("detaches the original %s when importing a different reconstruction and preserves the corrected draft", async kind => {
  const page = mount();
  const attached = () => kind === "file" ? screen.queryByLabelText("Solve video") : screen.queryByTestId("synthetic-youtube-player");
  if (kind === "file") {
    file("video-file");
    expect(await screen.findByLabelText("Solve video")).toBeTruthy();
    clock(400);
  } else {
    vi.mocked(captureReadVideo).mockResolvedValueOnce({ ...session, stills: 3, runs: 2, threshold: 0.3, lostFrames: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Paste a YouTube link" }));
    fireEvent.change(screen.getByLabelText("Paste a YouTube link"), { target: { value: "https://www.youtube.com/watch?v=aaaaaaaaaaa" } });
    fireEvent.click(screen.getByRole("button", { name: /^Open$/ }));
    expect(await screen.findByTestId("synthetic-youtube-player")).toBeTruthy();
    fireEvent.click(screen.getByTestId("video-auto-read"));
    await screen.findByTestId("video-result");
  }
  fireEvent.click(screen.getByRole("button", { name: "I reviewed the moves and timestamps against the footage" }));
  expect(screen.getByTestId("video-metrics-rate").textContent).not.toContain("—");
  const before = localStorage.getItem("cfop-video-draft-v1");
  const importText = (text: string) => {
    fireEvent.click(screen.getByRole("button", { name: "Options" }));
    fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
    const json = new File([text], "replacement.json", { type: "application/json" });
    Object.defineProperty(json, "text", { value: async () => text });
    fireEvent.change(screen.getByLabelText("Import JSON"), { target: { files: [json] } });
  };
  importText("not valid JSON");
  await screen.findByRole("alert");
  expect(attached()).toBeTruthy();
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(before);
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();

  // A different imported solve must not inherit the previously read clip.
  const imported: ManualSession = {
    scramble: "F", inspection: "", startMs: 50, endMs: 700,
    moves: [{ move: "R'", startMs: 100, endMs: 300, confidence: 0.4 }],
  };
  importText(JSON.stringify({ schema: "cfop-video-session", version: 1, session: imported }));
  await waitFor(() => expect(readVideoDraft()?.session).toEqual(imported));
  expect(attached()).toBeNull();
  expect(screen.getByText(/No attached video/)).toBeTruthy();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(kind === "file" ? 1 : 0);
  if (kind === "file") expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  expect(screen.getByTestId("video-metrics-rate").textContent).toContain("—");
  expect((screen.getByRole("button", { name: "Save to history and analyse" }) as HTMLButtonElement).disabled).toBe(true);

  fireEvent.click(screen.getByRole("button", { name: "Options" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit moves" }));
  const move = screen.getByLabelText("Edit move 1");
  fireEvent.change(move, { target: { value: "F'" } });
  fireEvent.blur(move);
  const corrected = { ...imported, moves: [{ ...imported.moves[0], move: "F'" }] };
  expect(readVideoDraft()?.session).toEqual(corrected);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  const rawCorrected = localStorage.getItem("cfop-video-draft-v1");
  page.unmount();
  mount();
  expect(screen.getByText(/No attached video/)).toBeTruthy();
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(rawCorrected);
  expect(readVideoDraft()?.session).toEqual(corrected);
  fireEvent.click(screen.getByRole("button", { name: "Save to history and analyse" }));
  expect(readSolveHistory()).toHaveLength(2);
  expect(readSolveHistory()[0]).toMatchObject({
    source: "video", eventId: "333", input: "F", inputKind: "scramble",
    elapsedMs: 650, moves: 1, solution: "F'", moveTimes: [250],
  });
  expect(readSolveHistory()[1]).toMatchObject(target);
  expect(readVideoDraft()?.session).toEqual(corrected);
});

it.each(["resolve", "reject"] as const)("ignores an older JSON import %s after the user chooses to read a different clip", async outcome => {
  mount();
  file("video-file");
  expect(await screen.findByLabelText("Solve video")).toBeTruthy();
  let finishImport!: (text: string) => void;
  let rejectImport!: (error: Error) => void;
  fireEvent.click(screen.getByRole("button", { name: "Options" }));
  fireEvent.click(screen.getByRole("button", { name: "Import JSON" }));
  const json = new File(["fixture"], "older.json", { type: "application/json" });
  Object.defineProperty(json, "text", { value: () => new Promise<string>((resolve, reject) => { finishImport = resolve; rejectImport = reject; }) });
  fireEvent.change(screen.getByLabelText("Import JSON"), { target: { files: [json] } });
  fireEvent.click(screen.getByRole("button", { name: "Options" }));
  fireEvent.click(screen.getByRole("button", { name: "Read another video" }));
  expect(screen.getByTestId("video-drop")).toBeTruthy();
  let finishRead!: (result: Awaited<ReturnType<typeof autoReadVideo>>) => void;
  let signal: AbortSignal | undefined;
  vi.mocked(autoReadVideo).mockImplementationOnce(options => {
    signal = options.signal;
    return new Promise(resolve => { finishRead = resolve; });
  });
  file("video-file");
  await waitFor(() => expect(finishRead).toBeTypeOf("function"));
  const imported: ManualSession = { ...session, scramble: "F", moves: [{ move: "F'", startMs: 100, endMs: 500, confidence: 1 }] };
  await act(async () => outcome === "resolve"
    ? finishImport(JSON.stringify({ schema: "cfop-video-session", version: 1, session: imported }))
    : rejectImport(new Error("old file unreadable")));
  expect(readVideoDraft()).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(signal?.aborted).toBe(false);
  const newer = { ...session, scramble: "B", moves: [{ move: "B'", startMs: 100, endMs: 500, confidence: 0.9 }] };
  await act(async () => finishRead({ ...newer, stills: 2, runs: 1, threshold: 0.3, lostFrames: 0 }));
  expect(await screen.findByLabelText("Solve video")).toBeTruthy();
  expect(readVideoDraft()?.session).toEqual(newer);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it("releases the attached local reference exactly once on route unmount", async () => {
  vi.mocked(probeDurationMs).mockResolvedValueOnce(1000);
  const page = openRestoredReview(); file("video-review-file");
  expect(await screen.findByLabelText("Solve video")).toBeTruthy();
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  page.unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  expect(readVideoDraft()?.session).toEqual(session);
});

it("releases a reference whose last logged move is removed, leaving the editable draft and no orphaned attachment", async () => {
  const oneMove:ManualSession={...session,scramble:"F",moves:[{move:"F'",startMs:100,endMs:500,confidence:0.4}]};
  vi.mocked(probeDurationMs).mockResolvedValueOnce(1000);
  const page=openRestoredReview(oneMove); file("video-review-file");
  expect(await screen.findByLabelText("Solve video")).toBeTruthy();
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", {name:"Options"}));
  fireEvent.click(screen.getByRole("button", {name:"Edit moves"}));
  fireEvent.click(screen.getByRole("button", {name:"Remove move 1"}));
  expect(screen.queryByLabelText("Solve video")).toBeNull();
  expect(screen.queryByText(/User-selected reference video/)).toBeNull();
  expect(screen.getByTestId("video-drop")).toBeTruthy();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  expect(readVideoDraft()?.session).toEqual({...oneMove,moves:[]});
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  page.unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
});

const pointButton = (index:number) => screen.getByRole("button", {name:`Set move ${index} timestamp to current video frame`});
const editMoves = () => {
  fireEvent.click(screen.getByRole("button", {name:"Options"}));
  fireEvent.click(screen.getByRole("button", {name:"Edit moves"}));
};
it("corrects only one timestamp in restored reference footage while retaining notation and confidence", async () => {
  vi.mocked(probeDurationMs).mockResolvedValueOnce(1000);
  const page=openRestoredReview();
  file("video-review-file");
  expect(await screen.findByLabelText("Solve video")).toBeTruthy();
  editMoves();
  expect(screen.queryByRole("button", {name:/Set move 1 timestamp/})).toBeNull();
  clock(250);
  fireEvent.click(screen.getByRole("button", {name:"I reviewed the moves and timestamps against the footage"}));
  expect(screen.getByTestId("video-metrics-rate").textContent).not.toContain("—");
  fireEvent.click(pointButton(1));
  const corrected={...session,moves:[{...session.moves[0],startMs:250,endMs:250},session.moves[1]]};
  expect(readVideoDraft()?.session).toEqual(corrected);
  expect(screen.getByTestId("video-metrics-rate").textContent).toContain("—");
  expect(screen.getByRole("button", {name:/Move U', seek to 00:00.25/})).toBeTruthy();
  fireEvent.click(screen.getByRole("button", {name:"I reviewed the moves and timestamps against the footage"}));
  expect(screen.getByText(/Point timestamps do not measure move duration/)).toBeTruthy();
  const rawCorrected=localStorage.getItem("cfop-video-draft-v1");
  fireEvent.click(pointButton(1)); // exactly the already-corrected point: no edit
  expect(screen.getByTestId("video-metrics-rate").textContent).not.toContain("—");
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(rawCorrected);
  expect(autoReadVideo).not.toHaveBeenCalled();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  page.unmount(); mount();
  expect(readVideoDraft()?.session).toEqual(corrected);
  expect(screen.getByText(/No attached video/)).toBeTruthy();
});

it("refuses a marker that would reorder moves, overlap another point or exceed the declared solve marks", async () => {
  vi.mocked(probeDurationMs).mockResolvedValueOnce(1000);
  openRestoredReview(); file("video-review-file");
  expect(await screen.findByLabelText("Solve video")).toBeTruthy();
  editMoves();
  const raw=localStorage.getItem("cfop-video-draft-v1");
  for (const [index,ms] of [[1,301],[2,200],[1,99],[2,501]]) {
    clock(ms); fireEvent.click(pointButton(index));
    expect(screen.getByText(/Timestamp must stay between neighboring moves and the solve marks/)).toBeTruthy();
    expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
  }
  expect(readVideoDraft()?.session).toEqual(session);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it("supports correcting a linked comparison's timestamp while leaving Timer history and standalone draft unchanged", async () => {
  mount("#solve=right");
  file("known-video-file");
  fireEvent.click(screen.getByRole("button", {name:"White top, green front"}));
  fireEvent.click(screen.getByTestId("known-video-read"));
  await screen.findByText(/This sequence solves the recorded scramble/);
  expect(screen.queryByRole("button", {name:/Set move 1 timestamp/})).toBeNull();
  clock(250);
  fireEvent.click(screen.getByRole("button", {name:"I reviewed the correct clip, starting grip and every move"}));
  expect(screen.getByRole("button", {name:"Generate reference solution"})).toBeTruthy();
  fireEvent.click(pointButton(1));
  expect(screen.getByRole("button", {name:"U' · Seek to 00:00.25"})).toBeTruthy();
  expect(screen.getByRole("button", {name:"R' · Seek to 00:00.50"})).toBeTruthy();
  expect(screen.getByText(/This sequence solves the recorded scramble/)).toBeTruthy();
  expect(screen.getByRole("button", {name:"I reviewed the correct clip, starting grip and every move"})).toBeTruthy();
  expect(screen.queryByRole("button", {name:"Generate reference solution"})).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(readVideoDraft()).toBeNull();
});


it("does not offer timestamp correction without a ready local clock or after detachment/playback error", async () => {
  writeVideoDraft({session});
  mount(); editMoves();
  expect(screen.queryByRole("button", {name:/Set move 1 timestamp/})).toBeNull();
  const raw=localStorage.getItem("cfop-video-draft-v1");
  vi.mocked(probeDurationMs).mockResolvedValueOnce(1000);
  fireEvent.click(screen.getByRole("button", {name:"Options"}));
  fireEvent.click(screen.getByRole("button", {name:/Attach reference video for review/}));
  file("video-review-file");
  const video=await screen.findByLabelText("Solve video");
  expect(screen.queryByRole("button", {name:/Set move 1 timestamp/})).toBeNull();
  clock(250); expect(pointButton(1)).toBeTruthy();
  fireEvent.error(video);
  expect(screen.queryByRole("button", {name:/Set move 1 timestamp/})).toBeNull();
  fireEvent.click(screen.getByRole("button", {name:"Options"}));
  fireEvent.click(screen.getByRole("button", {name:"Detach reference video"}));
  expect(screen.queryByRole("button", {name:/Set move 1 timestamp/})).toBeNull();
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});
