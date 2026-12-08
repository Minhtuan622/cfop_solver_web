import { fetchWcaJson, type WcaCallerKey } from "./http";
import { getWcaProfile, normalizeWcaId } from "./queries";
import type { WcaPersonResultPayload, WcaProfile } from "./types";

export type WcaComparisonEvent = {
  eventId: string;
  single: { a: number | null; b: number | null };
  average: { a: number | null; b: number | null };
};

export type WcaHeadToHead = {
  /** Rounds both people competed in, with a valid position for each. */
  rounds: number;
  aWins: number;
  bWins: number;
  ties: number;
  competitions: number;
  byEvent: Array<{ eventId: string; rounds: number; aWins: number; bWins: number }>;
  recent: Array<{ competitionId: string; eventId: string; roundTypeId: string; aPos: number; bPos: number }>;
};

export type WcaComparison = {
  a: Pick<WcaProfile, "wcaId" | "name" | "countryIso2" | "countryName" | "avatarUrl" | "competitionCount" | "medals" | "records">;
  b: WcaComparison["a"];
  events: WcaComparisonEvent[];
  headToHead: WcaHeadToHead;
};

const summary = (profile: WcaProfile): WcaComparison["a"] => ({
  wcaId: profile.wcaId,
  name: profile.name,
  countryIso2: profile.countryIso2,
  countryName: profile.countryName,
  avatarUrl: profile.avatarUrl,
  competitionCount: profile.competitionCount,
  medals: profile.medals,
  records: profile.records,
});

const valid = (value: number | null | undefined) => (typeof value === "number" && value > 0 ? value : null);

export function headToHead(
  resultsA: readonly WcaPersonResultPayload[],
  resultsB: readonly WcaPersonResultPayload[]
): WcaHeadToHead {
  const key = (row: WcaPersonResultPayload) => `${row.competition_id}|${row.event_id}|${row.round_type_id}`;
  const positions = (rows: readonly WcaPersonResultPayload[]) => {
    const map = new Map<string, number>();
    for (const row of rows) if (typeof row.pos === "number" && row.pos > 0) map.set(key(row), row.pos);
    return map;
  };
  const posA = positions(resultsA);
  const posB = positions(resultsB);
  const byEvent = new Map<string, { rounds: number; aWins: number; bWins: number }>();
  const competitions = new Set<string>();
  const recent: WcaHeadToHead["recent"] = [];
  let aWins = 0;
  let bWins = 0;
  let ties = 0;
  let rounds = 0;
  for (const [id, a] of posA) {
    const b = posB.get(id);
    if (b === undefined) continue;
    const [competitionId, eventId, roundTypeId] = id.split("|") as [string, string, string];
    rounds += 1;
    competitions.add(competitionId);
    const entry = byEvent.get(eventId) ?? { rounds: 0, aWins: 0, bWins: 0 };
    entry.rounds += 1;
    if (a < b) {
      aWins += 1;
      entry.aWins += 1;
    } else if (b < a) {
      bWins += 1;
      entry.bWins += 1;
    } else ties += 1;
    byEvent.set(eventId, entry);
    recent.push({ competitionId, eventId, roundTypeId, aPos: a, bPos: b });
  }
  return {
    rounds,
    aWins,
    bWins,
    ties,
    competitions: competitions.size,
    byEvent: [...byEvent.entries()].map(([eventId, value]) => ({ eventId, ...value })).sort((l, r) => r.rounds - l.rounds),
    // The API lists results oldest first, so the last matches are the newest.
    recent: recent.slice(-8).reverse(),
  };
}

export function buildComparison(
  profileA: WcaProfile,
  profileB: WcaProfile,
  resultsA: readonly WcaPersonResultPayload[],
  resultsB: readonly WcaPersonResultPayload[]
): WcaComparison {
  const byEventB = new Map(profileB.personalRecords.map(record => [record.eventId, record]));
  const events = profileA.personalRecords
    .filter(record => byEventB.has(record.eventId))
    .map(record => {
      const other = byEventB.get(record.eventId)!;
      return {
        eventId: record.eventId,
        single: { a: valid(record.singleCentiseconds), b: valid(other.singleCentiseconds) },
        average: { a: valid(record.averageCentiseconds), b: valid(other.averageCentiseconds) },
      };
    });
  return { a: summary(profileA), b: summary(profileB), events, headToHead: headToHead(resultsA, resultsB) };
}

export async function getWcaComparison(rawA: string, rawB: string, caller: WcaCallerKey): Promise<WcaComparison> {
  const idA = normalizeWcaId(rawA);
  const idB = normalizeWcaId(rawB);
  const results = (id: string) =>
    fetchWcaJson<WcaPersonResultPayload[]>(`/persons/${encodeURIComponent(id)}/results`, 10 * 60 * 1000, caller);
  const [profileA, profileB, resultsA, resultsB] = await Promise.all([
    getWcaProfile(idA, caller),
    getWcaProfile(idB, caller),
    results(idA),
    results(idB),
  ]);
  return buildComparison(profileA, profileB, resultsA, resultsB);
}
