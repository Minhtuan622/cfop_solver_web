import type { SolveHistoryEntry, SplitPhase } from "@/lib/solveHistory";
import { analyzeSolve } from "@/features/timer/lib/solveAnalysis";
import { canonicalTimedMoves, deriveMarks } from "@/features/timer/lib/solveMarks";

export const PHASE_TREND_SOLVES = 30;
export const PHASE_TREND_ORDER: readonly SplitPhase[] = ["Cross", "F2L", "OLL", "PLL"];

export type PhaseTrendRow = {
  solve: number;
  crossRecognition: number | null;
  crossExecution: number | null;
  f2lRecognition: number | null;
  f2lExecution: number | null;
  ollRecognition: number | null;
  ollExecution: number | null;
  pllRecognition: number | null;
  pllExecution: number | null;
};

type PhaseMetricKey = Exclude<keyof PhaseTrendRow, "solve">;

const key = (phase: SplitPhase, metric: "Recognition" | "Execution") =>
  `${phase.toLowerCase()}${metric}` as PhaseMetricKey;

const seconds = (ms: number) => Math.round((ms / 1000) * 100) / 100;

function isThreeByThree(entry: SolveHistoryEntry) {
  return entry.eventId === undefined || entry.eventId === "333";
}

/** Only a replay-qualified scramble/trace can attribute recognition or
 * execution to CFOP phases. Manual split fallback in analyzeSolve is useful
 * for other views, but cannot establish measured history phase attribution.
 */
export function analyzeHistoryTrace(entry: SolveHistoryEntry) {
  if (entry.source === "video" || !isThreeByThree(entry) || entry.inputKind !== "scramble" ||
      !entry.solution.trim() || !entry.moveTimes?.length) return null;
  const tokens = entry.solution.trim().split(/\s+/);
  const moveTimes = entry.moveTimes;
  if (tokens.length !== moveTimes.length ||
      moveTimes.some((at, i) => !Number.isFinite(at) || at < 0 || (i > 0 && at < moveTimes[i - 1]))) return null;
  const moves = canonicalTimedMoves(tokens);
  if (!moves) return null;
  const marks = deriveMarks(entry.input, moves);
  if (!marks) return null;
  return analyzeSolve({ moves, moveTimes, phaseSplits: entry.phaseSplits, marks });
}

/**
 * Xu hướng nhận diện và thực hiện theo từng giai đoạn của các solve 3×3 có nhịp
 * từng nước. Mốc giai đoạn được tính lại từ chuỗi nước nên cross không ở D vẫn
 * vào đúng cột.
 */
export function phaseTrend(entries: readonly SolveHistoryEntry[]): PhaseTrendRow[] {
  const usable = entries
    .filter(
      entry =>
        entry.source !== "video" &&
        isThreeByThree(entry) &&
        entry.inputKind === "scramble" &&
        Boolean(entry.solution.trim()) &&
        Boolean(entry.moveTimes?.length)
    )
    .slice(0, PHASE_TREND_SOLVES)
    .reverse();

  const rows: PhaseTrendRow[] = [];
  for (const entry of usable) {
    const analysis = analyzeHistoryTrace(entry);
    if (!analysis) continue;
    const row: PhaseTrendRow = {
      solve: rows.length + 1,
      crossRecognition: null,
      crossExecution: null,
      f2lRecognition: null,
      f2lExecution: null,
      ollRecognition: null,
      ollExecution: null,
      pllRecognition: null,
      pllExecution: null,
    };
    for (const phase of analysis.phases) {
      if (!phase.turns) continue;
      row[key(phase.phase, "Recognition")] =
        phase.recognitionMs === null ? null : seconds(phase.recognitionMs);
      row[key(phase.phase, "Execution")] = seconds(phase.executionMs);
    }
    rows.push(row);
  }
  return rows;
}

/** Thời gian trung bình (giây, nhận diện cộng thực hiện) của một giai đoạn trên các lượt đang vẽ. */
export function phaseSummary(rows: readonly PhaseTrendRow[], phase: SplitPhase): { mean: number | null; count: number } {
  const totals = rows.flatMap(row => {
    const execution = row[key(phase, "Execution")];
    return execution === null ? [] : [execution + (row[key(phase, "Recognition")] ?? 0)];
  });
  return { mean: totals.length ? totals.reduce((sum, value) => sum + value, 0) / totals.length : null, count: totals.length };
}

export function phaseAverage(rows: readonly PhaseTrendRow[], phase: SplitPhase): number | null {
  return phaseSummary(rows, phase).mean;
}
