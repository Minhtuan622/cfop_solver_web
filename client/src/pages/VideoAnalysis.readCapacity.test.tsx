import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import VideoAnalysis from "./VideoAnalysis";
import { LanguageProvider } from "@/contexts/LanguageContext";
import {
  autoReadVideo,
  type AutoReadResult,
} from "@/features/video-analysis/engine/autoRead";
import {
  detectFps,
  probeDurationMs,
} from "@/features/video-analysis/lib/detectFps";
import {
  MAX_SESSION_MOVES,
  type ManualSession,
} from "@/features/video-analysis/lib/manualSession";
import {
  readVideoDraft,
  writeVideoDraft,
} from "@/features/video-analysis/lib/sessionDraft";
import { invertAlgorithm, stateFromScramble } from "@/lib/fastCube";

vi.mock("@/features/video-analysis/engine/autoRead", () => ({
  autoReadVideo: vi.fn(),
}));
vi.mock("@/features/video-analysis/lib/detectFps", () => ({
  detectFps: vi.fn(),
  probeDurationMs: vi.fn(),
}));

const prior: ManualSession = {
  scramble: "F U",
  inspection: "z2",
  startMs: 15,
  endMs: 2000,
  moves: [],
};
const history = JSON.stringify([]);
function result(count: number, reducible = true): AutoReadResult {
  const tokens = [
    "U'",
    "R'",
    ...Array.from({ length: count - 2 }, (_, i) =>
      reducible ? (i % 2 ? "F'" : "F") : ["F", "L", "D", "B", "R", "U"][i % 6]
    ),
  ];
  return {
    moves: tokens.map((move, i) => ({
      move,
      startMs: 100 + 70 * i,
      endMs: 140 + 70 * i,
      confidence: i % 2 ? 0.3 : 0.8,
    })),
    scramble: invertAlgorithm(tokens.join(" ")),
    stills: count + 1,
    runs: count,
    threshold: 0.3,
    lostFrames: 0,
  };
}
const file = () =>
  fireEvent.change(screen.getByTestId("video-file"), {
    target: {
      files: [new File(["fixture"], "solve.webm", { type: "video/webm" })],
    },
  });
const mount = () => {
  window.history.replaceState(null, "", "/video");
  return render(
    <LanguageProvider>
      <VideoAnalysis />
    </LanguageProvider>
  );
};
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  localStorage.setItem("cfop-solve-history-v1", history);
  writeVideoDraft({ session: prior });
  vi.mocked(probeDurationMs).mockResolvedValue(40_000);
  vi.mocked(detectFps).mockResolvedValue(30);
  vi.stubGlobal(
    "URL",
    Object.assign(URL, {
      createObjectURL: vi.fn(() => "blob:test"),
      revokeObjectURL: vi.fn(),
    })
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("does not replace a restorable draft with a non-restorable over-capacity blind result", async () => {
  const over = result(MAX_SESSION_MOVES + 1);
  vi.mocked(autoReadVideo).mockResolvedValue(over);
  const page = mount();
  const draftKey = "cfop-video-draft-v1";
  const rawBefore = localStorage.getItem(draftKey);
  const write = vi.spyOn(Storage.prototype, "setItem");
  file();
  await waitFor(() => expect(screen.queryByTestId("video-reading")).toBeNull());
  // Capture both what was written before reload and the actual remounted
  // route: a stored but schema-invalid payload is silently lost on reload.
  const written = readVideoDraft()?.session;
  const warned = Boolean(screen.queryByText("Too many moves (max 400)."));
  const manual = Boolean(screen.queryByTestId("video-editor"));
  const replay = Boolean(screen.queryByTestId("video-replay"));
  const draftWrites = write.mock.calls.filter(
    ([key]) => key === draftKey
  ).length;
  const rawAfter = localStorage.getItem(draftKey);
  write.mockRestore();
  page.unmount();
  mount();
  expect({
    written,
    draftWrites,
    unchangedRaw:
      rawBefore === rawAfter && rawAfter === localStorage.getItem(draftKey),
    warned,
    manual,
    replay,
    reloaded: readVideoDraft()?.session,
    picker: Boolean(screen.queryByTestId("video-drop")),
  }).toEqual({
    written: prior,
    draftWrites: 0,
    unchangedRaw: true,
    warned: true,
    manual: true,
    replay: false,
    reloaded: prior,
    picker: true,
  });
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it.each([201, 400])(
  "rejects an actual blind inverse shape of %i moves whose scramble exceeds the existing draft limit",
  async count => {
    const over = result(count, false);
    expect(over.moves.length).toBeLessThanOrEqual(MAX_SESSION_MOVES);
    expect(over.scramble!.length).toBeGreaterThan(400);
    vi.mocked(autoReadVideo).mockResolvedValue(over);
    const page = mount();
    file();
    await waitFor(() =>
      expect(screen.queryByTestId("video-reading")).toBeNull()
    );
    const written = readVideoDraft()?.session;
    const warning = Boolean(
      screen.queryByText(/Scramble can contain at most 400 characters/)
    );
    page.unmount();
    mount();
    expect({ written, warning, reloaded: readVideoDraft()?.session }).toEqual({
      written: prior,
      warning: true,
      reloaded: prior,
    });
  }
);

it("rejects an otherwise short engine-shaped result containing an invalid timestamp", async () => {
  const invalid = result(4);
  invalid.moves[1].endMs = invalid.moves[1].startMs - 1;
  vi.mocked(autoReadVideo).mockResolvedValue(invalid);
  mount();
  file();
  await waitFor(() => expect(screen.queryByTestId("video-reading")).toBeNull());
  expect(readVideoDraft()?.session).toEqual(prior);
  expect(
    screen.getByText(/Scramble can contain at most 400 characters/)
  ).toBeTruthy();
  expect(screen.queryByTestId("video-replay")).toBeNull();
});

it.each([120, 400])(
  "persists and restores a schema-valid result of %i tokens without changing its evidence",
  async count => {
    const ok = result(count);
    // The actual blind inverse is schema-compatible at 120 tokens. The
    // 400-token case is an independent schema boundary control with a short
    // equivalent scramble, not a claim about the real blind engine's inverse.
    if (count === 400) ok.scramble = "R U";
    expect(ok.scramble!.length).toBeLessThanOrEqual(400);
    vi.mocked(autoReadVideo).mockResolvedValue(ok);
    const page = mount();
    file();
    await waitFor(() =>
      expect(screen.getByTestId("video-replay")).toBeTruthy()
    );
    const expected = {
      scramble: ok.scramble,
      inspection: "",
      startMs: ok.moves[0].startMs,
      endMs: ok.moves.at(-1)!.endMs,
      moves: ok.moves,
    };
    expect(readVideoDraft()?.session).toEqual(expected);
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
    page.unmount();
    mount();
    expect(readVideoDraft()?.session).toEqual(expected);
    expect(screen.getByTestId("video-replay")).toBeTruthy();
  }
);

it.each([201, 400])(
  "restores a reducible inferred inverse of %i turns without changing the logged evidence",
  async count => {
    const original = result(count);
    const originalMoves = JSON.stringify(original.moves);
    expect(original.scramble!.length).toBeGreaterThan(400);
    vi.mocked(autoReadVideo).mockResolvedValue(original);
    const page = mount();
    file();
    await waitFor(() =>
      expect(screen.queryByTestId("video-reading")).toBeNull()
    );
    const restored = readVideoDraft()?.session;
    expect(restored?.moves).toHaveLength(count);
    expect(JSON.stringify(restored!.moves)).toBe(originalMoves);
    expect(restored!.scramble.length).toBeLessThanOrEqual(400);
    expect(stateFromScramble(restored!.scramble)).toBe(
      stateFromScramble(original.scramble!)
    );
    expect(restored!.startMs).toBe(original.moves[0].startMs);
    expect(restored!.endMs).toBe(original.moves.at(-1)!.endMs);
    expect(restored!.inspection).toBe("");
    expect(screen.getByText(/Using a shorter equivalent inferred scramble/)).toBeTruthy();
    expect(screen.getByTestId("video-replay")).toBeTruthy();
    page.unmount();
    mount();
    expect(readVideoDraft()?.session).toEqual(restored);
    expect(screen.getByTestId("video-replay")).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  }
);

it("shows the existing scramble bound in Vietnamese without discarding the draft", async () => {
  localStorage.setItem("cfop-language", "vi");
  vi.mocked(autoReadVideo).mockResolvedValue(result(201, false));
  mount();
  file();
  await waitFor(() =>
    expect(screen.getByText(/Scramble tối đa 400 ký tự/)).toBeTruthy()
  );
  expect(readVideoDraft()?.session).toEqual(prior);
  expect(screen.getByTestId("video-editor")).toBeTruthy();
});

it("does not let an over-capacity result arriving after cancellation replace the draft", async () => {
  let finish: (value: AutoReadResult) => void = () => {};
  let signal: AbortSignal | undefined;
  vi.mocked(autoReadVideo).mockImplementation(
    options =>
      new Promise(resolve => {
        signal = options.signal;
        finish = resolve;
      })
  );
  mount();
  file();
  await waitFor(() => expect(signal).toBeDefined());
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(signal?.aborted).toBe(true);
  await act(async () => finish(result(MAX_SESSION_MOVES + 1)));
  await waitFor(() => expect(screen.getByTestId("video-drop")).toBeTruthy());
  expect(readVideoDraft()?.session).toEqual(prior);
  expect(screen.queryByText(/Too many moves/)).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it("keeps reviewed draft and lets the user enter turns manually when auto-read has no distinguishable turn evidence", async () => {
  // A restorable unfinished manual draft still has its scramble and marks.
  const corrected = prior;
  const oldRaw = localStorage.getItem("cfop-video-draft-v1");
  vi.mocked(autoReadVideo).mockResolvedValue({ ...result(2), moves: [], scramble: "",
    failure: "no-observed-turns" });
  const page = mount();
  file();
  await screen.findByText("No distinguishable turn was observed. Review the video or enter the moves manually.");
  expect(screen.getByTestId("video-editor")).toBeTruthy();
  expect(readVideoDraft()?.session).toEqual(corrected);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(oldRaw);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  page.unmount(); mount();
  expect(readVideoDraft()?.session).toEqual(corrected);
});

async function openManualEditor() {
  vi.mocked(autoReadVideo).mockResolvedValue({...result(2), moves: [], failure: "no-cube"});
  const page = mount(); file();
  await waitFor(() => expect(screen.queryByTestId("video-editor")).toBeTruthy());
  return page;
}
function enterAt(ms:number, text:string) {
  const video=screen.getByLabelText("Solve video") as HTMLVideoElement;
  video.currentTime=ms/1000; fireEvent.timeUpdate(video);
  const input=screen.getByLabelText("Enter moves (Enter adds them at the current time)") as HTMLInputElement;
  fireEvent.change(input,{target:{value:text}}); fireEvent.keyDown(input,{key:"Enter"}); return input;
}
it("compacts a long inferred manual inverse without losing the move times or draft on reload", async()=>{
 const page=await openManualEditor();
 enterAt(100,"U' R'");
 const tail=Array.from({length:200},(_,i)=>i%2?"F'":"F");
 const raw=invertAlgorithm(["U'","R'",...tail].join(" "));
 expect(raw.length).toBeGreaterThan(400);
 enterAt(200,tail.join(" "));
 const stored=readVideoDraft()?.session;
 expect(stored?.moves).toEqual(["U'","R'",...tail].map((move,i)=>({move,startMs:i<2?100:200,endMs:i<2?100:200,confidence:1})));
 expect(stored!.scramble.length).toBeLessThanOrEqual(400);
 expect(stateFromScramble(stored!.scramble)).toBe(stateFromScramble(raw));
 expect(stored).toMatchObject({startMs:100,endMs:200,inspection:""});
 page.unmount(); mount();
 expect(readVideoDraft()?.session).toEqual(stored);
 expect(screen.getByTestId("video-replay")).toBeTruthy();
 expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});
it("rejects an irreducibly long inferred manual inverse without replacing draft or clearing input", async()=>{
 const page=await openManualEditor();
 enterAt(100,"U' R'");
 const priorValid=readVideoDraft()?.session;
 const priorRaw=localStorage.getItem("cfop-video-draft-v1");
 const batch=Array.from({length:200},(_,i)=>["F","L","D","B","R","U"][i%6]).join(" ");
 expect(invertAlgorithm("U' R' "+batch).length).toBeGreaterThan(400);
 const input=enterAt(200,batch);
 expect(readVideoDraft()?.session).toEqual(priorValid);
 expect(localStorage.getItem("cfop-video-draft-v1")).toBe(priorRaw);
 expect(input.value).toBe(batch);
 expect(screen.getByRole("alert").textContent).toMatch(/previous draft is preserved/i);
 enterAt(200,"F F'");
 expect(readVideoDraft()?.session.moves).toHaveLength(4);
 expect(input.value).toBe("");
 expect(readVideoDraft()?.session.endMs).toBe(200);
 const valid=readVideoDraft()?.session;
 page.unmount(); mount(); expect(readVideoDraft()?.session).toEqual(valid);
 expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});

it("rejects an edit that makes the inferred manual inverse irreducibly too long", async()=>{
 const page=await openManualEditor();
 enterAt(100,Array.from({length:133},(_,i)=>["F","L","D","B","R","U"][i%6]).join(" "));
 enterAt(200,"R R'");
 const before=readVideoDraft()?.session;
 expect(before?.moves).toHaveLength(135);
 expect(before!.scramble.length).toBeLessThanOrEqual(400);
 const edit=screen.getByLabelText("Edit move 135") as HTMLInputElement;
 fireEvent.change(edit,{target:{value:"B"}}); fireEvent.blur(edit);
 expect(readVideoDraft()?.session).toEqual(before);
 expect(edit.value).toBe("R'");
 expect(screen.getByRole("alert").textContent).toMatch(/previous draft is preserved/i);
 page.unmount(); mount(); expect(readVideoDraft()?.session).toEqual(before);
});
