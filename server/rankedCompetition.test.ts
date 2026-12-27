import { describe, expect, it } from "vitest";
import {
  assessRankedMatch, projectRankedSeason, rankedEloChange,
  RANKED_INITIAL_ELO, RANKED_PAIR_DAILY_LIMIT, RANKED_RULES,
  type RankedMatchSnapshot, type RankedResultSnapshot, type RankedResultReview, type RankedSeason,
} from "./services/rankedCompetition";

const DAY = 86_400_000;
const START = Date.UTC(2026, 0, 1);
const season: RankedSeason = { id: "season-1", startsAt: new Date(START), endsAt: new Date(START + 30 * DAY) };

function review(result: RankedResultSnapshot, finalizedAt: number): RankedResultReview {
  return { roundId: result.roundId, accountId: result.accountId, elapsedMs: result.elapsedMs, inspectionMs: result.inspectionMs,
    penalty: result.penalty, submittedAt: result.submittedAt, source: "staff-review", decision: "accepted", reviewerAccountId: 99, reviewedAt: finalizedAt };
}

/** Fixtures mirror stored round/result fields, with deliberate future server-only ticket/adjudication rows. */
function fixture(id = 1, accountIds: readonly [number, number] = [10, 20], offsetMs = id * 300_000): RankedMatchSnapshot {
  const created = START + offsetMs;
  const finalized = created + 240_000;
  const rounds = ["R U F", "D2 B R'", "F2 U' L"].map((scramble, index) => ({
    id: id * 10 + index + 1, roomId: id, sequence: index + 1, status: "finished", scramble,
    startedAt: new Date(created + index * 32_000), completedAt: new Date(created + index * 32_000 + 31_000),
  }));
  const times = [[10_000, 12_000], [15_000, 13_000], [11_000, 14_000]];
  const results = rounds.flatMap((round, index) => accountIds.map((accountId, player): RankedResultSnapshot => ({
    roundId: round.id, accountId, elapsedMs: times[index][player], inspectionMs: 5_000, penalty: "none",
    submittedAt: new Date(round.startedAt.getTime() + 30_000 + player * 1_000),
    integrityFlags: "", multiBlindAttempted: null, multiBlindSolved: null, multiBlindScore: null,
  })));
  return {
    ticket: { id: `match-${id}`, origin: "matchmaker", rules: RANKED_RULES, seasonId: season.id, roomId: id, accountIds, createdAt: created, finalizedAt: finalized },
    room: { id, eventId: "333", format: "best_of_3", status: "finished", maxPlayers: 2, currentRound: 3 },
    members: accountIds.map(accountId => ({ accountId, role: "player" })).concat([{ accountId: 88, role: "spectator" }]),
    rounds, results, reviews: results.map(result => review(result, finalized)),
  };
}

function withResults(snapshot: RankedMatchSnapshot, results: RankedResultSnapshot[]): RankedMatchSnapshot {
  return { ...snapshot, results, reviews: results.map(result => review(result, Number(snapshot.ticket!.finalizedAt))) };
}

describe("ranked 333 server-only eligibility", () => {
  it("rates a complete independent-adjudicated match, by common-round wins not best single", () => {
    expect(assessRankedMatch(fixture(), season)).toMatchObject({ eligible: true, match: {
      id: "match-1", accountIds: [10, 20], roundWins: [2, 1], score: 1,
    } });
    // Left has fastest single but loses two rounds: no accidental use of casual Best of 3.
    const base = fixture();
    const times = [7_000, 12_000, 17_000, 13_000, 18_000, 14_000];
    expect(assessRankedMatch(withResults(base, base.results.map((result, i) => ({ ...result, elapsedMs: times[i] }))), season))
      .toMatchObject({ eligible: true, match: { roundWins: [1, 2], score: 0 } });
  });

  it("never turns existing casual rooms or clean client-reported times into verified ratings", () => {
    const base = fixture();
    expect(assessRankedMatch({ ...base, ticket: null }, season)).toEqual({ eligible: false, reason: "not-ranked" });
    expect(assessRankedMatch({ ...base, reviews: [] }, season)).toEqual({ eligible: false, reason: "review-required" });
    expect(projectRankedSeason(season, [{ ...base, ticket: null }, { ...base, reviews: [] }]).ratings).toEqual([]);
  });

  it("applies +2, truncates to centiseconds, handles a DNF, and treats tied rounds fairly", () => {
    const base = fixture();
    const results = base.results.map((result, i): RankedResultSnapshot => {
      if (i === 0) return { ...result, penalty: "+2", elapsedMs: 10_004 };
      if (i === 1) return { ...result, elapsedMs: 12_009 };
      if (i === 2) return { ...result, penalty: "DNF" };
      return result;
    });
    expect(assessRankedMatch(withResults(base, results), season)).toMatchObject({ eligible: true, match: { roundWins: [1, 1], score: 0.5 } });
    const allDnf = withResults(base, base.results.map(result => ({ ...result, penalty: "DNF" })));
    expect(assessRankedMatch(allDnf, season)).toEqual({ eligible: false, reason: "no-finished-solves" });
  });

  it("blocks early finish, missing, duplicate, non-roster and late submissions without awarding forfeit or rating", () => {
    const base = fixture();
    expect(assessRankedMatch({ ...base, room: { ...base.room, status: "active" } }, season)).toMatchObject({ eligible: false, reason: "unfinished" });
    expect(assessRankedMatch({ ...base, room: { ...base.room, currentRound: 2 } }, season)).toMatchObject({ eligible: false, reason: "invalid-room" });
    expect(assessRankedMatch({ ...base, results: base.results.slice(0, -1) }, season)).toMatchObject({ eligible: false, reason: "incomplete-results" });
    expect(assessRankedMatch({ ...base, results: [...base.results.slice(1), base.results[1]] }, season)).toMatchObject({ eligible: false, reason: "incomplete-results" });
    expect(assessRankedMatch({ ...base, results: [{ ...base.results[0], accountId: 88 }, ...base.results.slice(1)] }, season)).toMatchObject({ eligible: false, reason: "incomplete-results" });
    expect(assessRankedMatch({ ...base, results: [{ ...base.results[0], submittedAt: new Date(Number(base.rounds[0].completedAt) + 1_000) }, ...base.results.slice(1)] }, season)).toMatchObject({ eligible: false, reason: "invalid-result" });
    expect(assessRankedMatch({ ...base, members: [...base.members, { accountId: 33, role: "player" }] }, season)).toMatchObject({ eligible: false, reason: "invalid-roster" });
  });

  it("treats the season as a half-open UTC window and never infers a finalized ticket", () => {
    const atStart = fixture(1, [10, 20], 0);
    expect(assessRankedMatch(atStart, season).eligible).toBe(true);
    expect(assessRankedMatch({ ...atStart, ticket: { ...atStart.ticket!, finalizedAt: null } }, season))
      .toMatchObject({ eligible: false, reason: "unfinished" });
    expect(assessRankedMatch({ ...atStart, ticket: { ...atStart.ticket!, createdAt: START - 1 } }, season))
      .toMatchObject({ eligible: false, reason: "invalid-ticket" });
    const last = fixture(2, [10, 20], 30 * DAY - 240_001);
    expect(assessRankedMatch(last, season).eligible).toBe(true);
    const crossing = fixture(2, [10, 20], 30 * DAY - 240_000);
    expect(assessRankedMatch(crossing, season)).toMatchObject({ eligible: false, reason: "invalid-ticket" });
  });

  it("checks chronology, scramble distinctness and ticket roster against real room fields", () => {
    const base = fixture();
    expect(assessRankedMatch({ ...base, rounds: [{ ...base.rounds[0], status: "active" }, ...base.rounds.slice(1)] }, season)).toMatchObject({ eligible: false, reason: "invalid-rounds" });
    expect(assessRankedMatch({ ...base, rounds: [base.rounds[0], { ...base.rounds[1], scramble: base.rounds[0].scramble + " " }, base.rounds[2]] }, season)).toMatchObject({ eligible: false, reason: "invalid-rounds" });
    expect(assessRankedMatch({ ...base, rounds: [{ ...base.rounds[0], scramble: "not a scramble" }, ...base.rounds.slice(1)] }, season)).toMatchObject({ eligible: false, reason: "invalid-rounds" });
    expect(assessRankedMatch({ ...base, ticket: { ...base.ticket!, accountIds: [10, 10] } }, season)).toMatchObject({ eligible: false, reason: "invalid-ticket" });
    expect(assessRankedMatch(base, { ...season, id: "another" })).toMatchObject({ eligible: false, reason: "wrong-season" });
    expect(assessRankedMatch({ ...base, ticket: { ...base.ticket!, finalizedAt: Number(season.endsAt) } }, season)).toMatchObject({ eligible: false, reason: "invalid-ticket" });
  });

  it("fails closed on flags, even unknown ones, implausible wall time, hard floor and underreported penalties", () => {
    const base = fixture();
    const patch = (change: Partial<RankedResultSnapshot>) => withResults(base, [{ ...base.results[0], ...change }, ...base.results.slice(1)]);
    for (const integrityFlags of ["too_fast", "repeated_time", "future-flag"]) {
      expect(assessRankedMatch(patch({ integrityFlags }), season)).toEqual({ eligible: false, reason: "integrity-review-required" });
    }
    expect(assessRankedMatch(patch({ elapsedMs: 60_000 }), season)).toMatchObject({ eligible: false, reason: "integrity-review-required" });
    expect(assessRankedMatch(patch({ elapsedMs: 26_100 }), season)).toMatchObject({ eligible: false, reason: "integrity-review-required" });
    expect(assessRankedMatch(patch({ elapsedMs: 900 }), season)).toMatchObject({ eligible: false, reason: "invalid-result" });
    expect(assessRankedMatch(patch({ elapsedMs: 1_200 }), season)).toMatchObject({ eligible: false, reason: "integrity-review-required" });
    expect(assessRankedMatch(patch({ elapsedMs: NaN }), season)).toMatchObject({ eligible: false, reason: "invalid-result" });
    expect(assessRankedMatch(patch({ inspectionMs: 15_001 }), season)).toMatchObject({ eligible: false, reason: "invalid-result" });
    expect(assessRankedMatch(patch({ inspectionMs: 17_001, penalty: "+2" }), season)).toMatchObject({ eligible: false, reason: "invalid-result" });
  });

  it("requires distinct independent review of exactly the stored result, not participant self-approval", () => {
    const base = fixture();
    const change = (patch: Partial<RankedResultReview>) => ({
      ...base, reviews: [{ ...base.reviews[0], ...patch }, ...base.reviews.slice(1)],
    });
    expect(assessRankedMatch(change({ reviewerAccountId: 10 }), season)).toMatchObject({ eligible: false, reason: "review-required" });
    expect(assessRankedMatch(change({ elapsedMs: base.results[0].elapsedMs + 1000 }), season)).toMatchObject({ eligible: false, reason: "review-required" });
    expect(assessRankedMatch(change({ decision: "rejected" }), season)).toMatchObject({ eligible: false, reason: "review-rejected" });
    expect(assessRankedMatch({ ...base, reviews: [...base.reviews.slice(1), base.reviews[1]] }, season)).toMatchObject({ eligible: false, reason: "review-required" });
  });
});

describe("deterministic, zero-sum season Elo projection", () => {
  it("uses simultaneous symmetric changes, including ties and upsets", () => {
    expect(rankedEloChange(1500, 1500, 1)).toMatchObject({ left: 1516, right: 1484, delta: 16, expected: 0.5 });
    expect(rankedEloChange(1500, 1500, 0.5)).toMatchObject({ left: 1500, right: 1500, delta: 0 });
    const upset = rankedEloChange(1100, 1900, 1);
    expect(upset.delta).toBeGreaterThan(16);
    expect(upset.left + upset.right).toBe(3000);
    expect(rankedEloChange(1900, 1100, 0)).toMatchObject({ left: upset.right, right: upset.left, delta: -upset.delta });
  });

  it("deduplicates same match across replay/order of rows and calculates later matches from the new rating", () => {
    const first = fixture(), second = fixture(2);
    const shuffled = { ...first, rounds: [...first.rounds].reverse(), results: [...first.results].reverse(), reviews: [...first.reviews].reverse() };
    const one = projectRankedSeason(season, [first, second]);
    expect(projectRankedSeason(season, [second, shuffled, first])).toEqual(one);
    expect(one.rated).toHaveLength(2);
    expect(one.rated[1].before).toEqual([1516, 1484]);
    expect(one.ratings.reduce((sum, row) => sum + row.rating, 0)).toBe(RANKED_INITIAL_ELO * 2);
  });

  it("breaks simultaneous finalization ties by ordinal ticket ID for a shared player", () => {
    const first = fixture(2, [10, 20]);
    const second = fixture(10, [10, 30]);
    const settled = START + DAY;
    const atSameTime = (entry: RankedMatchSnapshot) => ({
      ...entry, ticket: { ...entry.ticket!, finalizedAt: settled },
      reviews: entry.results.map(result => review(result, settled)),
    });
    const result = projectRankedSeason(season, [atSameTime(first), atSameTime(second)]);
    expect(result.rated.map(match => match.matchId)).toEqual(["match-10", "match-2"]);
    expect(result.rated[1].before).toEqual([1516, 1500]);
    expect(projectRankedSeason(season, [atSameTime(second), atSameTime(first), atSameTime(first)])).toEqual(result);
  });

  it("keeps rejection diagnostics stable when invalid rows arrive in a different order", () => {
    const base = fixture();
    const invalid = { ...base, results: [{ ...base.results[0], elapsedMs: -1 }, base.results[1], base.results[1], ...base.results.slice(3)] };
    expect(projectRankedSeason(season, [invalid])).toEqual(projectRankedSeason(season, [{ ...invalid, results: [...invalid.results].reverse() }]));
    const reviews = [{ ...base.reviews[0], decision: "rejected" as const }, { ...base.reviews[1], reviewerAccountId: 10 }, ...base.reviews.slice(2)];
    expect(projectRankedSeason(season, [{ ...base, reviews }])).toEqual(projectRankedSeason(season, [{ ...base, reviews: [...reviews].reverse() }]));
  });

  it("fails closed on conflicting duplicate tickets and different tickets reusing one room", () => {
    const base = fixture();
    const conflict = { ...base, ticket: { ...base.ticket!, finalizedAt: Number(base.ticket!.finalizedAt) + 1_000 } };
    const duplicate = { ...base, ticket: { ...base.ticket!, id: "other-ticket" } };
    expect(projectRankedSeason(season, [base, conflict]).unrated).toEqual([{ matchId: "match-1", reason: "conflicting-match" }]);
    const both = projectRankedSeason(season, [base, duplicate]);
    expect(both.rated).toEqual([]);
    expect(both.unrated).toEqual([{ matchId: "match-1", reason: "reused-room" }, { matchId: "other-ticket", reason: "reused-room" }]);
  });

  it("rejects a reused room even before the other authoritative ticket is eligible", () => {
    const complete = fixture();
    const pending = { ...complete, ticket: { ...complete.ticket!, id: "pending-ticket", finalizedAt: null }, reviews: [] };
    const result = projectRankedSeason(season, [complete, pending]);
    expect(result.rated).toEqual([]);
    expect(result.ratings).toEqual([]);
    expect(result.unrated).toEqual([{ matchId: "match-1", reason: "reused-room" }, { matchId: "pending-ticket", reason: "unfinished" }]);
    expect(projectRankedSeason(season, [pending, complete, pending])).toEqual(result);
    // Exact replay of the same authoritative ticket is not another room claim.
    expect(projectRankedSeason(season, [complete, complete]).rated).toHaveLength(1);
    // Claims outside the current season do not steal the season's room.
    const wrongSeason = { ...pending, ticket: { ...pending.ticket, seasonId: "different-season" } };
    expect(projectRankedSeason(season, [complete, wrongSeason]).rated).toHaveLength(1);
  });

  it("limits rating farming by the same unordered pair per UTC day, not by spectator or rematch code", () => {
    const entries = Array.from({ length: RANKED_PAIR_DAILY_LIMIT + 1 }, (_, index) => fixture(index + 1, index % 2 ? [20, 10] : [10, 20]));
    entries.push(fixture(8, [10, 20], DAY + 300_000), fixture(9, [10, 30]));
    const projection = projectRankedSeason(season, entries.reverse());
    expect(projection.rated).toHaveLength(RANKED_PAIR_DAILY_LIMIT + 2);
    expect(projection.unrated).toEqual([{ matchId: `match-${RANKED_PAIR_DAILY_LIMIT + 1}`, reason: "pair-limit" }]);
    expect(projection.ratings.reduce((sum, row) => sum + row.rating, 0)).toBe(RANKED_INITIAL_ELO * 3);
  });

  it("uses the actual played UTC day for pair-limit even when review approval is batched later", () => {
    const entries = Array.from({ length: RANKED_PAIR_DAILY_LIMIT }, (_, index) => fixture(index + 1));
    const tomorrow = fixture(8, [10, 20], DAY + 300_000);
    const batchTime = START + 2 * DAY;
    const approved = [...entries, tomorrow].map(entry => ({
      ...entry, ticket: { ...entry.ticket!, finalizedAt: batchTime },
      reviews: entry.results.map(result => review(result, batchTime)),
    }));
    expect(projectRankedSeason(season, approved).rated).toHaveLength(RANKED_PAIR_DAILY_LIMIT + 1);
  });

  it("rejects delayed round closure that moves a fourth pair result across UTC midnight", () => {
    const earlier = Array.from({ length: RANKED_PAIR_DAILY_LIMIT }, (_, index) => fixture(index + 1));
    const final = fixture(4, [10, 20], DAY - 96_000);
    expect(assessRankedMatch(final, season)).toMatchObject({ eligible: true, match: { playedAt: START + DAY - 1_000 } });
    expect(projectRankedSeason(season, [...earlier, final]).unrated).toEqual([{ matchId: "match-4", reason: "pair-limit" }]);
    // Both submissions and all exact reviews are unchanged. Only the final
    // closure timestamp shifts two seconds and attempts to manufacture a
    // new played day. The second result and close must be one atomic write.
    const delayed = { ...final, rounds: final.rounds.map(round => round.sequence === 3
      ? { ...round, completedAt: START + DAY + 1_000 } : round) };
    expect(assessRankedMatch(delayed, season)).toEqual({ eligible: false, reason: "invalid-rounds" });
    const projected = projectRankedSeason(season, [...earlier, delayed]);
    expect(projected.rated).toHaveLength(RANKED_PAIR_DAILY_LIMIT);
    expect(projected.unrated).toEqual([{ matchId: "match-4", reason: "invalid-rounds" }]);
  });

  it("does not seed ratings for an incomplete or different-season match", () => {
    const base = fixture();
    expect(projectRankedSeason(season, [{ ...base, reviews: [] }]).rated).toEqual([]);
    expect(projectRankedSeason({ ...season, id: "s2" }, [base]).ratings).toEqual([]);
    expect(() => projectRankedSeason({ ...season, endsAt: season.startsAt }, [])).toThrow(/Invalid ranked season/);
  });
});
