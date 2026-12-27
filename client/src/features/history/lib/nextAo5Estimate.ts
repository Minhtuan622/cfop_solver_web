import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { isPracticeSessionId, practiceSessionIds } from "@shared/personalBests";
import { wcaAverage } from "@shared/wcaAverage";

export const NEXT_AO5_TARGETS_MS = [20_000, 15_000, 10_000] as const;
export const NEXT_AO5_MIN_SAMPLE = 20;
export const NEXT_AO5_MAX_SAMPLE = 100;
export const NEXT_AO5_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;
const FIXED_COUNT = 4;

export type NextAo5Estimate = {
  recent: (number | null)[];
  sampleCount: number;
  targets: { thresholdMs: number; hits: number }[] | null;
};

/** Only existing ordinary 3×3 sessions; never fall back from an unknown/practice session. */
export function ao5EstimateSessions(sessions: readonly SolveSession[]) {
  const practice = practiceSessionIds(sessions);
  return sessions.filter(session =>
    session.id !== DEFAULT_SESSION_ID && session.eventId === "333" &&
    session.kind === "normal" && session.deletedAt === undefined &&
    !isPracticeSessionId(session.id, practice)
  );
}

// Old unassigned drills may carry their case tag even without a practice session.
// Conservatively leave them out rather than mixing partial solves with full solves.
const CASE_TAG = /^(?:F2L-\d{2}(?:-(?:FL|BR|BL))?|OLL-\d{2}|PLL-(?:Aa|Ab|[EFHYTVZ]|Ga|Gb|Gc|Gd|Ja|Jb|Na|Nb|Ra|Rb|Ua|Ub)|COLL-(?:AS|Sune|Pi|[LUTH])-\d+|OLLCP-\d{2}-\d{2}|ZBLL[A-Z]+-\d+|1LLL-\d{2}-\d+)$/i;

function eligible(entry: SolveHistoryEntry, sessionId: string, now: number) {
  const selectedSession = entry.sessionId ?? DEFAULT_SESSION_ID;
  return selectedSession === sessionId &&
    (entry.eventId === undefined || entry.eventId === "333") &&
    entry.inputKind === "scramble" && entry.source !== "video" &&
    !entry.fmc && !entry.multiBlind &&
    !entry.tags.some(tag => CASE_TAG.test(tag)) &&
    Number.isFinite(entry.createdAt) &&
    entry.createdAt <= now && entry.createdAt >= now - NEXT_AO5_WINDOW_DAYS * DAY_MS &&
    // The timer can save 0ms for an inspection DNF. It is a failed attempt, not a 0ms success.
    Number.isFinite(entry.elapsedMs) && (entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) &&
    entry.elapsedMs <= Number.MAX_SAFE_INTEGER / 8 &&
    (entry.penalty === "none" || entry.penalty === "+2" || entry.penalty === "DNF");
}

/**
 * Conditional empirical what-if, NOT a forecast of reaching a goal over time.
 * Keep the four latest eligible attempts fixed and test each preceding recorded
 * attempt as the fifth. DNF is a real attempt, and +2 is included. Use the same
 * WCA average/centisecond rules as Timer and a strict sub-X comparison.
 *
 * This estimates only how outcomes drawn from the observed sample would affect
 * the next Ao5. Skill changes, temporal dependence and other circumstances
 * are not modelled: no confidence interval or future guarantee is implied.
 */
export function nextAo5Estimate(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  sessionId: string,
  now = Date.now(),
): NextAo5Estimate {
  const empty: NextAo5Estimate = { recent: [], sampleCount: 0, targets: null };
  if (!Number.isFinite(now) ||
      (sessionId !== DEFAULT_SESSION_ID && !ao5EstimateSessions(sessions).some(session => session.id === sessionId))) return empty;

  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const attempts: SolveHistoryEntry[] = [];
  // Preserve the saved order for ties in imported timestamps.
  for (const entry of entries) {
    if (!entry.id || deleted.has(entry.id) || seen.has(entry.id) || !eligible(entry, sessionId, now)) continue;
    seen.add(entry.id);
    attempts.push(entry);
  }
  const times = attempts.sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, FIXED_COUNT + NEXT_AO5_MAX_SAMPLE).map(effectiveTime);
  const recent = times.slice(0, FIXED_COUNT);
  const sample = times.slice(FIXED_COUNT);
  if (recent.length < FIXED_COUNT || sample.length < NEXT_AO5_MIN_SAMPLE) {
    return { recent, sampleCount: sample.length, targets: null };
  }
  const targets = NEXT_AO5_TARGETS_MS.map(thresholdMs => ({ thresholdMs, hits: 0 }));
  for (const candidate of sample) {
    const ao5 = wcaAverage([...recent, candidate]);
    if (ao5 === null) continue;
    for (const target of targets) {
      if (ao5 < target.thresholdMs) target.hits += 1;
    }
  }
  return { recent, sampleCount: sample.length, targets };
}
