import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import VideoAnalysis from "./VideoAnalysis";
import History from "./History";
import type { ManualSession } from "@/features/video-analysis/lib/manualSession";
import {
  writeVideoDraft,
} from "@/features/video-analysis/lib/sessionDraft";
import { readSolveHistory } from "@/lib/solveHistory";
import { parseReplayLink } from "@/lib/replayLink";
import { shareOrCopy } from "@/lib/share";
vi.mock("@/lib/share", () => ({ shareOrCopy: vi.fn().mockResolvedValue("copied") }));

const session: ManualSession = {
  scramble: "R U",
  inspection: "",
  startMs: 1000,
  endMs: 5000,
  moves: [
    { move: "U'", startMs: 1100, endMs: 1200, confidence: 0.9 },
    { move: "R'", startMs: 1700, endMs: 1900, confidence: 0.8 },
  ],
};
const mountVideo = () => {
  window.history.replaceState(null, "", "/video");
  return render(
    <LanguageProvider>
      <VideoAnalysis />
    </LanguageProvider>
  );
};
const mountHistory = () => {
  window.history.replaceState(null, "", "/history");
  return render(
    <LanguageProvider>
      <History />
    </LanguageProvider>
  );
};

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  writeVideoDraft({ session });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});


function saveVideo() {
  const page = mountVideo();
  const save = screen.getByRole("button", { name: "Save to history and analyse" }) as HTMLButtonElement;
  expect(save.disabled).toBe(false);
  fireEvent.click(save);
  const [stored] = readSolveHistory();
  expect(stored).toMatchObject({
    source: "video", input: "R U", solution: "U' R'", elapsedMs: 4000, moveTimes: [200, 900],
  });
  page.unmount();
  return stored;
}

async function openDetails() {
  mountHistory();
  fireEvent.click(within(screen.getByRole("region", { name: /Solve list/ })).getByRole("button", { name: /^4\.00/ }));
  return screen.findByRole("dialog", { name: "Solve details" });
}

it("keeps an unchanged WCA-frame video solution when editing a note in History", async () => {
  const stored = saveVideo();
  const details = await openDetails();
  fireEvent.click(within(details).getByRole("button", { name: "Edit solve" }));
  const editor = await screen.findByRole("dialog", { name: "Edit solve" });
  fireEvent.change(within(editor).getByLabelText("Note"), { target: { value: "Reviewed" } });
  fireEvent.click(within(editor).getByRole("button", { name: "Save solve" }));
  await waitFor(() => expect(readSolveHistory()[0]?.note).toBe("Reviewed"));
  expect(readSolveHistory()[0]).toMatchObject({
    input: stored.input, solution: stored.solution, elapsedMs: stored.elapsedMs,
    moveTimes: stored.moveTimes, phaseSplits: stored.phaseSplits,
  });
});

it("shares a saved video replay in the original WCA frame", async () => {
  saveVideo();
  const details = await openDetails();
  fireEvent.click(within(details).getByRole("button", { name: "Replay in 3D" }));
  const dialog = await screen.findByRole("dialog", { name: "SOLUTION PLAYBACK" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Share link" }));
  await waitFor(() => expect(shareOrCopy).toHaveBeenCalled());
  const url = vi.mocked(shareOrCopy).mock.calls.at(-1)![0].url;
  expect(parseReplayLink(new URL(url).search)).toMatchObject({
    scramble: "R U", solution: "U' R'", frame: "wca", elapsedMs: 4000, source: "video",
  });
});
