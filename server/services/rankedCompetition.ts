import { createHash } from "node:crypto";
import { toCentis } from "../../shared/wcaAverage";
import { competitionIntegrityFlags, isBelowHardFloor } from "./competitionIntegrity";
import type { CompetitionPenalty } from "./competition";

/**
 * Proposed 3×3 ranked rules, NOT the existing room leaderboard. This module is
 * server-only and has no API, database writer or current room adapter.
 * A future matchmaker and restricted adjudication service must populate the
 * authoritative ticket and review rows; a browser payload is never evidence.
 */
export const RANKED_RULES = "333-head-to-head-elo-v1";
export const RANKED_ROUND_COUNT = 3;
export const RANKED_INITIAL_ELO = 1500;
export const RANKED_ELO_K = 32;
/** MySQL timestamps currently have second precision. Anything beyond this slack needs review. */
export const RANKED_WALL_TIME_TOLERANCE_MS = 1_000;
/** Provisional anti-farming cap, not a ban or proof of collusion. */
export const RANKED_PAIR_DAILY_LIMIT = 3;

type Timestamp = number | Date;
export type RankedSeason = { id: string; startsAt: Timestamp; endsAt: Timestamp };

/** Future immutable server-issued ticket, separate from a casual room. */
export type RankedMatchTicket = {
  id: string;
  origin: "matchmaker";
  rules: typeof RANKED_RULES;
  seasonId: string;
  roomId: number;
  accountIds: readonly [number, number];
  createdAt: Timestamp;
  finalizedAt: Timestamp | null;
};

type RoomSnapshot = { id: number; eventId: string; format: string; status: string; maxPlayers: number; currentRound: number };
type RoundSnapshot = { id: number; roomId: number; sequence: number; status: string; scramble: string; startedAt: Timestamp; completedAt: Timestamp | null };

/** Shape of stored competition result/selector, not the submit mutation's client input. */
export type RankedResultSnapshot = {
  roundId: number;
  accountId: number;
  elapsedMs: number;
  inspectionMs: number;
  penalty: CompetitionPenalty;
  submittedAt: Timestamp;
  integrityFlags: string;
  multiBlindAttempted?: number | null;
  multiBlindSolved?: number | null;
  multiBlindScore?: number | null;
};

/**
 * Proposed independent staff adjudication of an exact immutable result.
 * Server authorization of the reviewer is a mandatory future integration step.
 * No such evidence exists in today's room or Smart Cube submit pipeline.
 */
export type RankedResultReview = Pick<RankedResultSnapshot, "roundId" | "accountId" | "elapsedMs" | "inspectionMs" | "penalty" | "submittedAt"> & {
  source: "staff-review";
  decision: "accepted" | "rejected";
  reviewerAccountId: number;
  reviewedAt: Timestamp;
};

export type RankedMatchSnapshot = {
  ticket: RankedMatchTicket | null;
  room: RoomSnapshot;
  members: readonly { accountId: number; role: string; removedAt?: Timestamp | null }[];
  rounds: readonly RoundSnapshot[];
  results: readonly RankedResultSnapshot[];
  reviews: readonly RankedResultReview[];
};

export type RankedBlockReason =
  | "not-ranked" | "wrong-season" | "invalid-ticket" | "unfinished"
  | "invalid-room" | "invalid-roster" | "invalid-rounds" | "incomplete-results"
  | "invalid-result" | "integrity-review-required" | "review-required"
  | "review-rejected" | "no-finished-solves";

export type RankedMatchOutcome = {
  id: string;
  seasonId: string;
  roomId: number;
  finalizedAt: number;
  /** End of the last round, not the time a reviewer approves it. */
  playedAt: number;
  /** Fixed order by account ID; score is from accountIds[0]'s perspective. */
  accountIds: readonly [number, number];
  roundWins: readonly [number, number];
  score: 0 | 0.5 | 1;
  /** Detect non-identical replay of the same match; not a signature or authentication proof. */
  fingerprint: string;
};

export type RankedAssessment = { eligible: false; reason: RankedBlockReason } | { eligible: true; match: RankedMatchOutcome };

const positiveId = (value: number): boolean => Number.isSafeInteger(value) && value > 0;
const tag = (value: string): boolean => typeof value === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
const epoch = (value: Timestamp | null): number => value instanceof Date ? value.getTime() : value ?? NaN;
const validEpoch = (value: number): boolean => Number.isSafeInteger(value) && value >= 0 && value <= 8_640_000_000_000_000;
const block = (reason: RankedBlockReason): RankedAssessment => ({ eligible: false, reason });
const normalizeScramble = (scramble: string) => scramble.trim().replace(/\s+/g, " ");
const validScramble = (scramble: string) => /^(?:[URFDLB](?:2|')?)(?: [URFDLB](?:2|')?)*$/.test(normalizeScramble(scramble));
const keyFor = (result: Pick<RankedResultSnapshot, "roundId" | "accountId">): string => `${result.roundId}:${result.accountId}`;

function validatedSeason(season: RankedSeason): { start: number; end: number } {
  const start = epoch(season.startsAt), end = epoch(season.endsAt);
  if (!tag(season.id) || !validEpoch(start) || !validEpoch(end) || end <= start) throw new RangeError("Invalid ranked season");
  return { start, end };
}

function effectiveCentis(result: RankedResultSnapshot): number | null {
  return result.penalty === "DNF" ? null : toCentis(result.elapsedMs + (result.penalty === "+2" ? 2_000 : 0));
}

/** Compare each of the three common scrambles; ties award neither player a round. */
function roundWinner(left: RankedResultSnapshot, right: RankedResultSnapshot): 0 | 1 | null {
  const l = effectiveCentis(left), r = effectiveCentis(right);
  if (l === r) return null;
  if (l === null) return 1;
  if (r === null) return 0;
  return l < r ? 0 : 1;
}

/** Strict fail-closed eligibility, using only authoritative server-side snapshots. */
export function assessRankedMatch(snapshot: RankedMatchSnapshot, season: RankedSeason): RankedAssessment {
  const { start, end } = validatedSeason(season);
  const { ticket, room, members, rounds, results, reviews } = snapshot;
  if (!ticket || ticket.origin !== "matchmaker" || ticket.rules !== RANKED_RULES) return block("not-ranked");
  if (ticket.seasonId !== season.id) return block("wrong-season");
  const created = epoch(ticket.createdAt), finalized = epoch(ticket.finalizedAt);
  if (!tag(ticket.id) || !positiveId(ticket.roomId) || ticket.accountIds.length !== 2 || !ticket.accountIds.every(positiveId)
    || ticket.accountIds[0] === ticket.accountIds[1] || !validEpoch(created) || created < start || created >= end) return block("invalid-ticket");
  if (ticket.finalizedAt === null || room.status !== "finished") return block("unfinished");
  if (!validEpoch(finalized) || finalized < created || finalized >= end) return block("invalid-ticket");
  if (room.id !== ticket.roomId || room.eventId !== "333" || room.format !== "best_of_3" || room.maxPlayers !== 2 || room.currentRound !== RANKED_ROUND_COUNT) return block("invalid-room");

  const accountIds = [...ticket.accountIds].sort((a, b) => a - b) as [number, number];
  const participants = members.filter(member => member.role === "player");
  if (participants.length !== 2 || participants.some(member => member.removedAt != null) ||
    !accountIds.every(id => participants.filter(member => member.accountId === id).length === 1)) return block("invalid-roster");

  if (rounds.length !== RANKED_ROUND_COUNT || new Set(rounds.map(round => round.id)).size !== RANKED_ROUND_COUNT
    || new Set(rounds.map(round => normalizeScramble(round.scramble))).size !== RANKED_ROUND_COUNT) return block("invalid-rounds");
  const orderedRounds = [...rounds].sort((a, b) => a.sequence - b.sequence);
  let previousEnd = created;
  for (const [index, round] of orderedRounds.entries()) {
    const from = epoch(round.startedAt), to = epoch(round.completedAt);
    if (!positiveId(round.id) || round.roomId !== ticket.roomId || round.sequence !== index + 1 || round.status !== "finished" ||
      !validScramble(round.scramble) || round.completedAt === null || !validEpoch(from) || !validEpoch(to) || from < previousEnd || to < from || to > finalized) return block("invalid-rounds");
    previousEnd = to;
  }

  if (results.length !== RANKED_ROUND_COUNT * 2) return block("incomplete-results");
  const byResult = new Map<string, RankedResultSnapshot>();
  for (const result of results) {
    const round = orderedRounds.find(item => item.id === result.roundId);
    const key = keyFor(result);
    if (!round || !accountIds.includes(result.accountId) || byResult.has(key)) return block("incomplete-results");
    byResult.set(key, result);
  }
  // Check the complete key set first, so input order cannot change a rejection reason.
  for (const result of byResult.values()) {
    const round = orderedRounds.find(item => item.id === result.roundId)!;
    const submittedAt = epoch(result.submittedAt);
    if (!Number.isSafeInteger(result.elapsedMs) || result.elapsedMs < 250 || result.elapsedMs > 3_600_000 ||
      !Number.isSafeInteger(result.inspectionMs) || result.inspectionMs < 0 || result.inspectionMs > 60_000 ||
      !["none", "+2", "DNF"].includes(result.penalty) || !validEpoch(submittedAt) ||
      submittedAt < epoch(round.startedAt) || submittedAt > epoch(round.completedAt) ||
      (result.penalty !== "DNF" && isBelowHardFloor("333", result.elapsedMs)) ||
      (result.inspectionMs > 17_000 && result.penalty !== "DNF") ||
      (result.inspectionMs > 15_000 && result.penalty === "none") ||
      result.multiBlindAttempted != null || result.multiBlindSolved != null || result.multiBlindScore != null) return block("invalid-result");
  }

  // Unknown flag values are not proof of innocence. Recompute the known checks
  // from stored times and hold any flagged match until a future resolution workflow exists.
  const previous = new Map<number, number[]>();
  const canonicalResults: RankedResultSnapshot[] = [];
  const roundWins: [number, number] = [0, 0];
  let finishedSolves = 0;
  for (const round of orderedRounds) {
    const pair = accountIds.map(accountId => byResult.get(`${round.id}:${accountId}`));
    if (!pair[0] || !pair[1]) return block("incomplete-results");
    // D5 commits the second submission and round closure atomically at the
    // same server timestamp. A delayed/altered closure must not manufacture
    // another played UTC day (and therefore a new pair rating allowance).
    if (epoch(round.completedAt) !== Math.max(epoch(pair[0].submittedAt), epoch(pair[1].submittedAt)))
      return block("invalid-rounds");
    for (const result of [pair[0], pair[1]]) {
      const earlier = previous.get(result.accountId) ?? [];
      if (result.integrityFlags !== "" || result.elapsedMs + result.inspectionMs > epoch(result.submittedAt) - epoch(round.startedAt) + RANKED_WALL_TIME_TOLERANCE_MS || competitionIntegrityFlags({
        eventId: "333", elapsedMs: result.elapsedMs, inspectionMs: result.inspectionMs,
        roundStartedAt: round.startedAt, now: epoch(result.submittedAt), previousElapsedMs: earlier,
      }).length) return block("integrity-review-required");
      previous.set(result.accountId, [...earlier, result.elapsedMs]);
      canonicalResults.push(result);
      if (result.penalty !== "DNF") finishedSolves += 1;
    }
    const winner = roundWinner(pair[0], pair[1]);
    if (winner !== null) roundWins[winner] += 1;
  }

  // A clean flag list does not prove a physical cube was solved. Require a
  // separate authorized review bound to each exact result (the future DB
  // adapter must obtain these rows itself, never accept them from players).
  if (reviews.length !== canonicalResults.length) return block("review-required");
  const byReview = new Map<string, RankedResultReview>();
  for (const review of reviews) {
    const key = keyFor(review);
    const result = byResult.get(key);
    const reviewedAt = epoch(review.reviewedAt);
    if (!result || byReview.has(key) || review.source !== "staff-review" || !positiveId(review.reviewerAccountId) ||
      accountIds.includes(review.reviewerAccountId) || !validEpoch(reviewedAt) ||
      reviewedAt < epoch(result.submittedAt) || reviewedAt > finalized ||
      review.elapsedMs !== result.elapsedMs || review.inspectionMs !== result.inspectionMs ||
      review.penalty !== result.penalty || epoch(review.submittedAt) !== epoch(result.submittedAt)) return block("review-required");
    byReview.set(key, review);
  }
  if (reviews.some(review => review.decision !== "accepted" && review.decision !== "rejected")) return block("review-required");
  if (reviews.some(review => review.decision === "rejected")) return block("review-rejected");
  if (finishedSolves === 0) return block("no-finished-solves");
  const score = roundWins[0] === roundWins[1] ? 0.5 : roundWins[0] > roundWins[1] ? 1 : 0;
  const fingerprint = createHash("sha256").update(JSON.stringify([
    RANKED_RULES, ticket.id, season.id, room.id, accountIds, created, finalized,
    orderedRounds.map(round => [round.id, round.sequence, normalizeScramble(round.scramble), epoch(round.startedAt), epoch(round.completedAt)]),
    canonicalResults.map(result => {
      const review = byReview.get(keyFor(result))!;
      return [result.roundId, result.accountId, result.elapsedMs, result.inspectionMs, result.penalty,
        epoch(result.submittedAt), review.reviewerAccountId, epoch(review.reviewedAt)];
    }),
  ])).digest("hex");
  return { eligible: true, match: { id: ticket.id, seasonId: season.id, roomId: room.id, finalizedAt: finalized, playedAt: previousEnd, accountIds, roundWins, score, fingerprint } };
}

/** Equal K and one symmetric integer delta keep points zero-sum, with no floor clipping. */
export function rankedEloChange(left: number, right: number, score: 0 | 0.5 | 1) {
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right) || ![0, 0.5, 1].includes(score)) throw new RangeError("Invalid Elo input");
  const expected = 1 / (1 + 10 ** ((right - left) / 400));
  const raw = RANKED_ELO_K * (score - expected);
  const delta = Math.sign(raw) * Math.round(Math.abs(raw)) || 0;
  if (!Number.isSafeInteger(left + delta) || !Number.isSafeInteger(right - delta)) throw new RangeError("Elo overflow");
  return { left: left + delta, right: right - delta, delta, expected };
}

type RatingRow = { accountId: number; rating: number; ratedMatches: number };
type RatedMatch = { matchId: string; accountIds: readonly [number, number]; score: 0 | 0.5 | 1; before: readonly [number, number]; after: readonly [number, number]; delta: number };
type UnratedReason = RankedBlockReason | "conflicting-match" | "reused-room" | "pair-limit";

/**
 * Deterministic season rebuild from immutable snapshots; do NOT execute this
 * over historical casual rooms or on each HTTP request. Future incremental
 * persistence still needs a transaction/unique match ledger and replay tests.
 */
export function projectRankedSeason(season: RankedSeason, snapshots: readonly RankedMatchSnapshot[]) {
  validatedSeason(season);
  const groups = new Map<string, RankedAssessment[]>();
  // Count authoritative room claims before assessment. A second ticket is
  // conflicting even when its review is incomplete or it is not yet eligible.
  const roomClaims = new Map<number, Set<string>>();
  const unrated: { matchId: string | null; reason: UnratedReason }[] = [];
  for (const snapshot of snapshots) {
    const ticket = snapshot.ticket;
    if (ticket?.origin === "matchmaker" && ticket.rules === RANKED_RULES &&
      ticket.seasonId === season.id && tag(ticket.id) && positiveId(ticket.roomId)) {
      const claims = roomClaims.get(ticket.roomId) ?? new Set<string>();
      claims.add(ticket.id);
      roomClaims.set(ticket.roomId, claims);
    }
    const assessment = assessRankedMatch(snapshot, season);
    const id = snapshot.ticket?.id;
    if (!id) {
      unrated.push({ matchId: null, reason: "not-ranked" });
      continue;
    }
    groups.set(id, [...(groups.get(id) ?? []), assessment]);
  }

  const candidates: RankedMatchOutcome[] = [];
  for (const [id, assessments] of groups) {
    const first = assessments[0];
    if (assessments.some(item => item.eligible !== first.eligible || (item.eligible && first.eligible && item.match.fingerprint !== first.match.fingerprint) ||
      (!item.eligible && !first.eligible && item.reason !== first.reason))) {
      unrated.push({ matchId: id, reason: "conflicting-match" });
    } else if (first.eligible) candidates.push(first.match);
    else unrated.push({ matchId: id, reason: first.reason });
  }

  const ratings = new Map<number, RatingRow>();
  const rated: RatedMatch[] = [];
  const pairCounts = new Map<string, number>();
  // Use an ordinal ID tie-break, independent of locale or input order.
  candidates.sort((a, b) => a.finalizedAt - b.finalizedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const match of candidates) {
    if (roomClaims.get(match.roomId)?.size !== 1) {
      unrated.push({ matchId: match.id, reason: "reused-room" });
      continue;
    }
    const [a, b] = match.accountIds;
    const pairKey = `${a}:${b}:${Math.floor(match.playedAt / 86_400_000)}`;
    const count = pairCounts.get(pairKey) ?? 0;
    if (count >= RANKED_PAIR_DAILY_LIMIT) {
      unrated.push({ matchId: match.id, reason: "pair-limit" });
      continue;
    }
    const left = ratings.get(a) ?? { accountId: a, rating: RANKED_INITIAL_ELO, ratedMatches: 0 };
    const right = ratings.get(b) ?? { accountId: b, rating: RANKED_INITIAL_ELO, ratedMatches: 0 };
    const next = rankedEloChange(left.rating, right.rating, match.score);
    rated.push({ matchId: match.id, accountIds: match.accountIds, score: match.score, before: [left.rating, right.rating], after: [next.left, next.right], delta: next.delta });
    ratings.set(a, { ...left, rating: next.left, ratedMatches: left.ratedMatches + 1 });
    ratings.set(b, { ...right, rating: next.right, ratedMatches: right.ratedMatches + 1 });
    pairCounts.set(pairKey, count + 1);
  }
  unrated.sort((a, b) => {
    const left = a.matchId ?? "", right = b.matchId ?? "";
    return left < right ? -1 : left > right ? 1 : a.reason < b.reason ? -1 : a.reason > b.reason ? 1 : 0;
  });
  return { ratings: [...ratings.values()].sort((a, b) => a.accountId - b.accountId), rated, unrated };
}
