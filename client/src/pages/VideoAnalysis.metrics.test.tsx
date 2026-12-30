import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import VideoAnalysis from "./VideoAnalysis";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { VideoMetricsPanel } from "@/features/video-analysis/components/VideoMetricsPanel";
import type { ManualSession } from "@/features/video-analysis/lib/manualSession";
import { readSolveHistory } from "@/lib/solveHistory";

const session: ManualSession = { scramble: "R U", inspection: "", startMs: 0, endMs: 2000, moves: [
  { move: "U'", startMs: 100, endMs: 200, confidence: 0.3 },
  { move: "R'", startMs: 700, endMs: 800, confidence: 0.9 },
  { move: "x", startMs: 900, endMs: 1000, confidence: 0.9 },
  { move: "y2", startMs: 1400, endMs: 1500, confidence: 0.9 },
] };
const history = JSON.stringify([]);
const writeDraft = (value: ManualSession) => localStorage.setItem("cfop-video-draft-v1", JSON.stringify({ version: 1, session: value }));
const mount = () => render(<LanguageProvider><VideoAnalysis /></LanguageProvider>);
const rate = () => screen.getByTestId("video-metrics-rate").textContent;
const metric = (label: string) => screen.getByText(label).closest("div")?.textContent;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  localStorage.setItem("cfop-solve-history-v1", history);
  writeDraft(session);
  window.history.replaceState(null, "", "/video");
});
afterEach(() => { cleanup(); window.history.replaceState(null, "", "/"); });

it("counts raw tokens in the actual standalone route but requires explicit review before rates and gap evidence", () => {
  const page = mount();
  expect(metric("ETM (incl. rotations)")).toContain("4");
  expect(metric("STM (layer turns)")).toContain("2");
  expect(metric("Cube rotations")).toContain("2");
  expect(rate()).toContain("—");
  expect(screen.queryByTestId("video-metrics-gaps")).toBeNull();
  expect(screen.getByRole("button", { name: /Cube rotation x,/ }).getAttribute("data-rotation")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "I reviewed the moves and timestamps against the footage" }));
  expect(rate()).toContain("1.00");
  const gaps = within(screen.getByTestId("video-metrics-gaps"));
  expect(gaps.getByText("2 recorded gaps")).toBeTruthy();
  fireEvent.click(gaps.getByRole("button", { name: /After move 1/ }));
  expect(screen.getByRole("button", { name: /Move U', seek to/ }).getAttribute("aria-current")).toBe("step");
  expect(rate()).toContain("1.00");
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
  expect(JSON.parse(localStorage.getItem("cfop-video-draft-v1")!).session).toEqual(session);
  fireEvent.click(screen.getByRole("button", { name: "Undo confirmation" }));
  expect(rate()).toContain("—");
  fireEvent.click(screen.getByRole("button", { name: "I reviewed the moves and timestamps against the footage" }));
  page.unmount();
  mount();
  expect(rate()).toContain("—");
  expect(screen.queryByTestId("video-metrics-gaps")).toBeNull();
});

it("does not present gaps for reviewed point timestamps, and shows no rate for invalid marks even though notation counts exist", () => {
  writeDraft({ ...session, moves: session.moves.map(move => ({ ...move, endMs: move.startMs })) });
  const page = mount();
  fireEvent.click(screen.getByRole("button", { name: "I reviewed the moves and timestamps against the footage" }));
  expect(rate()).toContain("1.00");
  expect(screen.getByText(/Point timestamps do not measure move duration/)).toBeTruthy();
  page.unmount();
  writeDraft({ ...session, endMs: 500 });
  mount();
  expect(metric("ETM (incl. rotations)")).toContain("4");
  expect(rate()).toContain("—");
  expect(screen.queryByRole("button", { name: "I reviewed the moves and timestamps against the footage" })).toBeNull();
});


it("keeps review after a seek, but revokes it on changed source, sequence or timestamps", () => {
  const select = vi.fn();
  const panel = (value: ManualSession, sourceKey: string) => <LanguageProvider><VideoMetricsPanel session={value} sourceKey={sourceKey} canReview onSelect={select} /></LanguageProvider>;
  const page = render(panel(session, "file:first"));
  const confirm = () => fireEvent.click(screen.getByRole("button", { name: "I reviewed the moves and timestamps against the footage" }));
  confirm();
  fireEvent.click(within(screen.getByTestId("video-metrics-gaps")).getByRole("button", { name: /After move 1/ }));
  expect(select).toHaveBeenCalledWith(0);
  page.rerender(panel(session, "file:first"));
  expect(rate()).toContain("1.00");
  page.rerender(panel(session, "file:second"));
  expect(rate()).toContain("—");
  page.rerender(panel(session, "file:first"));
  expect(rate()).toContain("—");
  page.rerender(panel(session, "file:second"));
  confirm();
  const edited = { ...session, moves: session.moves.slice(0, -1) };
  page.rerender(panel(edited, "file:second"));
  expect(rate()).toContain("—");
  confirm();
  page.rerender(panel({ ...edited, endMs: 3000 }, "file:second"));
  expect(rate()).toContain("—");
});

it("leaves C1 reviewed metrics intact when inspecting a move without editing it", () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: /^Options$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Edit moves" }));
  fireEvent.click(screen.getByRole("button", { name: "I reviewed the moves and timestamps against the footage" }));
  expect(rate()).toContain("1.00");
  const move = screen.getByLabelText("Edit move 1");
  fireEvent.focus(move);
  fireEvent.blur(move);
  expect(rate()).toContain("1.00");
  // Really changing an otherwise valid rotation must revoke confirmation.
  const rotation = screen.getByLabelText("Edit move 3");
  fireEvent.focus(rotation);
  fireEvent.change(rotation, { target: { value: "z" } });
  fireEvent.blur(rotation);
  expect(rate()).toContain("—");
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(history);
});


it("saves a valid marked total and notation without fabricated timing from an imported contradictory sequence", () => {
  const invalid = { ...session, moves: session.moves.map((move, i) => i === 1 ? { ...move, startMs: 50, endMs: 90 } : move) };
  writeDraft(invalid);
  mount();
  expect(rate()).toContain("—");
  expect(screen.queryByRole("button", { name: "I reviewed the moves and timestamps against the footage" })).toBeNull();
  const save = screen.getByRole("button", { name: "Save to history and analyse" }) as HTMLButtonElement;
  expect(save.disabled).toBe(false);
  fireEvent.click(save);
  const [stored] = readSolveHistory();
  expect(stored).toMatchObject({ source: "video", elapsedMs: 2000, input: session.scramble, solution: "U' R'", phaseSplits: [] });
  expect(stored.moveTimes).toBeUndefined();
  expect(JSON.parse(localStorage.getItem("cfop-video-draft-v1")!).session).toEqual(invalid);
});

it("does not enable saving an imported sub-millisecond marked total", () => {
  writeDraft({ ...session, endMs: 0.1 });
  mount();
  const save = screen.getByRole("button", { name: "Save to history and analyse" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  expect(readSolveHistory()).toEqual([]);
});

it("keeps video endpoint timestamps and marked total when saving without claiming a physical pause", async () => {
  writeDraft({ scramble: "R U", inspection: "", startMs: 0, endMs: 1000, moves: [
    { move: "U'", startMs: 100, endMs: 100, confidence: 0.8 },
    { move: "R'", startMs: 600, endMs: 900, confidence: 0.9 },
  ] });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "I reviewed the moves and timestamps against the footage" }));
  expect(screen.getByText(/Point timestamps do not measure move duration/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Save to history and analyse" }));
  expect(readSolveHistory()[0]).toMatchObject({ source: "video", elapsedMs: 1000, solution: "U' R'", moveTimes: [100, 900] });
  const dialog = within(screen.getByRole("dialog", { name: "Solve analysis" }));
  expect(dialog.queryByTestId("analysis-pauses")).toBeNull();
  expect(dialog.queryByText("Longest pauses")).toBeNull();
  expect(dialog.getByText("1.00s")).toBeTruthy();
  expect(dialog.getByText(/Only move-end timestamps are retained/)).toBeTruthy();
  expect(dialog.getByTestId("analysis-video-endpoints")).toBeTruthy();
  expect(dialog.queryByText(/TPS/)).toBeNull();
  await waitFor(() => expect(dialog.queryByText("Loading…")).toBeNull());
});
