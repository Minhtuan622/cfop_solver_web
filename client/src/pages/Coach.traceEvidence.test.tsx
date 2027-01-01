import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Coach from "./Coach";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { invertAlgorithm } from "@/lib/fastCube";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { marksToSplits } from "@/features/timer/lib/solveMarks";
import { HistoryBento } from "@/features/history/components/HistoryBento";

vi.mock("@/features/history/components/HistoryTrendChart", () => ({ HistoryTrendChart: () => null }));

const NOW = 1_800_000_000_000;
const moves = [
  "F R D R U R' F U F' R' U' R L U L'",
  "R U2 R' U' R U' R'",
  "R U R' U' R' F R2 U' R' U' R U R' F'",
].join(" ").split(" ");
const scramble = invertAlgorithm(moves.join(" "));
const times = moves.map((_, i) => i * 100);
const marks = { face: "D", cross: 3, pairs: [6, 9, 12, 15], oll: 22, total: 36 } as const;
const timed: SolveHistoryEntry = {
  id: "timed", createdAt: NOW - 100, elapsedMs: 3500, inspectionMs: 0,
  eventId: "333", source: "smartcube", inputKind: "scramble", input: scramble,
  moves: moves.length, solution: moves.join(" "), moveTimes: times, penalty: "none", note: "", tags: [],
  phaseSplits: marksToSplits({ ...marks, pairs: [...marks.pairs] }, times),
};

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "vi");
  vi.spyOn(Date, "now").mockReturnValue(NOW);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("does not turn a sparse measured cohort into a phase recommendation through a grouped imported timestamp", () => {
  const ordinary = Array.from({ length: 4 }, (_, i) => ({ ...timed, id: "timed-" + i, createdAt: NOW - 1000 - i }));
  const groupedTimes = times.slice(1).map(value => value - 100);
  const grouped: SolveHistoryEntry = {
    ...timed, id: "grouped", solution: [moves[0] + "," + moves[1], ...moves.slice(2)].join(" "),
    moveTimes: groupedTimes, elapsedMs: groupedTimes.at(-1)!,
    phaseSplits: marksToSplits({ face: "D", cross: 2, pairs: [5, 8, 11, 14], oll: 21, total: 35 }, groupedTimes),
  };
  importSolveHistory({ entries: [...ordinary, grouped] });
  const before = localStorage.getItem("cfop-solve-history-v1");
  const view = render(<LanguageProvider><Coach /></LanguageProvider>);
  expect(screen.getByText(/4\/5 lượt hợp lệ có đủ 4 mốc/)).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Đo đủ các giai đoạn" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: /Gợi ý tập trung/ })).toBeNull();
  view.unmount();

  const entries = readSolveHistory();
  render(<LanguageProvider><HistoryBento filtered={entries} valid={entries.map(row => row.elapsedMs)} chart={[]} /></LanguageProvider>);
  const phase = screen.getByRole("button", { name: /Trung bình mỗi giai đoạn/ });
  expect(phase.textContent).toContain("3.50");
  fireEvent.click(phase);
  expect(screen.getByText("Cross").parentElement?.textContent).toBe("Cross0.20");
  expect(readSolveHistory()).toHaveLength(5);
  expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
});
