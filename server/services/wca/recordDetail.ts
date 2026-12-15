import { readWcaExportSnapshot } from "../../db/wcaExport";
import { exportKeys, type ExportCompetitionScrambles } from "../../../shared/wcaExport";
import { getWcaCompetitionInfo } from "./explore";
import { fetchWcaJson, WcaApiError, type WcaCallerKey } from "./http";
import { normalizeWcaId } from "./queries";
import type { WcaPersonResultPayload } from "./types";

export type WcaRecordKind = "single" | "average";

/** One attempt of the round that set the result, with its official scramble when it can be told apart. */
export type WcaRecordAttempt = { n: number; value: number; counts: boolean; scramble: string | null };

/** Scrambles of a round split into several groups: WCA does not publish which group a competitor solved in. */
export type WcaRecordScrambleGroup = { id: string; scrambles: string[] };

export type WcaRecordDetail = {
  personId: string;
  eventId: string;
  kind: WcaRecordKind;
  value: number;
  roundTypeId: string;
  /** WR, AsR, NR... as WCA tagged the result when it was set (null when it was not a record at the time). */
  recordTag: string | null;
  competition: { id: string; name: string; startDate: string; endDate: string; city: string; countryIso2: string; url: string };
  attempts: WcaRecordAttempt[];
  /** "exact": one group, each attempt has its scramble. "groups": several groups, the scramble cannot be told apart. "none": no scramble found. */
  scrambleStatus: "exact" | "groups" | "none";
  groups: WcaRecordScrambleGroup[];
};

type ApiScrambleRow = {
  event_id?: string;
  round_type_id?: string;
  group_id?: string;
  is_extra?: boolean | number | string;
  scramble_num?: number;
  scramble?: string;
};

type RoundScrambles = { groupId: string; scrambles: string[] }[];

const clean = (value: string) => value.replace(/\\n/g, " ").replace(/\s+/g, " ").trim();

/** Main (not extra) scrambles of one round, group by group, from the stored export or from the WCA API. */
async function roundScrambles(competitionId: string, eventId: string, roundTypeId: string, caller: WcaCallerKey): Promise<RoundScrambles> {
  const stored = await readWcaExportSnapshot<ExportCompetitionScrambles>(exportKeys.scrambles(competitionId)).catch(() => null);
  const round = stored?.events.find(event => event.eventId === eventId)?.rounds.find(item => item.roundTypeId === roundTypeId);
  if (round?.groups.length) return round.groups.map(group => ({ groupId: group.id, scrambles: group.scrambles.map(clean) }));
  let rows: ApiScrambleRow[] = [];
  try {
    const payload = await fetchWcaJson<ApiScrambleRow[]>(`/competitions/${encodeURIComponent(competitionId)}/scrambles`, 24 * 60 * 60 * 1000, caller);
    rows = Array.isArray(payload) ? payload : [];
  } catch {
    return [];
  }
  const byGroup = new Map<string, { num: number; scramble: string }[]>();
  for (const row of rows) {
    if (row.event_id !== eventId || row.round_type_id !== roundTypeId || !row.scramble) continue;
    if (row.is_extra === true || row.is_extra === 1 || row.is_extra === "1" || row.is_extra === "true") continue;
    const groupId = row.group_id ?? "A";
    const list = byGroup.get(groupId) ?? [];
    list.push({ num: typeof row.scramble_num === "number" ? row.scramble_num : list.length + 1, scramble: clean(row.scramble) });
    byGroup.set(groupId, list);
  }
  return [...byGroup.entries()]
    .sort(([left], [right]) => left.localeCompare(right, "en", { numeric: true }))
    .map(([groupId, list]) => ({ groupId, scrambles: list.sort((left, right) => left.num - right.num).map(item => item.scramble) }));
}

/** Which attempts count towards the value: the one equal to it for a single; for an average of 5, all but the best and the worst (a DNF is the worst); for a mean of 3, all of them. */
export function countingAttempts(attempts: readonly number[], kind: WcaRecordKind, value: number): boolean[] {
  if (kind === "single") {
    const first = attempts.indexOf(value);
    return attempts.map((_, index) => index === first);
  }
  if (attempts.length !== 5) return attempts.map(() => true);
  const rank = (attempt: number) => (attempt > 0 ? attempt : Number.POSITIVE_INFINITY);
  let best = 0;
  let worst = 0;
  attempts.forEach((attempt, index) => {
    if (rank(attempt) < rank(attempts[best])) best = index;
    if (rank(attempt) > rank(attempts[worst])) worst = index;
  });
  if (best === worst) worst = best === 0 ? 1 : 0;
  return attempts.map((_, index) => index !== best && index !== worst);
}

/** Picks the result that set `value`: the earliest when the same value was reached more than once. */
export function matchingResults(results: readonly WcaPersonResultPayload[], eventId: string, kind: WcaRecordKind, value: number) {
  return results.filter(result => result.event_id === eventId && (kind === "single" ? result.best : result.average) === value);
}

export async function getWcaRecordDetail(
  input: { personId: string; eventId: string; kind: WcaRecordKind; value: number },
  caller: WcaCallerKey
): Promise<WcaRecordDetail> {
  const personId = normalizeWcaId(input.personId);
  const results = await fetchWcaJson<WcaPersonResultPayload[]>(`/persons/${encodeURIComponent(personId)}/results`, 10 * 60 * 1000, caller);
  const matches = matchingResults(Array.isArray(results) ? results : [], input.eventId, input.kind, input.value).slice(0, 3);
  if (matches.length === 0) throw new WcaApiError("NOT_FOUND", "Không tìm thấy lượt giải lập kỉ lục này trong dữ liệu WCA.");
  const withInfo = await Promise.all(matches.map(async result => ({ result, info: await getWcaCompetitionInfo(result.competition_id, caller) })));
  withInfo.sort((left, right) => left.info.startDate.localeCompare(right.info.startDate));
  const { result, info } = withInfo[0];
  const attempts = (result.attempts ?? []).filter(value => typeof value === "number" && value !== 0);
  const counts = countingAttempts(attempts, input.kind, input.value);
  const groups = await roundScrambles(result.competition_id, input.eventId, result.round_type_id, caller);
  const single = groups.length === 1 ? groups[0] : null;
  const scrambleStatus = single && single.scrambles.length > 0 ? "exact" : groups.length > 1 ? "groups" : "none";
  return {
    personId,
    eventId: input.eventId,
    kind: input.kind,
    value: input.value,
    roundTypeId: result.round_type_id,
    recordTag: (input.kind === "single" ? result.regional_single_record : result.regional_average_record) || null,
    competition: {
      id: info.id,
      name: info.name,
      startDate: info.startDate,
      endDate: info.endDate,
      city: info.city,
      countryIso2: info.countryIso2,
      url: `https://www.worldcubeassociation.org/competitions/${encodeURIComponent(info.id)}`,
    },
    attempts: attempts.map((value, index) => ({
      n: index + 1,
      value,
      counts: counts[index] ?? false,
      scramble: scrambleStatus === "exact" ? (single?.scrambles[index] ?? null) : null,
    })),
    scrambleStatus,
    groups: scrambleStatus === "groups" ? groups.map(group => ({ id: group.groupId, scrambles: group.scrambles })) : [],
  };
}
