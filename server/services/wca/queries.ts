import { TRPCError } from "@trpc/server";
import { fetchWcaJson, fetchWcaLive, WcaApiError, type WcaCallerKey } from "./http";
import { getSiteRecentRecords, mergeRecentRecords } from "./liveSite";
import { WCA_EVENT_IDS } from "../../../shared/wcaEventIds";
import type {
  WcaCompetition,
  WcaCompetitionPayload,
  WcaProfile,
  WcaProfilePayload,
  WcaLiveRecentPayload,
  WcaRecentRecord,
  WcaRecordsPayload,
  WcaRegionRecords,
  WcaWorldRecord,
} from "./types";

export const MAX_COMPETITION_DAYS = 366;
const MAX_COMPETITION_PAGES = 10;

const WCA_WORLD_RECORD_EVENT_RANK = new Map<string, number>(WCA_EVENT_IDS.map((eventId, index) => [eventId, index]));

function asNonNegativeInteger(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : 0;
}

function normalizeRecord(value: number | null | undefined) {
  return typeof value === "number" && value > 0 ? value : null;
}

export function normalizeWcaId(value: string) {
  const normalized = value.trim().toUpperCase();
  if (!/^\d{4}[A-Z]{4}\d{2}$/.test(normalized))
    throw new WcaApiError("NOT_FOUND", "WCA ID cần theo dạng 2016ABCD01.");
  return normalized;
}

/** iso2 -> continentId (vd "_Asia"), dùng nhãn kỷ lục châu lục. Cùng URL nên dùng chung cache 24 giờ với getWcaCountries. */
export async function getWcaCountryContinents(caller: WcaCallerKey) {
  const countries = await fetchWcaJson<Array<{ iso2?: string; continentId?: string; continent_id?: string }>>(
    "/countries",
    24 * 60 * 60 * 1000,
    caller
  );
  const map = new Map<string, string>();
  for (const country of countries) {
    const continent = country.continentId ?? country.continent_id;
    if (country.iso2 && continent) map.set(country.iso2, continent);
  }
  return map;
}

export async function getWcaCountries(caller: WcaCallerKey) {
  const countries = await fetchWcaJson<
    Array<{ id?: string; name?: string; iso2?: string; continentId?: string; continent_id?: string }>
  >("/countries", 24 * 60 * 60 * 1000, caller);
  return countries
    .flatMap(country => {
      if (!country.id || !country.name || !country.iso2) return [];
      const continentId = country.continentId ?? country.continent_id;
      return [{ id: country.id, name: country.name, iso2: country.iso2, ...(continentId ? { continentId } : {}) }];
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function getWcaCompetitions(
  input: { start: string; end: string; countryIso2?: string | null },
  caller: WcaCallerKey
) {
  const start = new Date(input.start);
  const end = new Date(input.end);
  const days = (end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000);
  if (!Number.isFinite(days) || days < 0 || days > MAX_COMPETITION_DAYS) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Khoảng ngày quá dài. Tối đa 366 ngày.",
    });
  }

  const baseQuery = new URLSearchParams({
    start: input.start,
    end: input.end,
    sort: "start_date",
  });
  if (input.countryIso2) baseQuery.set("country_iso2", input.countryIso2);

  const PAGE_SIZE = 200;
  const fetchPage = (page: number) => {
    const query = new URLSearchParams(baseQuery);
    query.set("per_page", String(PAGE_SIZE));
    query.set("page", String(page));
    return fetchWcaJson<WcaCompetitionPayload[]>(
      `/competitions?${query.toString()}`,
      5 * 60 * 1000,
      caller
    );
  };

  const all: WcaCompetitionPayload[] = [];
  const firstPage = await fetchPage(1);
  all.push(...firstPage);

  if (firstPage.length === PAGE_SIZE) {
    for (let page = 2; page <= MAX_COMPETITION_PAGES; page += 1) {
      const next = await fetchPage(page);
      all.push(...next);
      if (next.length < PAGE_SIZE) break;
    }
  }

  const countries = await getWcaCountries(caller);
  const countryNames = new Map(
    countries.map(country => [country.iso2, country.name])
  );
  return all.map(competition => {
    const wcaUrl =
      competition.url ??
      `https://www.worldcubeassociation.org/competitions/${competition.id}`;
    return {
      id: competition.id,
      name: competition.name,
      startDate: competition.start_date,
      endDate: competition.end_date,
      countryName:
        competition.country?.name ??
        countryNames.get(competition.country_iso2 ?? "") ??
        "",
      countryIso2: competition.country?.iso2 ?? competition.country_iso2 ?? "",
      cityName: competition.city_name ?? competition.city ?? "",
      venueName: competition.venue ?? null,
      status: competition.status ?? "approved",
      website:
        competition.website && competition.website !== wcaUrl
          ? competition.website
          : null,
      wcaUrl,
      eventIds: Array.isArray(competition.event_ids)
        ? competition.event_ids.filter(
            (id): id is string => typeof id === "string"
          )
        : [],
      longitude:
        typeof competition.longitude_degrees === "number" &&
        Number.isFinite(competition.longitude_degrees)
          ? competition.longitude_degrees
          : null,
    } satisfies WcaCompetition;
  });
}

export async function getWcaProfile(
  rawWcaId: string,
  caller: WcaCallerKey
): Promise<WcaProfile> {
  const wcaId = normalizeWcaId(rawWcaId);
  const payload = await fetchWcaJson<WcaProfilePayload>(
    `/persons/${encodeURIComponent(wcaId)}`,
    10 * 60 * 1000,
    caller
  );
  const person = payload.person;
  if (!person?.wca_id || !person.name)
    throw new WcaApiError("NOT_FOUND", "Không tìm thấy hồ sơ WCA này.");
  const records = Object.entries(payload.personal_records ?? {})
    .map(([eventId, record]) => ({
      eventId,
      singleCentiseconds: normalizeRecord(record.single?.best),
      averageCentiseconds: normalizeRecord(record.average?.best),
      singleRanks: {
        world: normalizeRecord(record.single?.world_rank),
        continental: normalizeRecord(record.single?.continent_rank),
        country: normalizeRecord(record.single?.country_rank),
      },
      averageRanks: {
        world: normalizeRecord(record.average?.world_rank),
        continental: normalizeRecord(record.average?.continent_rank),
        country: normalizeRecord(record.average?.country_rank),
      },
    }))
    .sort((left, right) => left.eventId.localeCompare(right.eventId));
  return {
    wcaId: person.wca_id,
    name: person.name,
    countryName: person.country?.name ?? "",
    countryIso2: person.country?.iso2 ?? person.country_iso2 ?? "",
    avatarUrl: person.avatar?.thumb_url ?? person.avatar?.url ?? null,
    profileUrl:
      person.url ??
      `https://www.worldcubeassociation.org/persons/${person.wca_id}`,
    competitionCount: asNonNegativeInteger(payload.competition_count),
    totalSolves: asNonNegativeInteger(payload.total_solves),
    medals: {
      gold: asNonNegativeInteger(payload.medals?.gold),
      silver: asNonNegativeInteger(payload.medals?.silver),
      bronze: asNonNegativeInteger(payload.medals?.bronze),
      total: asNonNegativeInteger(payload.medals?.total),
    },
    records: {
      national: asNonNegativeInteger(payload.records?.national),
      continental: asNonNegativeInteger(payload.records?.continental),
      world: asNonNegativeInteger(payload.records?.world),
      total: asNonNegativeInteger(payload.records?.total),
    },
    personalRecords: records,
  };
}

function recordTable(raw: Record<string, { single?: number | null; average?: number | null } | null> | null | undefined): WcaWorldRecord[] {
  return Object.entries(raw ?? {})
    .flatMap(([eventId, record]) => {
      const rank = WCA_WORLD_RECORD_EVENT_RANK.get(eventId);
      if (rank === undefined || !record) return [];
      return [
        {
          rank,
          record: {
            eventId,
            single: normalizeRecord(record.single),
            average: normalizeRecord(record.average),
          } satisfies WcaWorldRecord,
        },
      ];
    })
    .sort((left, right) => left.rank - right.rank)
    .map(({ record }) => record);
}

// World, continental and national records in one payload, so the page can
// switch region without another request.
export async function getWcaRecords(caller: WcaCallerKey): Promise<WcaRegionRecords> {
  const [payload, countries] = await Promise.all([
    fetchWcaJson<WcaRecordsPayload>("/records", 60 * 60 * 1000, caller),
    getWcaCountries(caller),
  ]);
  const iso2ByName = new Map(countries.map(country => [country.name, country.iso2]));
  return {
    world: recordTable(payload.world_records),
    continents: Object.entries(payload.continental_records ?? {})
      .map(([id, records]) => ({ id, name: id.replace(/^_/, ""), records: recordTable(records) }))
      .filter(entry => entry.records.length > 0)
      .sort((left, right) => left.name.localeCompare(right.name)),
    countries: Object.entries(payload.national_records ?? {})
      .map(([name, records]) => ({ name, iso2: iso2ByName.get(name) ?? null, records: recordTable(records) }))
      .filter(entry => entry.records.length > 0)
      .sort((left, right) => left.name.localeCompare(right.name)),
  };
}

const RECENT_RECORDS_QUERY =
  "{ recentRecords { tag type attemptResult result { enteredAt person { name wcaId country { iso2 } } round { competitionEvent { event { id } competition { name wcaId } } } } } }";

const RECENT_TAGS = new Set(["WR", "CR", "NR"]);

export function normalizeRecentRecords(payload: WcaLiveRecentPayload): WcaRecentRecord[] {
  return (payload.recentRecords ?? [])
    .flatMap((record, index) => {
      const eventId = record.result?.round?.competitionEvent?.event?.id;
      const tag = record.tag;
      const type = record.type;
      const value = record.attemptResult;
      const name = record.result?.person?.name;
      if (!eventId || !tag || !RECENT_TAGS.has(tag) || (type !== "single" && type !== "average")) return [];
      if (typeof value !== "number" || value <= 0 || !name) return [];
      const competition = record.result?.round?.competitionEvent?.competition;
      return [
        {
          id: `${record.result?.person?.wcaId ?? name}-${eventId}-${type}-${index}`,
          tag,
          type,
          eventId,
          attemptResult: value,
          personName: name,
          wcaId: record.result?.person?.wcaId ?? null,
          countryIso2: record.result?.person?.country?.iso2 ?? null,
          competitionId: competition?.wcaId ?? null,
          competitionName: competition?.name ?? "",
          enteredAt: record.result?.enteredAt ?? null,
        } satisfies WcaRecentRecord,
      ];
    })
    .sort((left, right) => (right.enteredAt ?? "").localeCompare(left.enteredAt ?? ""));
}

/** Gộp kỷ lục của hai hệ thống nhập kết quả. Một bên lỗi thì vẫn trả bên còn lại. */
export async function getWcaRecentRecords(caller: WcaCallerKey): Promise<WcaRecentRecord[]> {
  const [live, site] = await Promise.allSettled([
    fetchWcaLive<WcaLiveRecentPayload>(RECENT_RECORDS_QUERY, 5 * 60 * 1000, caller).then(normalizeRecentRecords),
    getSiteRecentRecords(caller),
  ]);
  if (live.status === "rejected" && site.status === "rejected") throw live.reason;
  return mergeRecentRecords(
    live.status === "fulfilled" ? live.value : [],
    site.status === "fulfilled" ? site.value : []
  );
}
