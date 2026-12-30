// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { invertAlgorithm, parseFastMoves, stateFromScramble, applyFastMoves, isSolvedAnyOrientation } from "@/lib/fastCube";
import { phaseTrend } from "@/features/history/lib/phaseTrend";
import { recognitionOf } from "@/features/history/lib/recognitionSummary";
import { validateEntrySolution } from "@/lib/entrySolution";
import { HistorySolveDetail } from "@/features/history/components/HistorySolveDetail";
import { videoEndpointEvidence } from "../lib/videoEndpointEvidence";
import { deriveMarks } from "../lib/solveMarks";

vi.mock("@/contexts/LanguageContext", async () => {
  const { translate } = await import("@/lib/i18n");
  return { useLanguage: () => ({ language: "vi" as const, t: (key: string, params?: Record<string, string | number>) => translate("vi", key, params) }) };
});
vi.mock("@/features/puzzle-solver", () => ({
  SolutionStage: ({ cursor }: { cursor: number }) => <div data-testid="stage" data-cursor={cursor} />,
}));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string, children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("../lib/solverComparison", () => ({ compareWithSolver: vi.fn() }));
import { SolveAnalysisDialog } from "./SolveAnalysisDialog";

const canonical = parseFastMoves("R U R' U R U2 R'");
const input = invertAlgorithm(canonical.join(" "));
const normalTimes = [0, 150, 300, 450, 2000, 2150, 3000];
const full = (patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id: "full", createdAt: 1, elapsedMs: 3000, inspectionMs: 0,
  input, inputKind: "scramble", moves: canonical.length, solution: canonical.join(" "),
  source: "smartcube", eventId: "333", penalty: "none", moveTimes: normalTimes,
  note: "", tags: [], phaseSplits: [], ...patch,
});
const grouped = full({ id: "grouped", solution: [canonical[0] + "," + canonical[1], ...canonical.slice(2)].join(" "), moveTimes: [0, 300, 450, 2000, 2150, 3000] });
const comma = full({ id: "comma", solution: [canonical[0], ",", ...canonical.slice(1)].join(" "), moveTimes: [0, 100, 150, 300, 450, 2000, 2150, 3000] });
const formatted = full({ id: "formatted", solution: canonical.map(move => "(" + move.replace(/'/g, "’") + "),").join(" \t") });
const stored = (id: string) => readSolveHistory().find(row => row.id === id)!;
const show = (entry: SolveHistoryEntry) => render(<SolveAnalysisDialog entry={entry} onClose={() => undefined} />);
const ollCells = (table: HTMLElement) => within(within(table).getByText("OLL").closest("tr")!).getAllByRole("cell").map(cell => cell.textContent);

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); localStorage.clear(); });

it("does not show computed move cadence from ambiguous restored Smart Cube timestamp tokens", async () => {
  importSolveHistory({ entries: [full(), grouped, comma, formatted] });
  const before = localStorage.getItem("cfop-solve-history-v1");
  expect(readSolveHistory()).toHaveLength(4);
  for (const record of [grouped, comma]) {
    const row = stored(record.id);
    expect(row.moveTimes).toEqual(record.moveTimes);
    expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(row.input), row.solution))).toBe(true);
    expect(phaseTrend([row])).toEqual([]);
    expect(recognitionOf(row)).toBeNull();
    expect(await validateEntrySolution(row, row.solution)).toMatchObject({ ok: true, normalized: canonical.join(" "), moveCount: 7 });
    const page = show(row);
    const table = screen.queryByTestId("analysis-phases");
    expect.soft(table).toBeNull();
    expect.soft(screen.queryByTestId("analysis-pauses")).toBeNull();
    expect.soft(screen.queryByText(/không có nhịp từng nước/)).toBeTruthy();
    page.unmount();
  }
  for (const id of ["full", "formatted"]) {
    const page = show(stored(id));
    const table = await screen.findByTestId("analysis-phases");
    expect(ollCells(table)[1]).toBe("7");
    expect(screen.getByTestId("analysis-pauses")).toBeTruthy();
    page.unmount();
  }
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
});

it("does not derive reconstructed video endpoints when timestamp tokens do not map to individual moves", async () => {
  const source = { source: "video" as const };
  importSolveHistory({ entries: [{ ...full(), ...source }, { ...grouped, ...source }, { ...comma, ...source }, { ...formatted, ...source }] });
  const before = localStorage.getItem("cfop-solve-history-v1");
  expect(readSolveHistory()).toHaveLength(4);
  for (const id of ["grouped", "comma"]) {
    const row = stored(id);
    expect(await validateEntrySolution(row, row.solution)).toMatchObject({ ok: true, normalized: canonical.join(" "), moveCount: 7 });
    const evidence = videoEndpointEvidence(row);
    expect.soft(evidence).toBeNull();
    const page = show(row);
    const table = screen.queryByTestId("analysis-video-endpoints");
    expect.soft(table).toBeNull();
    expect.soft(screen.queryByText(/Không có mốc cuối nước hợp lệ/)).toBeTruthy();
    expect(screen.getByText("Thời gian đã đánh dấu: 3.00s")).toBeTruthy();
    expect(screen.queryByTestId("analysis-pauses")).toBeNull();
    page.unmount();
  }
  const valid = stored("full");
  expect(videoEndpointEvidence(valid)?.splits[3].markedAtMs).toBe(3000);
  expect(videoEndpointEvidence(stored("formatted"))).toEqual(videoEndpointEvidence(valid));
  const page = show(valid);
  expect(await screen.findByTestId("analysis-video-endpoints")).toBeTruthy();
  expect(screen.queryByTestId("analysis-pauses")).toBeNull();
  page.unmount();
  // Lack of timing evidence does not erase valid untimed replay or the
  // manually marked duration in the ordinary history item.
  const onReplay = vi.fn();
  render(<HistorySolveDetail item={stored("grouped")} onPenalty={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} onReplay={onReplay} onAnalyze={vi.fn()} />);
  expect(screen.queryByText("Thời gian ước tính theo mốc cuối giai đoạn")).toBeNull();
  expect(screen.getByText(/Thời gian đã đánh dấu/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Xem lại 3D" }));
  expect(onReplay).toHaveBeenCalledWith(stored("grouped"));
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
});

it("does not move a real Cross endpoint to the next turn when an imported video token spans the boundary", async () => {
  const turns = [
    "F R D R U R' F U F' R' U' R L U L'",
    "R U2 R' U' R U' R'",
    "R U R' U' R' F R2 U' R' U' R U R' F'",
  ].join(" ").split(" ");
  const scramble = invertAlgorithm(turns.join(" "));
  const times = turns.map((_, i) => i * 100 + 100);
  const marks = deriveMarks(scramble, turns)!;
  expect(marks).toEqual({ face: "D", cross: 3, pairs: [6, 9, 12, 15], oll: 22, total: 36 });
  const crossIndex = marks.cross - 1;
  // One token carries the final Cross turn and the next F2L turn; only
  // the later endpoint is retained. The final cube and total duration
  // are unchanged but the actual Cross endpoint is no longer evidenced.
  const tokens = [...turns.slice(0, crossIndex), turns[crossIndex] + "," + turns[crossIndex + 1], ...turns.slice(crossIndex + 2)];
  const ambiguous = times.filter((_, i) => i !== crossIndex);
  const genuine = full({ id: "genuine", source: "video", input: scramble, solution: turns.join(" "), moves: turns.length,
    moveTimes: times, elapsedMs: times.at(-1)!, phaseSplits: [] });
  const affected = { ...genuine, id: "affected", solution: tokens.join(" "), moveTimes: ambiguous };
  expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(scramble), affected.solution))).toBe(true);
  importSolveHistory({ entries: [genuine, affected] });
  const before = localStorage.getItem("cfop-solve-history-v1");
  const actual = videoEndpointEvidence(stored("affected"));
  expect(videoEndpointEvidence(stored("genuine"))?.splits[0].markedAtMs).toBe(300);
  expect.soft(actual).toBeNull();
  show(stored("affected"));
  const table = screen.queryByTestId("analysis-video-endpoints");
  expect.soft(table).toBeNull();
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
});
