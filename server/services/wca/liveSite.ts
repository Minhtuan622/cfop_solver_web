/**
 * Hệ thống nhập kết quả mới của WCA (trang www.worldcubeassociation.org), dùng cho giải có
 * scoretaking_software = "internal". WCA Live cũ không có gì về các giải này.
 * Tên trường theo mã nguồn thewca/worldcubeassociation.org (api/v1/.../live).
 */
import { fetchWcaSite, WcaApiError, type WcaCallerKey } from "./http";
import type { RawResult, RoundSlot, RoundSlots, LiveFinalRound } from "./live";
import type { WcaRecentRecord } from "./types";
import { sortRoundsBySchedule, type WcaLiveCompetitionDetail, type WcaLiveRound } from "../../../shared/wcaLive";

export type SiteRoundInfo = {
  /** Mã WCIF, ví dụ "fto-r1". */
  id?: string;
  /** "pending" | "ready" | "blocked" | "open" | "locked" */
  state?: string;
  total_competitors?: number | null;
  completed_competitors?: number | null;
};

export type SiteResult = {
  registration_id?: number;
  global_pos?: number | null;
  local_pos?: number | null;
  best?: number | null;
  average?: number | null;
  single_record_tag?: string | null;
  average_record_tag?: string | null;
  advancing?: boolean | null;
  advancing_questionable?: boolean | null;
  last_attempt_entered_at?: string | null;
  attempts?: Array<{ value?: number | null; attempt_number?: number }> | null;
};

export type SiteRound = {
  id?: string;
  format?: string | null;
  competitors?: Array<{ id?: number; name?: string | null; wca_id?: string | null; country_iso2?: string | null }> | null;
  results?: SiteResult[] | null;
};

export type SiteRecord = {
  id?: number;
  record_type?: string | null;
  record_tag?: string | null;
  value?: number | null;
  event_id?: string | null;
  competition_id?: string | null;
  competition_name?: string | null;
  competition_scoretaking_software?: string | null;
  round_wcif_id?: string | null;
  name?: string | null;
  country_iso2?: string | null;
};

const ROUND_ID = /^([a-z0-9]{3,8})-r(\d{1,2})$/;
export const isSiteRoundId = (roundId: string) => ROUND_ID.test(roundId);

const competitionPath = (competitionId: string) => `/competitions/${encodeURIComponent(competitionId)}/live`;

export async function fetchSiteRounds(competitionId: string, ttlMs: number, caller: WcaCallerKey): Promise<SiteRoundInfo[]> {
  const payload = await fetchWcaSite<{ rounds?: SiteRoundInfo[] | null }>(`${competitionPath(competitionId)}/rounds`, ttlMs, caller);
  return payload.rounds ?? [];
}

export function fetchSiteRound(competitionId: string, roundId: string, ttlMs: number, caller: WcaCallerKey): Promise<SiteRound> {
  return fetchWcaSite<SiteRound>(`${competitionPath(competitionId)}/rounds/${encodeURIComponent(roundId)}`, ttlMs, caller);
}

/** Giải hay trễ lịch; cùng khoảng chờ với WCA Live. */
const LATE_GRACE_MS = 90 * 60 * 1000;

const allIn = (round: SiteRoundInfo) =>
  (round.total_competitors ?? 0) > 0 && (round.completed_competitors ?? 0) >= (round.total_competitors ?? 0);

export function siteRoundStatus(round: SiteRoundInfo, slot: RoundSlot | undefined, now: number = Date.now()): WcaLiveRound["status"] {
  if (round.state === "locked") return "done";
  if (round.state !== "open") return "upcoming";
  if (allIn(round)) return "done";
  const started = (round.completed_competitors ?? 0) > 0;
  if (!slot) return started ? "live" : "upcoming";
  if (now > Date.parse(slot.end) + LATE_GRACE_MS) return "done";
  return started || now >= Date.parse(slot.start) ? "live" : "upcoming";
}

export function normalizeSiteCompetition(
  raw: SiteRoundInfo[],
  competition: { id: string; name: string },
  slots: RoundSlots = new Map(),
  timezone: string | null = null,
  now: number = Date.now()
): WcaLiveCompetitionDetail {
  const rounds: WcaLiveRound[] = raw.flatMap(round => {
    const match = ROUND_ID.exec(round.id ?? "");
    if (!match) return [];
    const [id, eventId, number] = match;
    const slot = slots.get(id);
    return [
      {
        id,
        eventId,
        eventName: eventId,
        number: Number(number),
        status: siteRoundStatus(round, slot, now),
        startsAt: slot?.start ?? null,
      },
    ];
  });
  return { id: competition.id, name: competition.name, timezone, rounds: sortRoundsBySchedule(rounds) };
}

/** Vòng cuối của từng nội dung; xong khi đã khoá hoặc mọi người trong vòng đã đủ kết quả. */
export function siteFinalRounds(raw: SiteRoundInfo[]): LiveFinalRound[] {
  const finals = new Map<string, { number: number; round: SiteRoundInfo }>();
  for (const round of raw) {
    const match = ROUND_ID.exec(round.id ?? "");
    if (!match) continue;
    const number = Number(match[2]);
    if (number > (finals.get(match[1])?.number ?? 0)) finals.set(match[1], { number, round });
  }
  return [...finals.entries()].map(([eventId, { round }]) => ({
    eventId,
    roundId: round.id as string,
    finished: round.state === "locked" || (round.state === "open" && allIn(round)),
  }));
}

/** Đổi kết quả của hệ thống mới sang dạng WCA Live để dùng chung phần dựng bảng. */
export function siteResults(round: SiteRound, combined = false): RawResult[] {
  const competitors = new Map((round.competitors ?? []).map(person => [person.id, person]));
  return (round.results ?? []).map(result => {
    const person = competitors.get(result.registration_id);
    const attempts: Array<{ result: number | null }> = [];
    for (const attempt of result.attempts ?? []) {
      const index = (attempt.attempt_number ?? 0) - 1;
      if (index >= 0 && index < 5) attempts[index] = { result: attempt.value ?? null };
    }
    return {
      ranking: combined ? (result.global_pos ?? result.local_pos) : (result.local_pos ?? result.global_pos),
      advancing: result.advancing,
      advancingQuestionable: result.advancing_questionable,
      attempts: Array.from(attempts, attempt => attempt ?? { result: null }),
      average: result.average,
      best: result.best,
      singleRecordTag: result.single_record_tag,
      averageRecordTag: result.average_record_tag,
      person: person ? { name: person.name, wcaId: person.wca_id, country: { iso2: person.country_iso2 } } : null,
    };
  });
}

/** Mã thể thức WCA: "a" Ao5, "m" Mo3, "1"/"2"/"3"/"5" Bo N. */
export function attemptCountOfFormat(format: string | null | undefined, fallback: number) {
  if (format === "a") return 5;
  if (format === "m") return 3;
  const count = Number(format);
  return Number.isInteger(count) && count > 0 && count <= 5 ? count : fallback;
}

export const sortByOfFormat = (format: string | null | undefined): "average" | "best" =>
  format === "a" || format === "m" ? "average" : "best";

/** "AsR", "ER"… gộp thành "CR" như WCA Live. */
const CONTINENTAL_TAGS = new Set(["CR", "AfR", "AsR", "ER", "NAR", "OcR", "SAR"]);

export function normalizeSiteRecords(payload: SiteRecord[]): WcaRecentRecord[] {
  if (!Array.isArray(payload)) throw new WcaApiError("UNAVAILABLE", "WCA hiện chưa phản hồi dữ liệu. Hãy thử lại sau.");
  return payload.flatMap(record => {
    // Giải chấm trên WCA Live đã có trong danh sách của WCA Live, kèm giờ nhập và WCA ID.
    if (record.competition_scoretaking_software !== "internal") return [];
    const raw = record.record_tag ?? "";
    const tag = raw === "WR" || raw === "NR" ? raw : CONTINENTAL_TAGS.has(raw) ? "CR" : null;
    const type = record.record_type;
    if (!tag || !record.event_id || !record.name || (type !== "single" && type !== "average")) return [];
    if (typeof record.value !== "number" || record.value <= 0) return [];
    return [
      {
        id: `wca-${record.id ?? `${record.event_id}-${type}-${record.name}`}`,
        tag,
        type,
        eventId: record.event_id,
        attemptResult: record.value,
        personName: record.name,
        wcaId: null,
        countryIso2: record.country_iso2 ?? null,
        competitionId: record.competition_id ?? null,
        competitionName: record.competition_name ?? "",
        enteredAt: null,
        roundId: record.round_wcif_id ?? null,
      } satisfies WcaRecentRecord,
    ];
  });
}

/** Số vòng tối đa hỏi thêm để lấy giờ nhập và WCA ID cho kỷ lục. */
export const MAX_RECORD_ROUNDS = 12;

const priority = (record: WcaRecentRecord) =>
  record.tag === "WR" ? 0 : record.countryIso2 === "VN" ? 1 : record.tag === "CR" ? 2 : 3;

const roundKey = (record: WcaRecentRecord) =>
  record.competitionId && record.roundId ? `${record.competitionId} ${record.roundId}` : null;

/** Danh sách kỷ lục của trang WCA không có giờ nhập; lấy từ bảng kết quả của vòng lập kỷ lục. */
export function addRecordDetails(records: WcaRecentRecord[], rounds: ReadonlyMap<string, SiteRound>): WcaRecentRecord[] {
  return records.map(record => {
    const round = rounds.get(roundKey(record) ?? "");
    if (!round) return record;
    const ids = new Set((round.competitors ?? []).filter(person => person.name === record.personName).map(person => person.id));
    const result = (round.results ?? []).find(
      row => ids.has(row.registration_id) && (record.type === "single" ? row.best : row.average) === record.attemptResult
    );
    if (!result) return record;
    const person = (round.competitors ?? []).find(entry => entry.id === result.registration_id);
    return { ...record, wcaId: person?.wca_id ?? null, enteredAt: result.last_attempt_entered_at ?? null };
  });
}

export async function getSiteRecentRecords(caller: WcaCallerKey): Promise<WcaRecentRecord[]> {
  const ttl = 5 * 60 * 1000;
  const records = normalizeSiteRecords(await fetchWcaSite<SiteRecord[]>("/competitions/live/records", ttl, caller));
  const wanted = new Map<string, WcaRecentRecord>();
  for (const record of [...records].sort((left, right) => priority(left) - priority(right))) {
    const key = roundKey(record);
    if (key && !wanted.has(key) && wanted.size < MAX_RECORD_ROUNDS) wanted.set(key, record);
  }
  const rounds = new Map<string, SiteRound>();
  await Promise.all(
    [...wanted].map(async ([key, record]) => {
      // Thiếu chi tiết thì kỷ lục vẫn hiện, chỉ không có ngày.
      const round = await fetchSiteRound(record.competitionId as string, record.roundId as string, ttl, caller).catch(() => null);
      if (round) rounds.set(key, round);
    })
  );
  return addRecordDetails(records, rounds);
}

/** Mới nhất lên trước; kỷ lục chưa có giờ nhập giữ thứ tự của WCA ở cuối. */
export function mergeRecentRecords(live: WcaRecentRecord[], site: WcaRecentRecord[]): WcaRecentRecord[] {
  return [...live, ...site].sort((left, right) => (right.enteredAt ?? "").localeCompare(left.enteredAt ?? ""));
}
