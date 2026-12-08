import { fetchWcaLive, WcaApiError, type WcaCallerKey } from "./http";
import { getWcaCompetitions } from "./queries";
import {
  formatLiveResult,
  trimmedAttemptIndexes,
  type WcaLiveCompetitionDetail,
  type WcaLiveCompetitionSummary,
  type WcaLiveRecordTag,
  type WcaLiveRound,
  type WcaLiveRoundResults,
  type WcaLiveRow,
} from "../../../shared/wcaLive";

const SCHEMA_TTL_MS = 6 * 60 * 60 * 1000;
const LIST_TTL_MS = 60 * 1000;
const DETAIL_TTL_MS = 30 * 1000;
export const LIVE_RESULTS_TTL_MS = 8 * 1000;

const unavailable = () => new WcaApiError("UNAVAILABLE", "WCA Live hiện chưa phản hồi dữ liệu. Hãy thử lại sau.");

type TypeFields = Record<string, Set<string>>;
type SchemaProbe = { types: TypeFields; queryArgs: Record<string, Set<string>> };

const PROBE_QUERY = `{
  query: __type(name: "Query") { fields { name args { name } } }
  competition: __type(name: "Competition") { fields { name } }
  competitionEvent: __type(name: "CompetitionEvent") { fields { name } }
  round: __type(name: "Round") { fields { name } }
  result: __type(name: "Result") { fields { name } }
  person: __type(name: "Person") { fields { name } }
}`;

type ProbePayload = Record<string, { fields?: Array<{ name: string; args?: Array<{ name: string }> }> } | null>;

// WCA Live's schema is not versioned, so the query is built from the fields
// the server actually exposes instead of hard-coding them.
async function probeSchema(caller: WcaCallerKey): Promise<SchemaProbe> {
  const payload = await fetchWcaLive<ProbePayload>(PROBE_QUERY, SCHEMA_TTL_MS, caller);
  const types: TypeFields = {};
  const queryArgs: Record<string, Set<string>> = {};
  for (const [key, value] of Object.entries(payload)) {
    const fields = value?.fields ?? [];
    types[key] = new Set(fields.map(field => field.name));
    if (key === "query")
      for (const field of fields) queryArgs[field.name] = new Set((field.args ?? []).map(arg => arg.name));
  }
  return { types, queryArgs };
}

const pick = (probe: SchemaProbe, type: string, wanted: string[]) =>
  wanted.filter(name => probe.types[type]?.has(name)).join(" ");

function competitionSelection(probe: SchemaProbe) {
  const competition = pick(probe, "competition", ["id", "wcaId", "name"]);
  const events = pick(probe, "competitionEvent", ["id"]);
  const rounds = pick(probe, "round", ["id", "number", "active", "open", "finished"]);
  return `${competition} competitionEvents { ${events} event { id name } rounds { ${rounds} } }`;
}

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
  const probe = await probeSchema(caller);
  const selection = competitionSelection(probe);
  const quoted = JSON.stringify(wcaId);
  const attempts: string[] = [];
  if (probe.queryArgs.competitionByWcaId) attempts.push(`{ competitionByWcaId(wcaId: ${quoted}) { ${selection} } }`);
  if (probe.queryArgs.competition?.has("id")) attempts.push(`{ competition(id: ${quoted}) { ${selection} } }`);
  for (const query of attempts) {
    try {
      const data = await fetchWcaLive<Record<string, RawLiveCompetition | null>>(query, DETAIL_TTL_MS, caller);
      const raw = Object.values(data)[0];
      if (raw && (raw.competitionEvents?.length ?? 0) > 0) return normalizeLiveCompetition(raw, wcaId);
    } catch (error) {
      if (error instanceof WcaApiError && error.kind === "RATE_LIMITED") throw error;
    }
  }
  throw unavailable();
}

type RawAttempt = { result?: number | null };
type RawResult = {
  ranking?: number | null;
  attempts?: RawAttempt[] | null;
  average?: number | null;
  best?: number | null;
  recordTags?: { single?: string | null; average?: string | null } | null;
  person?: { name?: string | null; country?: { iso2?: string | null } | null } | null;
};

const RECORD_ORDER: WcaLiveRecordTag[] = ["WR", "CR", "NR"];

function strongestRecord(tags: Array<string | null | undefined>): WcaLiveRecordTag | null {
  return RECORD_ORDER.find(tag => tags.includes(tag)) ?? null;
}

export function normalizeLiveResults(eventId: string, results: RawResult[]): WcaLiveRow[] {
  return results
    .flatMap((result, index) => {
      const name = result.person?.name;
      if (!name) return [];
      const values = (result.attempts ?? []).map(attempt => attempt?.result ?? null);
      const trimmed = eventId === "333mbf" ? null : trimmedAttemptIndexes(values);
      const attempts = Array.from({ length: 5 }, (_, i) => ({
        text: formatLiveResult(eventId, values[i], "single"),
        mark: trimmed?.best === i ? ("best" as const) : trimmed?.worst === i ? ("worst" as const) : null,
      }));
      const average = formatLiveResult(eventId, result.average, "average");
      return [
        {
          position: result.ranking ?? index + 1,
          name,
          countryIso2: result.person?.country?.iso2 ?? null,
          attempts,
          average: average ?? (eventId === "333bf" || eventId === "333mbf" ? formatLiveResult(eventId, result.best, "single") : null),
          record: strongestRecord([result.recordTags?.single, result.recordTags?.average]),
        } satisfies WcaLiveRow,
      ];
    })
    .sort((a, b) => a.position - b.position);
}

export async function getLiveRoundResults(
  roundId: string,
  eventId: string,
  caller: WcaCallerKey
): Promise<WcaLiveRoundResults> {
  const probe = await probeSchema(caller);
  const result = pick(probe, "result", ["ranking", "best", "average"]);
  const hasTags = probe.types.result?.has("recordTags");
  const person = probe.types.person?.has("country") ? "name country { iso2 }" : "name";
  const query = `{ round(id: ${JSON.stringify(roundId)}) { results { ${result} attempts { result } ${
    hasTags ? "recordTags { single average }" : ""
  } person { ${person} } } } }`;
  const data = await fetchWcaLive<{ round?: { results?: RawResult[] } | null }>(query, LIVE_RESULTS_TTL_MS, caller);
  if (!data.round) throw unavailable();
  return {
    roundId,
    rows: normalizeLiveResults(eventId, data.round.results ?? []),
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
