import { fetchWcaLive, resolveWcaLiveCompetitionId, WcaApiError, type WcaCallerKey } from "./http";
import {
  attemptCountOfFormat,
  fetchSiteRound,
  fetchSiteRounds,
  isSiteRoundId,
  normalizeSiteCompetition,
  siteFinalRounds,
  siteResults,
  sortByOfFormat,
} from "./liveSite";
import { isRunningAt, ongoingQueryWindow, venueToday } from "../../../shared/wcaOngoing";
import { getWcaCompetitions } from "./queries";
import { getWcaCompetitionInfo, getWcaCompetitionSchedule } from "./explore";
import {
  formatLiveResult,
  sortRoundsBySchedule,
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
      person { name wcaId country { iso2 } }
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

export type RoundSlot = { start: string; end: string };
export type RoundSlots = Map<string, RoundSlot>;

/** "333-r2" -> the scheduled window of that round (earliest start, latest end across rooms). */
export function roundSlotsFromActivities(
  activities: Array<{ code: string; parentId: number | null; startTime: string; endTime?: string }>
): RoundSlots {
  const slots: RoundSlots = new Map();
  for (const activity of activities) {
    if (activity.parentId !== null || !/^[a-z0-9]+-r\d+/.test(activity.code)) continue;
    const key = activity.code.split("-").slice(0, 2).join("-");
    const end = activity.endTime ?? activity.startTime;
    const known = slots.get(key);
    slots.set(key, {
      start: known && known.start < activity.startTime ? known.start : activity.startTime,
      end: known && known.end > end ? known.end : end,
    });
  }
  return slots;
}

/**
 * WCA Live's `open` only means the round has been opened for scoretaking (and stays true for days),
 * and `active` means 3+ results were entered in the last 15 minutes. So "live" needs `active`,
 * or an opened, unfinished round whose scheduled window contains now.
 */
export const LATE_ROUND_GRACE_MS = 90 * 60 * 1000;

export function liveRoundStatus(
  round: RawLiveRound,
  slot: RoundSlot | undefined,
  now: number = Date.now()
): WcaLiveRound["status"] {
  if (round.active) return "live";
  if (round.finished) return "done";
  if (!round.open) return "upcoming";
  if (slot) {
    // Giải hay trễ lịch 30 tới 60 phút: vòng đã mở mà chưa xong thì vẫn tính đang chạy
    // thêm một lúc sau giờ kết thúc trên lịch.
    const end = Date.parse(slot.end) + LATE_ROUND_GRACE_MS;
    if (now >= Date.parse(slot.start) && now <= end) return "live";
    if (now > end) return "done";
  }
  return "upcoming";
}

export function normalizeLiveCompetition(
  raw: RawLiveCompetition,
  fallbackId: string,
  slots: RoundSlots = new Map(),
  timezone: string | null = null,
  now: number = Date.now()
): WcaLiveCompetitionDetail {
  const rounds: WcaLiveRound[] = [];
  for (const entry of raw.competitionEvents ?? []) {
    const eventId = entry.event?.id;
    if (!eventId) continue;
    for (const round of entry.rounds ?? []) {
      if (!round.id) continue;
      const slot = slots.get(`${eventId}-r${round.number ?? 1}`);
      rounds.push({
        id: round.id,
        eventId,
        eventName: entry.event?.name ?? eventId,
        number: round.number ?? 1,
        status: liveRoundStatus(round, slot, now),
        startsAt: slot?.start ?? null,
      });
    }
  }
  return { id: raw.wcaId ?? fallbackId, name: raw.name ?? fallbackId, timezone, rounds: sortRoundsBySchedule(rounds) };
}

/**
 * Mỗi giải nhập kết quả ở một trong hai nơi: WCA Live cũ hoặc hệ thống mới trên trang WCA
 * ("internal"). Hỏi WCA xem giải dùng nơi nào; hỏi không được thì thử WCA Live như trước.
 */
async function withLiveSource<T>(
  wcaId: string,
  caller: WcaCallerKey,
  site: (name: string) => Promise<T>,
  wcaLive: () => Promise<T>
): Promise<T> {
  let infoError: unknown = null;
  const info = await getWcaCompetitionInfo(wcaId, caller).catch(error => {
    infoError = error;
    return null;
  });
  if (info?.scoretakingSoftware === "internal") return site(info.name);
  try {
    return await wcaLive();
  } catch (error) {
    // Báo không tìm thấy trên WCA Live chỉ đúng khi biết chắc giải không dùng hệ thống mới.
    if (infoError && error instanceof WcaApiError && error.kind === "NOT_FOUND") throw infoError;
    throw error;
  }
}

export function getLiveCompetitionDetail(wcaId: string, caller: WcaCallerKey): Promise<WcaLiveCompetitionDetail> {
  return withLiveSource(
    wcaId,
    caller,
    async name => {
      const [rounds, schedule] = await Promise.all([
        fetchSiteRounds(wcaId, DETAIL_TTL_MS, caller),
        getWcaCompetitionSchedule(wcaId, null, caller).catch(() => null),
      ]);
      return normalizeSiteCompetition(
        rounds,
        { id: wcaId, name },
        schedule ? roundSlotsFromActivities(schedule.activities) : new Map(),
        schedule?.timezone ?? null
      );
    },
    () => getWcaLiveDetail(wcaId, caller)
  );
}

async function getWcaLiveDetail(wcaId: string, caller: WcaCallerKey): Promise<WcaLiveCompetitionDetail> {
  const liveId = await resolveWcaLiveCompetitionId(wcaId, ID_TTL_MS, caller);
  const [data, schedule] = await Promise.all([
    fetchWcaLive<{ competition?: RawLiveCompetition | null }>(COMPETITION_QUERY, DETAIL_TTL_MS, caller, { id: liveId }),
    // The schedule only orders the rounds, so a failure here must not hide the results.
    getWcaCompetitionSchedule(wcaId, null, caller).catch(() => null),
  ]);
  if (!data.competition) throw unavailable();
  return normalizeLiveCompetition(
    data.competition,
    wcaId,
    schedule ? roundSlotsFromActivities(schedule.activities) : new Map(),
    schedule?.timezone ?? null
  );
}

export type LiveFinalRound = { eventId: string; roundId: string; finished: boolean };

/** Vòng cuối của từng nội dung. `finished` là cờ của WCA Live (đã nhập đủ kết quả), không đoán theo lịch. */
export function finalRounds(raw: RawLiveCompetition): LiveFinalRound[] {
  return (raw.competitionEvents ?? []).flatMap(entry => {
    const eventId = entry.event?.id;
    const final = [...(entry.rounds ?? [])].sort((left, right) => (right.number ?? 0) - (left.number ?? 0))[0];
    if (!eventId || !final?.id) return [];
    return [{ eventId, roundId: final.id, finished: Boolean(final.finished) && !final.active }];
  });
}

export function getLiveFinalRounds(wcaId: string, caller: WcaCallerKey): Promise<LiveFinalRound[]> {
  return withLiveSource(
    wcaId,
    caller,
    async () => siteFinalRounds(await fetchSiteRounds(wcaId, DETAIL_TTL_MS, caller)),
    () => getWcaLiveFinalRounds(wcaId, caller)
  );
}

async function getWcaLiveFinalRounds(wcaId: string, caller: WcaCallerKey): Promise<LiveFinalRound[]> {
  const liveId = await resolveWcaLiveCompetitionId(wcaId, ID_TTL_MS, caller);
  const data = await fetchWcaLive<{ competition?: RawLiveCompetition | null }>(COMPETITION_QUERY, DETAIL_TTL_MS, caller, { id: liveId });
  if (!data.competition) throw unavailable();
  return finalRounds(data.competition);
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
  person?: { name?: string | null; wcaId?: string | null; country?: { iso2?: string | null } | null } | null;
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
          ...(result.person?.wcaId ? { wcaId: result.person.wcaId } : {}),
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

/**
 * Vòng của hệ thống mới mang mã kiểu "fto-r1" nên cần kèm mã giải; vòng WCA Live mang số.
 * `combined` xếp hạng theo cả cặp vòng ghép (dual round), dùng khi chấm podium.
 */
export async function getLiveRoundResults(
  roundId: string,
  eventId: string,
  caller: WcaCallerKey,
  competitionId?: string,
  options: { combined?: boolean } = {}
): Promise<WcaLiveRoundResults> {
  if (isSiteRoundId(roundId)) {
    if (!competitionId) throw unavailable();
    const round = await fetchSiteRound(competitionId, roundId, LIVE_RESULTS_TTL_MS, caller);
    const attemptCount = attemptCountOfFormat(round.format, DEFAULT_ATTEMPTS[eventId] ?? 5);
    return {
      roundId,
      attemptCount,
      sortBy: sortByOfFormat(round.format),
      rows: normalizeLiveResults(eventId, siteResults(round, options.combined), attemptCount),
      updatedAt: new Date().toISOString(),
    };
  }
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
  const now = new Date();
  const today = isoDay(now);
  const list = await getWcaCompetitions(ongoingQueryWindow(today), caller);
  return list
    .filter(competition => isRunningAt(competition, now, today))
    .map(competition => {
      const start = Date.parse(competition.startDate);
      const end = Date.parse(competition.endDate);
      const localToday = venueToday(now, competition.longitude, today);
      return {
        id: competition.id,
        name: competition.name,
        city: competition.cityName,
        country: competition.countryName,
        countryIso2: competition.countryIso2,
        startDate: competition.startDate,
        endDate: competition.endDate,
        dayIndex: Math.floor((Date.parse(localToday) - start) / dayMs) + 1,
        dayCount: Math.floor((end - start) / dayMs) + 1,
      };
    });
}
