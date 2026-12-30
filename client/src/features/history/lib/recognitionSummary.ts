import type { SolveHistoryEntry, SplitPhase } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { coachOrdinarySessionPredicate } from "@/features/coach/lib/coachAnalysis";
import { directPracticeKind } from "@/features/timer/lib/practiceScrambles";
import { analyzeHistoryTrace, PHASE_TREND_SOLVES } from "./phaseTrend";

export type PhaseRecognition = Partial<Record<SplitPhase, number>>;

export type RecognitionRow = {
  phase: SplitPhase;
  ms: number;
  /** Mean of the player's other recent solves; null while there are fewer than MIN_PEERS. */
  averageMs: number | null;
  /** Slower than usual by both a ratio and an absolute margin, so tiny gaps never get flagged. */
  slow: boolean;
};

export const MIN_PEERS = 3;
export const SLOW_RATIO = 1.25;
export const SLOW_MARGIN_MS = 150;

/** Pause before the first move of each phase (Cross has none: the clock starts at the first move). */
export function recognitionOf(entry: SolveHistoryEntry): PhaseRecognition | null {
  const analysis = analyzeHistoryTrace(entry);
  if (!analysis) return null;
  const result: PhaseRecognition = {};
  for (const phase of analysis.phases) {
    if (phase.turns && phase.recognitionMs !== null) result[phase.phase] = phase.recognitionMs;
  }
  return result;
}

export function summarizeRecognition(own: PhaseRecognition, peers: readonly PhaseRecognition[]): RecognitionRow[] {
  const rows: RecognitionRow[] = [];
  for (const phase of ["F2L", "OLL", "PLL"] as const) {
    const ms = own[phase];
    if (ms === undefined) continue;
    const samples = peers.map(peer => peer[phase]).filter((value): value is number => value !== undefined);
    const averageMs = samples.length >= MIN_PEERS ? samples.reduce((sum, value) => sum + value, 0) / samples.length : null;
    const slow = averageMs !== null && ms > averageMs * SLOW_RATIO && ms - averageMs >= SLOW_MARGIN_MS;
    rows.push({ phase, ms, averageMs, slow });
  }
  return rows;
}

export function recognitionPeers(
  entries: readonly SolveHistoryEntry[],
  current: SolveHistoryEntry,
  sessions: readonly SolveSession[] = [],
): PhaseRecognition[] {
  const ordinarySession = coachOrdinarySessionPredicate(sessions);
  // Direct ZBLL/1LLL provenance requires lazy catalog resolution. Do not
  // imply that an unresolved tagged trace is a comparable full solve; its
  // recorded pause remains visible, and the general phase trend is unchanged.
  const comparable = (entry: SolveHistoryEntry) => entry.source !== "video" && ordinarySession(entry) &&
    !(Array.isArray(entry.tags) && entry.tags.some(tag => directPracticeKind(tag)));
  if (!comparable(current)) return [];
  const peers: PhaseRecognition[] = [];
  for (const entry of entries) {
    if (peers.length >= PHASE_TREND_SOLVES) break;
    if (entry.id === current.id || !comparable(entry)) continue;
    const value = recognitionOf(entry);
    if (value) peers.push(value);
  }
  return peers;
}
