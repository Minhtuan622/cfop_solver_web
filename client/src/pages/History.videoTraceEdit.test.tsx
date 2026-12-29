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
  readVideoDraft,
  writeVideoDraft,
} from "@/features/video-analysis/lib/sessionDraft";
import { readSolveHistory, updateSolveHistory } from "@/lib/solveHistory";
import { phaseTrend } from "@/features/history/lib/phaseTrend";

const session: ManualSession = {
  // Opposite-face scramble is symmetric in the default studio grip,
  // making the validity of both orders independent of grip settings.
  scramble: "R L",
  inspection: "",
  startMs: 1000,
  endMs: 5000,
  moves: [
    { move: "L'", startMs: 1100, endMs: 1200, confidence: 0.9 },
    { move: "R'", startMs: 1700, endMs: 1900, confidence: 0.8 },
    { move: "F", startMs: 2700, endMs: 2900, confidence: 0.4 },
    { move: "F'", startMs: 4100, endMs: 4300, confidence: 0.7 },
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

async function correctAndSaveVideo(totalMs = 4000) {
  const inputSession = { ...session, endMs: session.startMs! + totalMs };
  writeVideoDraft({ session: inputSession });
  const page = mountVideo();
  fireEvent.click(screen.getByRole("button", { name: /^Options$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Edit moves" }));
  for (const [i, move] of [
    [3, "B"],
    [4, "B'"],
  ] as const) {
    const field = screen.getByLabelText(`Edit move ${i}`);
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: move } });
    fireEvent.blur(field);
  }
  const corrected = {
    ...inputSession,
    moves: inputSession.moves.map((m, i) => ({
      ...m,
      move: i === 2 ? "B" : i === 3 ? "B'" : m.move,
    })),
  };
  // Video editor intentionally relabels turns at the recorded intervals.
  expect(readVideoDraft()?.session).toEqual(corrected);
  const save = screen.getByRole("button", {
    name: "Save to history and analyse",
  }) as HTMLButtonElement;
  expect(save.disabled).toBe(false);
  fireEvent.click(save);
  const [stored] = readSolveHistory();
  expect(stored).toMatchObject({
    source: "video",
    input: "R L",
    solution: "L' R' B B'",
    elapsedMs: totalMs,
    moveTimes: [200, 900, 1900, 3300],
  });
  expect(stored.phaseSplits.map(p => p.phase)).toEqual([
    "Cross",
    "F2L",
    "OLL",
    "PLL",
  ]);
  expect(stored.phaseSplits.reduce((sum, p) => sum + p.elapsedMs, 0)).toBe(
    3300
  );
  expect(phaseTrend([stored])).toHaveLength(0);
  const raw = localStorage.getItem("cfop-video-draft-v1");
  await waitFor(() => expect(within(screen.getByRole("dialog", { name: "Solve analysis" })).queryByText("Loading…")).toBeNull());
  page.unmount();
  return { stored, raw };
}

async function openHistoryEditor() {
  const page = mountHistory();
  fireEvent.click(
    within(screen.getByRole("region", { name: /Solve list/ })).getByRole(
      "button",
      { name: /^4\.00/ }
    )
  );
  const details = await screen.findByRole("dialog", { name: "Solve details" });
  fireEvent.click(within(details).getByRole("button", { name: "Edit solve" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit solve" });
  return { page, dialog };
}

it.each([
  { kind: "same-count replacement", solution: "L' R' F F'" },
  { kind: "same-count reordered turns", solution: "R' L' B B'" },
  { kind: "removed cancellation pair", solution: "L' R'" },
])(
  "invalidates detached timing evidence after a $kind in History",
  async ({ solution }) => {
    const { stored, raw } = await correctAndSaveVideo(4004);
    const { page, dialog } = await openHistoryEditor();
    const warning = /Saving the changed moves removes the old move timestamps/;
    expect(within(dialog).queryByText(warning)).toBeNull();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Clear moves" })
    );
    const input = within(dialog).getByPlaceholderText(
      "Enter the moves you performed for an exact replay."
    );
    fireEvent.change(input, { target: { value: solution } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(within(dialog).getByText(warning)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Save solve" }));
    await waitFor(() => expect(readSolveHistory()[0]?.solution).toBe(solution));
    page.unmount();
    mountHistory();
    const [edited] = readSolveHistory();
    expect(edited).toMatchObject({
      id: stored.id,
      source: "video",
      input: stored.input,
      solution,
      elapsedMs: 4004,
      moves: solution.split(" ").length,
    });
    const [persisted] = JSON.parse(
      localStorage.getItem("cfop-solve-history-v1")!
    );
    expect({
      moveTimes: edited.moveTimes ?? null,
      phaseSplits: edited.phaseSplits,
      persistedMoveTimes: persisted.moveTimes ?? null,
      persistedPhaseSplits: persisted.phaseSplits,
    }).toEqual({
      moveTimes: null,
      phaseSplits: [],
      persistedMoveTimes: null,
      persistedPhaseSplits: [],
    });
    expect(phaseTrend([edited])).toEqual([]);
    expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
  }
);

it("keeps a reviewed video trace and exact marked total through note-only, penalty and normalized exact-sequence edits", async () => {
  const { stored, raw } = await correctAndSaveVideo(4004);
  const { page, dialog } = await openHistoryEditor();
  const warning = /Saving the changed moves removes the old move timestamps/;
  expect(within(dialog).queryByText(warning)).toBeNull();
  fireEvent.change(within(dialog).getByLabelText("Note"), {
    target: { value: "Review note" },
  });
  expect(within(dialog).queryByText(warning)).toBeNull();
  fireEvent.click(within(dialog).getByRole("button", { name: "Save solve" }));
  await waitFor(() => expect(readSolveHistory()[0]?.note).toBe("Review note"));
  expect(readSolveHistory()[0]).toMatchObject({
    solution: stored.solution,
    moveTimes: stored.moveTimes,
    phaseSplits: stored.phaseSplits,
    elapsedMs: 4004,
  });
  page.unmount();
  const [formatted] = updateSolveHistory(stored.id, {
    solution: "L3 R3 B (B3)",
    penalty: "+2",
  });
  expect(formatted).toMatchObject({
    id: stored.id,
    solution: stored.solution,
    moveTimes: stored.moveTimes,
    phaseSplits: stored.phaseSplits,
    elapsedMs: stored.elapsedMs,
    note: "Review note",
    penalty: "+2",
  });
  expect(phaseTrend([formatted])).toHaveLength(0);
  expect(localStorage.getItem("cfop-video-draft-v1")).toBe(raw);
});


it("honors an actual base-time edit rather than retaining the old measured total", async () => {
  const { stored } = await correctAndSaveVideo(4004);
  const { dialog } = await openHistoryEditor();
  fireEvent.change(within(dialog).getByLabelText("Base time"), { target: { value: "4.25" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save solve" }));
  await waitFor(() => expect(readSolveHistory()[0]?.elapsedMs).toBe(4250));
  expect(readSolveHistory()[0]).toMatchObject({
    id: stored.id, solution: stored.solution,
    moveTimes: stored.moveTimes, phaseSplits: stored.phaseSplits,
  });
});

it("keeps saved video notation and 3D playback without mislabeling endpoints as physical pauses or TPS", async () => {
  const { stored } = await correctAndSaveVideo();
  const raw = localStorage.getItem("cfop-solve-history-v1");
  mountHistory();
  fireEvent.click(within(screen.getByRole("region", { name: /Solve list/ })).getByRole("button", { name: /^4\.00/ }));
  const detail = within(await screen.findByRole("dialog", { name: "Solve details" }));
  expect(detail.queryByText("Pause before each phase")).toBeNull();
  expect(detail.getByText("Estimated phase endpoint times")).toBeTruthy();
  expect(detail.getByText(/Only move-end timestamps are retained/)).toBeTruthy();
  fireEvent.click(detail.getByRole("button", { name: "Replay in 3D" }));
  const replay = within(await screen.findByRole("dialog", { name: "SOLUTION PLAYBACK" }));
  expect(replay.getByRole("button", { name: "Play solution" })).toBeTruthy();
  expect(replay.queryByText(/TPS/)).toBeNull();
  expect(replay.getByText("Estimated phase endpoint times")).toBeTruthy();
  expect(readSolveHistory()[0]).toMatchObject({ solution: stored.solution, moveTimes: stored.moveTimes, phaseSplits: stored.phaseSplits });
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(raw);
});
