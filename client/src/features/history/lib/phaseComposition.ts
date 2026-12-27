import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { coachFullSolveAttempts, completePhaseDurations } from "@/features/coach/lib/coachAnalysis";

export const COMPOSITION_PHASES = ["Cross", "F2L", "OLL", "PLL"] as const;

/** One common sample for all phase means. Use the same ordinary 3×3 and
 * coherent measured-phase acceptance policy as Coach, not four independent
 * populations of partial marks. History filters already select the input
 * sample; don't apply Coach's separate 30-day window here.
 */
export function phaseComposition(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[] = [],
  now = Date.now(),
) {
  const totals = [0, 0, 0, 0];
  let count = 0;
  for (const entry of coachFullSolveAttempts(entries, sessions, now, Number.NEGATIVE_INFINITY)) {
    const durations = completePhaseDurations(entry);
    if (durations === null) continue;
    durations.forEach((value, index) => { totals[index] += value; });
    count += 1;
  }
  if (!count) return null;
  return COMPOSITION_PHASES.map((id, index) => ({ id, value: totals[index] / count }));
}
