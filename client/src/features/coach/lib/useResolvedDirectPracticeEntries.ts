import { useEffect, useMemo, useState } from "react";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { coachFullSolveAttempts, completePhaseDurations } from "./coachAnalysis";
import { loadPracticeCases, matchesGeneratedPracticeScramble } from "@/features/timer/lib/practiceScrambles";

type DirectKind = "zbll" | "1lll";
const directKind = (tag: string): DirectKind | null =>
  /^ZBLL[A-Z]+-\d+$/i.test(tag) ? "zbll" : /^1LLL-\d{2}-\d+$/i.test(tag) ? "1lll" : null;

type Suspect = { entry: SolveHistoryEntry; tags: { id: string; kind: DirectKind }[] };

function directSuspects(
  entries: readonly SolveHistoryEntry[], sessions: readonly SolveSession[],
  now: number, since: number | undefined, onlyMeasuredPhases: boolean
): Suspect[] {
  // Apply the existing eligibility rules first: tombstones, other events,
  // practice sessions, invalid attempts and the aggregate's time window.
  const normal = new Set(sessions.filter(s => s.kind === "normal" && s.eventId === "333").map(s => s.id));
  if (!entries.some(entry => !!entry.sessionId && normal.has(entry.sessionId) &&
    Array.isArray(entry.tags) && entry.tags.some(tag => directKind(tag)))) return [];
  return [...coachFullSolveAttempts(entries, sessions, now, since)].flatMap(entry => {
    if (!entry.sessionId || !normal.has(entry.sessionId) || !Array.isArray(entry.tags)) return [];
    const tags = entry.tags.flatMap(id => {
      const kind = directKind(id);
      return kind ? [{ id, kind }] : [];
    });
    return tags.length && (!onlyMeasuredPhases || completePhaseDurations(entry) !== null)
      ? [{ entry, tags }] : [];
  });
}

// Classification depends only on eligible IDs, recorded notation and direct
// tags, not unrelated solves, aggregate totals or object reference identity.
function evidenceKey(suspects: readonly Suspect[]) {
  return JSON.stringify(suspects.map(({ entry, tags }) => [entry.id, entry.input, tags]));
}

async function resolve(suspects: readonly Suspect[]) {
  const kinds = new Set<DirectKind>();
  for (const { tags } of suspects) for (const { kind } of tags) kinds.add(kind);
  const catalogs = new Map(await Promise.all([...kinds].map(async kind => [
    kind, new Map((await loadPracticeCases(kind)).map(item => [item.id, item.algorithm])),
  ] as const)));
  const excluded = new Set<string>();
  for (const { entry, tags } of suspects) {
    if (typeof entry.input !== "string") continue;
    if (tags.some(({ id, kind }) => {
      const algorithm = catalogs.get(kind)?.get(id);
      return algorithm !== undefined && matchesGeneratedPracticeScramble(entry.input, algorithm);
    })) excluded.add(entry.id);
  }
  return excluded;
}

type Resolution = { key: string; state: "ready"; excluded: Set<string> } | { key: string; state: "error" };
export type DirectEvidence =
  | { state: "ready"; entries: readonly SolveHistoryEntry[] }
  | { state: "loading" }
  | { state: "error"; retry: () => void };

/** Verify direct practice evidence only when needed; never display partial
 * aggregates while new classification is pending. An unrelated history refresh
 * does not invalidate already verified identical evidence. Never writes storage. */
export function useResolvedDirectPracticeEntries(
  entries: readonly SolveHistoryEntry[], sessions: readonly SolveSession[],
  now: number, since?: number, onlyMeasuredPhases = false
): DirectEvidence {
  const suspects = useMemo(() => directSuspects(entries, sessions, now, since, onlyMeasuredPhases),
    [entries, sessions, now, since, onlyMeasuredPhases]);
  const key = useMemo(() => evidenceKey(suspects), [suspects]);
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!suspects.length) return;
    let cancelled = false;
    void resolve(suspects).then(
      excluded => { if (!cancelled) setResolution({ key, state: "ready", excluded }); },
      () => { if (!cancelled) setResolution({ key, state: "error" }); }
    );
    return () => { cancelled = true; };
    // The key covers all fields used for classification. Identical keys need
    // neither another catalog request nor a temporary blank aggregate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry]);
  return useMemo<DirectEvidence>(() => {
    if (key === "[]") return { state: "ready", entries };
    if (resolution?.key !== key) return { state: "loading" };
    if (resolution.state === "error") return {
      state: "error", retry: () => { setResolution(null); setRetry(n => n + 1); },
    };
    return { state: "ready", entries: entries.filter(entry => !resolution.excluded.has(entry.id)) };
  }, [entries, key, resolution]);
}
