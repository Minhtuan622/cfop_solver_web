import { fetchWcaLive, resolveWcaLiveCompetitionId, WcaApiError, type WcaCallerKey } from "./http";
import { getWcaCompetitions } from "./queries";
import {
  formatLiveResult,
  trimmedAttemptIndexes,
  type WcaLiveCompetitionDetail,
  type WcaLiveCompetitionSummary,
  type WcaLiveRound,
  type WcaLiveRoundResults,
  type WcaLiveRow,
} from "../../../shared/wcaLive";

const ID_TTL_MS = 24 * 60 * 60 * 1000;
const DETAIL_TTL_MS = 30 * 1000;
export const LIVE_RESULTS_TTL_MS = 8 * 1000;

const unavailable = () => new WcaApiError("UNAVAILABLE", "WCA hiện chưa phản hồi dữ liệu. Hãy thử lại sau.");

// Field names follow WCA Live's own schema (thewca/wca-live, lib/wca_live_web/schema).
const COMPETITION_QUERY = `query Competition($id: ID!) {
  competition(id: $id) {
    id wcaId name
    competitionEvents { id event { id name } rounds { id number active open finished } }
  }
}`;

const ROUND_QUERY = `query Round($id: ID!) {
  round(id: $id) {
    id
    format { numberOfAttempts sortBy }
    results {
      ranking advancing advancingQuestionable best average singleRecordTag averageRecordTag
      attempts { result }
      person { name country { iso2 } }
    }
  }
}`;

export type RawLiveRound = { id?: string; number?: number; active?: boolean; open?: boolean; finished?: boolean };
export type RawLiveCompetition = {
  id?: string;
  wcaId?: string;
  name?: string;
  competitionEvents?: Array<{ event?: { id?: string; name?: string }; rounds?: RawLiveRound[] }>;
};

export function normalizeLiveCompetition(raw: RawLiveCompetition, fallbackId: string): WcaLiveCompetitionDetail {
  const rounds: WcaLiveRound[] = [];
  for (const entry of raw.competitionEvents ?? []) {
    const eventId = entry.event?.id;
    if (!eventId) continue;
    for (const round of entry.rounds ?? []) {
      if (!round.id) continue;
      const status = round.active ? "live" : round.finished ? "done" : round.open ? "live" : "upcoming";
      rounds.push({
        id: round.id,
        eventId,
        eventName: entry.event?.name ?? eventId,
        number: round.number ?? 1,
        status,
      });
    }
  }
  return { id: raw.wcaId ?? fallbackId, name: raw.name ?? fallbackId, rounds };
}

export async function getLiveCompetitionDetail(wcaId: string, caller: WcaCallerKey): Promise<WcaLiveCompetitionDetail> {
  const liveId = await resolveWcaLiveCompetitionId(wcaId, ID_TTL_MS, caller);
  const data = await fetchWcaLive<{ competition?: RawLiveCompetition | null }>(
    COMPETITION_QUERY,
    DETAIL_TTL_MS,
    caller,
    { id: liveId }
  );
  if (!data.competition) throw unavailable();
  return normalizeLiveCompetition(data.competition, wcaId);
}

type RawAttempt = { result?: number | null };
export type RawResult = {
  ranking?: number | null;
  advancing?: boolean | null;
  advancingQuestionable?: boolean | null;
  attempts?: RawAttempt[] | null;
  average?: number | null;
  best?: number | null;
  singleRecordTag?: string | null;
  averageRecordTag?: string | null;
  person?: { name?: string | null; country?: { iso2?: string | null } | null } | null;
};

const DEFAULT_ATTEMPTS: Record<string, number> = { "666": 3, "777": 3, "333bf": 3, "444bf": 3, "555bf": 3, "333fm": 3, "333mbf": 1 };

export function normalizeLiveResults(eventId: string, results: RawResult[], attemptCount?: number): WcaLiveRow[] {
  const count = attemptCount ?? DEFAULT_ATTEMPTS[eventId] ?? 5;
  return results
    .flatMap(result => {
      const name = result.person?.name;
      if (!name) return [];
      const values = (result.attempts ?? []).map(attempt => attempt?.result ?? null);
      const trimmed = eventId === "333mbf" || count !== 5 ? null : trimmedAttemptIndexes(values);
      const attempts = Array.from({ length: count }, (_, i) => ({
        text: formatLiveResult(eventId, values[i], "single"),
        mark: trimmed?.best === i ? ("best" as const) : trimmed?.worst === i ? ("worst" as const) : null,
      }));
      return [
        {
          position: result.ranking ?? null,
          name,
          countryIso2: result.person?.country?.iso2 ?? null,
          attempts,
          average: formatLiveResult(eventId, result.average, "average"),
          best: formatLiveResult(eventId, result.best, "single"),
          singleRecord: result.singleRecordTag || null,
          averageRecord: result.averageRecordTag || null,
          advancing: Boolean(result.advancing),
          advancingQuestionable: Boolean(result.advancingQuestionable),
        } satisfies WcaLiveRow,
      ];
    })
    .sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || a.name.localeCompare(b.name));
}

type RawRound = {
  format?: { numberOfAttempts?: number | null; sortBy?: string | null } | null;
  results?: RawResult[] | null;
};

export async function getLiveRoundResults(
  roundId: string,
  eventId: string,
  caller: WcaCallerKey
): Promise<WcaLiveRoundResults> {
  const data = await fetchWcaLive<{ round?: RawRound | null }>(ROUND_QUERY, LIVE_RESULTS_TTL_MS, caller, { id: roundId });
  if (!data.round) throw unavailable();
  const attemptCount = data.round.format?.numberOfAttempts ?? DEFAULT_ATTEMPTS[eventId] ?? 5;
  return {
    roundId,
    attemptCount,
    sortBy: data.round.format?.sortBy === "best" ? "best" : "average",
    rows: normalizeLiveResults(eventId, data.round.results ?? [], attemptCount),
    updatedAt: new Date().toISOString(),
  };
}

const dayMs = 24 * 60 * 60 * 1000;
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export async function getLiveCompetitions(caller: WcaCallerKey): Promise<WcaLiveCompetitionSummary[]> {
  const today = isoDay(new Date());
  const list = await getWcaCompetitions({ start: today, end: today }, caller);
  return list
    .filter(competition => competition.startDate <= today && competition.endDate >= today)
    .map(competition => {
      const start = Date.parse(competition.startDate);
      const end = Date.parse(competition.endDate);
      return {
        id: competition.id,
        name: competition.name,
        city: competition.cityName,
        country: competition.countryName,
        countryIso2: competition.countryIso2,
        startDate: competition.startDate,
        endDate: competition.endDate,
        dayIndex: Math.floor((Date.parse(today) - start) / dayMs) + 1,
        dayCount: Math.floor((end - start) / dayMs) + 1,
      };
    });
}
