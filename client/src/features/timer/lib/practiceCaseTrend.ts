import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { toCentis } from "@shared/wcaAverage";
import { drawPractice, type PracticeCase, type PracticeKind } from "./practiceScrambles";

export const PRACTICE_TREND_DAYS = 7;
export const PRACTICE_TREND_MIN_VALID = 5;
const PERIOD_MS = PRACTICE_TREND_DAYS * 86_400_000;
export type TrendEvent = "333" | "333oh";
export const TREND_SOURCES = ["manual", "bluetooth", "smartcube"] as const;
export type TrendSource = (typeof TREND_SOURCES)[number];

export type PracticeObservation = {
  caseId: string;
  kind: PracticeKind;
  eventId: TrendEvent;
  source: TrendSource;
  createdAt: number;
  scramble: string;
  timeMs: number | null;
  penalty: SolveHistoryEntry["penalty"];
};
export type TrendScope = Pick<PracticeObservation, "caseId" | "kind" | "eventId" | "source">;

// Prefix only discovers a candidate. A trend requires the exact current
// catalog row and its generated scramble, not merely an editable tag.
function familyOfTag(tag: string): PracticeKind | null {
  if (/^F2L-/.test(tag)) return "f2l";
  if (/^OLL-/.test(tag)) return "oll";
  if (/^PLL-/.test(tag)) return "pll";
  if (/^COLL-/.test(tag)) return "coll";
  if (/^OLLCP-/.test(tag)) return "ollcp";
  if (/^ZBLL[A-Z]+-/.test(tag)) return "zbll";
  if (/^1LLL-/.test(tag)) return "1lll";
  return null;
}
/** Count case-like tags conservatively so a second malformed or edited case
 * tag cannot make an ambiguous attempt appear to be uniquely identified. */
const CASE_PREFIX = /^(?:F2L|OLL|PLL|COLL|OLLCP|ZBLL[A-Z]*|1LLL)-/i;
const normalizeScramble = (s: string) => s.trim().split(/\s+/).join(" ");

export function collectPracticeObservations(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  now = Date.now(),
): PracticeObservation[] {
  if (!Number.isFinite(now)) return [];
  const known = new Map(sessions.map(session => [session.id, session]));
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const observations: PracticeObservation[] = [];
  for (const entry of entries) {
    if (typeof entry.id !== "string" || !entry.id || deleted.has(entry.id) || seen.has(entry.id) ||
      !Number.isFinite(entry.createdAt) || entry.createdAt < now - 2 * PERIOD_MS || entry.createdAt > now ||
      (entry.eventId !== "333" && entry.eventId !== "333oh") ||
      (entry.source !== "manual" && entry.source !== "bluetooth" && entry.source !== "smartcube") ||
      !entry.sessionId || entry.inputKind !== "scramble" || typeof entry.input !== "string" || !entry.input.trim() || entry.input.length > 2000 ||
      !Array.isArray(entry.tags) ||
      entry.fmc || entry.multiBlind || !Number.isFinite(entry.elapsedMs) ||
      entry.elapsedMs > Number.MAX_SAFE_INTEGER / 8 ||
      !(entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) ||
      (entry.penalty !== "none" && entry.penalty !== "+2" && entry.penalty !== "DNF")) continue;
    // Known historical practice metadata (including tombstones) establishes the
    // original scoped lane. Unknown/unassigned prefixes and normal sessions
    // are not sufficient, even if someone added a case tag.
    const session = known.get(entry.sessionId);
    if (!session || session.kind !== "practice" || session.eventId !== entry.eventId) continue;
    const caseTags = entry.tags.filter(tag => CASE_PREFIX.test(tag));
    if (caseTags.length !== 1 || !/^[A-Za-z0-9-]{1,40}$/.test(caseTags[0])) continue;
    const caseId = caseTags[0];
    const kind = familyOfTag(caseId);
    if (!kind) continue;
    const adjusted = effectiveTime(entry);
    seen.add(entry.id);
    observations.push({
      caseId, kind, eventId: entry.eventId, source: entry.source, createdAt: entry.createdAt,
      scramble: normalizeScramble(entry.input),
      timeMs: adjusted === null ? null : toCentis(adjusted) * 10,
      penalty: entry.penalty,
    });
  }
  return observations.sort((a, b) => b.createdAt - a.createdAt);
}

export type PracticeCaseChoice = Pick<PracticeObservation, "caseId" | "kind">;
export function observedPracticeCases(observations: readonly PracticeObservation[], eventId: TrendEvent, source: TrendSource): PracticeCaseChoice[] {
  const seen = new Set<string>();
  const result: PracticeCaseChoice[] = [];
  for (const item of observations) {
    if (item.eventId !== eventId || item.source !== source || seen.has(item.caseId)) continue;
    seen.add(item.caseId);
    result.push({ caseId: item.caseId, kind: item.kind });
  }
  return result;
}

export type PracticeTrendPeriod = {
  attempts: number;
  valid: number;
  dnf: number;
  plusTwo: number;
  medianMs: number | null;
};
export type PracticeTrend = {
  current: PracticeTrendPeriod;
  previous: PracticeTrendPeriod;
  rejectedScrambles: number;
  deltaMs: number | null;
};

function summarize(rows: readonly PracticeObservation[]): PracticeTrendPeriod {
  const times = rows.map(row => row.timeMs).filter((ms): ms is number => ms !== null).sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  return {
    attempts: rows.length, valid: times.length, dnf: rows.length - times.length,
    plusTwo: rows.filter(row => row.penalty === "+2").length,
    medianMs: times.length < PRACTICE_TREND_MIN_VALID ? null
      : times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2,
  };
}

/**
 * Compare the same recorded case, event and timing source in two rolling 7-day
 * windows. The scramble must match one of the exact strings the existing
 * generator emits (the current intended algorithm, with its four AUFs). An
 * edited tag alone is not evidence of that setup, nor proof of actual moves.
 */
export function practiceCaseTrend(
  observations: readonly PracticeObservation[],
  scope: TrendScope,
  candidate: PracticeCase,
  now = Date.now(),
): PracticeTrend | null {
  if (!Number.isFinite(now) || candidate.id !== scope.caseId || familyOfTag(candidate.id) !== scope.kind || !candidate.algorithm.trim()) return null;
  const allowed = new Set<string>();
  try {
    for (let auf = 0; auf < 4; auf += 1) {
      const draw = drawPractice(scope.kind, [candidate], { random: () => (auf + 0.5) / 4 });
      allowed.add(normalizeScramble(draw.scramble));
    }
  } catch {
    return null;
  }
  const currentRows: PracticeObservation[] = [];
  const previousRows: PracticeObservation[] = [];
  let rejectedScrambles = 0;
  for (const item of observations) {
    if (item.caseId !== scope.caseId || item.kind !== scope.kind ||
      item.eventId !== scope.eventId || item.source !== scope.source ||
      item.createdAt < now - 2 * PERIOD_MS || item.createdAt > now) continue;
    if (!allowed.has(item.scramble)) {
      rejectedScrambles += 1;
      continue;
    }
    (item.createdAt >= now - PERIOD_MS ? currentRows : previousRows).push(item);
  }
  const current = summarize(currentRows), previous = summarize(previousRows);
  return {
    current, previous, rejectedScrambles,
    deltaMs: current.medianMs !== null && previous.medianMs !== null ? current.medianMs - previous.medianMs : null,
  };
}
