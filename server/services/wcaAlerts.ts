import { sendNotification } from "web-push";
import {
  alertDigestText,
  alertMatches,
  alertText,
  daysUntilStart,
  isAlertQuietHour,
  mineCountdownWindow,
  parseAlertPayload,
  sanitizeAlertPrefs,
  type AlertPayload,
} from "../../shared/wcaAlerts";
import {
  countAlertEvents,
  deleteAlertSubscriptionById,
  insertAlertEvents,
  listAlertEvents,
  listAlertSubscriptions,
  pruneAlertEvents,
  setAlertCursor,
  type AlertEventInsert,
} from "../db";
import { sendNative } from "./nativePush";
import { getWcaCountryContinents, getWcaRecentRecords } from "./wca/queries";
import { fetchWcaJson } from "./wca/http";
import { getWcaUpcomingRegistrations } from "./wca/myCompetitions";
import type { WcaCompetitionInfo, WcaCompetitionPayload, WcaRecentRecord } from "./wca/types";

const DAY_MS = 86_400_000;
const CALLER = "wca-alerts";
export const WCA_ALERT_INTERVAL_MS = 30 * 60_000;
export const RECORD_MAX_AGE_MS = 3 * DAY_MS;
export const ANNOUNCED_MAX_AGE_MS = 3 * DAY_MS;
export const ALERT_RETENTION_MS = 45 * DAY_MS;
/** Thông báo cũ hơn mức này thì thôi không đẩy nữa (vd sau giờ yên tĩnh dài). */
export const PUSH_MAX_AGE_MS = 12 * 3_600_000;
export const MAX_INDIVIDUAL_PUSHES = 3;
const LOOKAHEAD_DAYS = 120;
const PAGE_SIZE = 200;
const MAX_PAGES = 10;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function recordEvents(records: readonly WcaRecentRecord[], continents: ReadonlyMap<string, string>, now: number, silent: boolean): AlertEventInsert[] {
  return records.flatMap(record => {
    const entered = record.enteredAt ? Date.parse(record.enteredAt) : NaN;
    if (!Number.isFinite(entered) || now - entered > RECORD_MAX_AGE_MS) return [];
    if (record.tag !== "WR" && record.tag !== "CR" && record.tag !== "NR") return [];
    const payload: AlertPayload = {
      kind: "record",
      tag: record.tag,
      type: record.type,
      eventId: record.eventId,
      value: record.attemptResult,
      personName: record.personName,
      wcaId: record.wcaId,
      countryIso2: record.countryIso2,
      continentId: record.countryIso2 ? (continents.get(record.countryIso2) ?? null) : null,
      competitionId: record.competitionId,
      competitionName: record.competitionName,
    };
    return [
      {
        dedupeKey: `rec:${record.tag}:${record.eventId}:${record.type}:${record.attemptResult}:${record.wcaId ?? record.personName}:${record.competitionId ?? ""}`.slice(0, 160),
        kind: "record",
        payload: JSON.stringify(payload),
        silent,
        createdAt: now,
      },
    ];
  });
}

const dateTime = (value: string | null | undefined) => {
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? time : null;
};

function windowFor(msLeft: number): 1 | 7 | null {
  if (msLeft <= 0) return null;
  if (msLeft <= DAY_MS) return 1;
  if (msLeft <= 7 * DAY_MS) return 7;
  return null;
}

export function competitionEvents(competitions: readonly WcaCompetitionPayload[], now: number, silent: boolean): AlertEventInsert[] {
  const events: AlertEventInsert[] = [];
  for (const competition of competitions) {
    const countryIso2 = competition.country_iso2 ?? competition.country?.iso2 ?? "";
    if (!competition.id || !countryIso2 || competition.cancelled_at) continue;
    const base = {
      competitionId: competition.id,
      name: competition.name,
      countryIso2,
      city: competition.city_name ?? competition.city ?? "",
      startDate: competition.start_date,
      endDate: competition.end_date,
    };
    const add = (key: string, kind: string, payload: AlertPayload, quiet = silent) =>
      events.push({ dedupeKey: key.slice(0, 160), kind, payload: JSON.stringify(payload), silent: quiet, createdAt: now });

    // Chỉ báo giải mới khi announced_at còn mới; giải công bố đã lâu mà mới lọt vào cửa sổ tìm kiếm thì chỉ ghi nhận thầm.
    const announced = dateTime(competition.announced_at);
    const fresh = announced !== null && now - announced <= ANNOUNCED_MAX_AGE_MS;
    add(`comp-new:${competition.id}`, "comp-new", { kind: "comp-new", ...base }, silent || !fresh);

    const closes = dateTime(competition.registration_close);
    const opens = dateTime(competition.registration_open);
    if (closes !== null && (opens === null || opens <= now)) {
      const within = windowFor(closes - now);
      if (within) add(`comp-reg:${within}:${competition.id}`, "comp-reg", { kind: "comp-reg", ...base, within, closesAt: new Date(closes).toISOString() });
    }
    if (opens !== null && opens > now && opens - now <= 24 * 3_600_000)
      add(`comp-open:${competition.id}`, "comp-open", { kind: "comp-open", ...base, opensAt: new Date(opens).toISOString() });
    const starts = dateTime(`${competition.start_date}T00:00:00Z`);
    if (starts !== null) {
      const within = windowFor(starts - now);
      if (within) add(`comp-start:${within}:${competition.id}`, "comp-start", { kind: "comp-start", ...base, within });
    }
  }
  return events;
}

export const MAX_COUNTDOWN_PEOPLE = 200;

/** Đếm ngược cho giải đã đăng ký: mỗi mốc (30/14/7/3/1 ngày) một thông báo, chỉ cho người có WCA ID trong cài đặt. */
export function mineEvents(registrations: ReadonlyMap<string, readonly WcaCompetitionInfo[]>, now: number): AlertEventInsert[] {
  const events: AlertEventInsert[] = [];
  for (const [wcaId, competitions] of registrations) {
    for (const competition of competitions) {
      const left = daysUntilStart(competition.startDate, now);
      const daysLeft = left === null ? null : mineCountdownWindow(left);
      if (daysLeft === null) continue;
      const payload: AlertPayload = {
        kind: "comp-mine",
        wcaId,
        daysLeft,
        competitionId: competition.id,
        name: competition.name,
        countryIso2: competition.countryIso2,
        city: competition.city,
        startDate: competition.startDate,
        endDate: competition.endDate,
      };
      events.push({ dedupeKey: `comp-mine:${wcaId}:${competition.id}:${daysLeft}`.slice(0, 160), kind: "comp-mine", payload: JSON.stringify(payload), silent: false, createdAt: now });
    }
  }
  return events;
}

async function fetchRegistrations(wcaIds: readonly string[]) {
  const result = new Map<string, WcaCompetitionInfo[]>();
  for (const wcaId of wcaIds) {
    try {
      result.set(wcaId, await getWcaUpcomingRegistrations(wcaId, CALLER));
    } catch (error) {
      console.warn("[WcaAlerts] Registrations failed:", wcaId, error);
    }
  }
  return result;
}

async function countdownWcaIds(): Promise<string[]> {
  const ids = new Set<string>();
  for (const subscription of await listAlertSubscriptions()) {
    const prefs = sanitizeAlertPrefs(safeJson(subscription.prefs));
    if (prefs.wcaId && prefs.competitions.mine) ids.add(prefs.wcaId);
    if (ids.size >= MAX_COUNTDOWN_PEOPLE) break;
  }
  return [...ids];
}

async function fetchUpcomingCompetitions(now: number): Promise<WcaCompetitionPayload[]> {
  const all: WcaCompetitionPayload[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const query = new URLSearchParams({ start: isoDay(now), end: isoDay(now + LOOKAHEAD_DAYS * DAY_MS), sort: "start_date", per_page: String(PAGE_SIZE), page: String(page) });
    const rows = await fetchWcaJson<WcaCompetitionPayload[]>(`/competitions?${query.toString()}`, 10 * 60_000, CALLER);
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return all;
}

export type AlertSources = {
  records: () => Promise<WcaRecentRecord[]>;
  continents: () => Promise<ReadonlyMap<string, string>>;
  competitions: (now: number) => Promise<WcaCompetitionPayload[]>;
  registrations?: (wcaIds: readonly string[]) => Promise<ReadonlyMap<string, readonly WcaCompetitionInfo[]>>;
};

export const liveAlertSources: AlertSources = {
  records: () => getWcaRecentRecords(CALLER),
  continents: () => getWcaCountryContinents(CALLER),
  competitions: fetchUpcomingCompetitions,
  registrations: fetchRegistrations,
};

/**
 * Quét WCA và ghi sự kiện mới. Lần chạy đầu (bảng trống) chỉ ghi nhận thầm để người dùng không bị
 * dội cả đống thông báo cũ. Mỗi nguồn lỗi độc lập: WCA Live lỗi không làm mất lịch giải.
 */
export async function runAlertDetection(sources: AlertSources = liveAlertSources, now = Date.now()) {
  const silent = (await countAlertEvents()) === 0;
  let created = 0;
  try {
    const [records, continents] = await Promise.all([sources.records(), sources.continents().catch(() => new Map<string, string>())]);
    created += await insertAlertEvents(recordEvents(records, continents, now, silent));
  } catch (error) {
    console.warn("[WcaAlerts] Records failed:", error);
  }
  try {
    created += await insertAlertEvents(competitionEvents(await sources.competitions(now), now, silent));
  } catch (error) {
    console.warn("[WcaAlerts] Competitions failed:", error);
  }
  try {
    const wcaIds = sources.registrations ? await countdownWcaIds() : [];
    if (sources.registrations && wcaIds.length > 0) created += await insertAlertEvents(mineEvents(await sources.registrations(wcaIds), now));
  } catch (error) {
    console.warn("[WcaAlerts] Countdown failed:", error);
  }
  await pruneAlertEvents(now - ALERT_RETENTION_MS);
  return { created, silent };
}

export type AlertPush = { endpoint: string; p256dh: string; auth: string; locale: "vi" | "en"; title: string; body: string; url: string; tag: string };
export type AlertSender = (push: AlertPush) => Promise<void>;

/**
 * Gửi thông báo đẩy cho từng thiết bị theo cài đặt riêng. Giờ yên tĩnh thì giữ nguyên con trỏ để gửi sau
 * (bỏ những tin quá 12 giờ). Một tin gửi riêng; nhiều hơn 3 tin thì gộp thành một bản tóm tắt.
 */
export async function runAlertDelivery(send: AlertSender, now = Date.now()) {
  const result = { sent: 0, skipped: 0, removed: 0 };
  for (const subscription of await listAlertSubscriptions()) {
    const prefs = sanitizeAlertPrefs(safeJson(subscription.prefs));
    const locale = subscription.locale === "en" ? "en" : "vi";
    const rows = (await listAlertEvents({ afterId: subscription.lastEventId, limit: 200 })).reverse();
    if (rows.length === 0) continue;
    if (isAlertQuietHour(now, subscription.tzOffsetMinutes, prefs.quiet)) {
      result.skipped += 1;
      continue;
    }
    const matched = rows.flatMap(row => {
      const payload = parseAlertPayload(row.payload);
      return payload && now - row.createdAt <= PUSH_MAX_AGE_MS && alertMatches(payload, prefs) ? [{ id: row.id, payload }] : [];
    });
    const lastId = rows[rows.length - 1]!.id;
    const messages =
      matched.length > MAX_INDIVIDUAL_PUSHES
        ? [{ ...alertDigestText(matched.length, locale), tag: "wca-alert-digest" }]
        : matched.map(item => ({ ...alertText(item.payload, locale), tag: `wca-alert-${item.id}` }));
    try {
      for (const message of messages)
        await send({ endpoint: subscription.endpoint, p256dh: subscription.p256dh, auth: subscription.auth, locale, ...message });
      await setAlertCursor(subscription.id, lastId);
      result.sent += messages.length;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await deleteAlertSubscriptionById(subscription.id);
        result.removed += 1;
      } else {
        result.skipped += 1;
      }
    }
  }
  return result;
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function createAlertSender(): AlertSender {
  return async push => {
    const data = { kind: "wca-alert" as const, title: push.title, body: push.body, url: push.url, tag: push.tag };
    if (await sendNative(push.endpoint, data, process.env, push.locale)) return;
    await sendNotification({ endpoint: push.endpoint, keys: { p256dh: push.p256dh, auth: push.auth } }, JSON.stringify(data), { TTL: 6 * 3600, urgency: "normal" });
  };
}

/** Phát hiện chạy luôn (cho chuông trong web); đẩy chỉ chạy khi máy chủ đã cấu hình VAPID hoặc push native. */
export function startWcaAlertScheduler(sender: AlertSender | null, intervalMs = WCA_ALERT_INTERVAL_MS): () => void {
  let running = false;
  const tick = () => {
    if (running) return;
    running = true;
    runAlertDetection()
      .then(() => (sender ? runAlertDelivery(sender) : undefined))
      .catch(error => console.warn("[WcaAlerts] Sweep failed:", error))
      .finally(() => {
        running = false;
      });
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  const first = setTimeout(tick, 15_000);
  first.unref?.();
  return () => {
    clearInterval(timer);
    clearTimeout(first);
  };
}
