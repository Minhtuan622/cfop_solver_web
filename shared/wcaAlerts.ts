/**
 * Thông báo WCA: kỷ lục WR/CR/NR bị phá và giải đấu sắp diễn ra.
 * Dùng chung cho server (lọc, dựng nội dung push) và client (chuông, cài đặt).
 */

export type AlertLocale = "vi" | "en";
export type RecordTag = "WR" | "CR" | "NR";
export type RecordType = "single" | "average";
export type CompetitionWindow = 7 | 1;

type CompetitionBase = {
  competitionId: string;
  name: string;
  countryIso2: string;
  city: string;
  startDate: string;
  endDate: string;
};

export type RecordAlert = {
  kind: "record";
  tag: RecordTag;
  type: RecordType;
  eventId: string;
  value: number;
  personName: string;
  wcaId: string | null;
  countryIso2: string | null;
  continentId: string | null;
  competitionId: string | null;
  competitionName: string;
};
export type NewCompetitionAlert = CompetitionBase & { kind: "comp-new" };
export type RegistrationAlert = CompetitionBase & { kind: "comp-reg"; within: CompetitionWindow; closesAt: string };
export type OpenAlert = CompetitionBase & { kind: "comp-open"; opensAt: string };
export type StartAlert = CompetitionBase & { kind: "comp-start"; within: CompetitionWindow };
/** Đếm ngược cho giải mà người dùng đã đăng ký (theo WCA ID trong cài đặt). */
export const MINE_COUNTDOWN_DAYS = [1, 3, 7, 14, 30] as const;
export type MineCountdownDays = (typeof MINE_COUNTDOWN_DAYS)[number];
export type MineAlert = CompetitionBase & { kind: "comp-mine"; wcaId: string; daysLeft: MineCountdownDays };
export type AlertPayload = RecordAlert | NewCompetitionAlert | RegistrationAlert | OpenAlert | StartAlert | MineAlert;
export type AlertKind = AlertPayload["kind"];

export type AlertEvent = { id: number; createdAt: number; payload: AlertPayload };

export type QuietHours = { enabled: boolean; startHour: number; endHour: number };

export type AlertPrefs = {
  tags: Record<RecordTag, boolean>;
  types: Record<RecordType, boolean>;
  disabledEvents: string[];
  countries: string[];
  continents: string[];
  competitions: { announced: boolean; registration: boolean; start: boolean; mine: boolean };
  /** WCA ID của người dùng, để báo đếm ngược các giải đã đăng ký. */
  wcaId: string | null;
  quiet: QuietHours;
};

export const ALERT_EVENT_IDS = [
  "333", "222", "444", "555", "666", "777", "333bf", "333fm", "333oh", "clock", "minx", "pyram", "skewb", "sq1", "444bf", "555bf", "333mbf",
] as const;

const EVENT_NAMES: Record<string, string> = {
  "333": "3x3x3", "222": "2x2x2", "444": "4x4x4", "555": "5x5x5", "666": "6x6x6", "777": "7x7x7",
  "333bf": "3x3x3 BLD", "333fm": "3x3x3 Fewest Moves", "333oh": "3x3x3 One-Handed", clock: "Clock",
  minx: "Megaminx", pyram: "Pyraminx", skewb: "Skewb", sq1: "Square-1", "444bf": "4x4x4 BLD",
  "555bf": "5x5x5 BLD", "333mbf": "3x3x3 Multi-BLD",
};

export const alertEventName = (eventId: string) => EVENT_NAMES[eventId] ?? eventId;

export const DEFAULT_ALERT_PREFS: AlertPrefs = {
  tags: { WR: true, CR: true, NR: true },
  types: { single: true, average: true },
  disabledEvents: [],
  countries: ["VN"],
  continents: ["_Asia"],
  competitions: { announced: true, registration: true, start: true, mine: true },
  wcaId: null,
  quiet: { enabled: true, startHour: 22, endHour: 7 },
};

export const MAX_ALERT_COUNTRIES = 30;

const WCA_ID = /^\d{4}[A-Z]{4}\d{2}$/;
const ISO2 = /^[A-Z]{2}$/;
const CONTINENT = /^_[A-Za-z ]{2,24}$/;
const hour = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 23 ? value : fallback;
const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
const list = (value: unknown, pattern: RegExp, max: number) =>
  Array.isArray(value)
    ? Array.from(new Set(value.filter((item): item is string => typeof item === "string" && pattern.test(item)))).slice(0, max)
    : null;

/** Chuẩn hóa dữ liệu bất kỳ (localStorage, request) thành cài đặt hợp lệ; thiếu trường thì dùng mặc định. */
export function sanitizeAlertPrefs(raw: unknown): AlertPrefs {
  const input = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, Record<string, unknown> | unknown>;
  const obj = (key: string) => (typeof input[key] === "object" && input[key] !== null ? (input[key] as Record<string, unknown>) : {});
  const d = DEFAULT_ALERT_PREFS;
  const tags = obj("tags");
  const types = obj("types");
  const comps = obj("competitions");
  const quiet = obj("quiet");
  return {
    tags: { WR: flag(tags.WR, d.tags.WR), CR: flag(tags.CR, d.tags.CR), NR: flag(tags.NR, d.tags.NR) },
    types: { single: flag(types.single, true), average: flag(types.average, true) },
    disabledEvents: list(input.disabledEvents, /^[0-9a-z]{3,8}$/, 40) ?? [],
    countries: list(input.countries, ISO2, MAX_ALERT_COUNTRIES) ?? [...d.countries],
    continents: list(input.continents, CONTINENT, 7) ?? [...d.continents],
    competitions: {
      announced: flag(comps.announced, true),
      registration: flag(comps.registration, true),
      start: flag(comps.start, true),
      mine: flag(comps.mine, true),
    },
    wcaId: typeof input.wcaId === "string" && WCA_ID.test(input.wcaId.trim().toUpperCase()) ? input.wcaId.trim().toUpperCase() : null,
    quiet: { enabled: flag(quiet.enabled, d.quiet.enabled), startHour: hour(quiet.startHour, d.quiet.startHour), endHour: hour(quiet.endHour, d.quiet.endHour) },
  };
}

/** WR luôn gửi cho mọi người; CR theo châu lục, NR theo quốc gia đã chọn. */
export function alertMatches(payload: AlertPayload, prefs: AlertPrefs): boolean {
  if (payload.kind === "record") {
    if (!prefs.types[payload.type] || prefs.disabledEvents.includes(payload.eventId) || !prefs.tags[payload.tag]) return false;
    if (payload.tag === "WR") return true;
    if (payload.tag === "CR") return payload.continentId !== null && prefs.continents.includes(payload.continentId);
    return payload.countryIso2 !== null && prefs.countries.includes(payload.countryIso2);
  }
  if (payload.kind === "comp-mine") return prefs.competitions.mine && prefs.wcaId !== null && prefs.wcaId === payload.wcaId;
  if (!prefs.countries.includes(payload.countryIso2)) return false;
  if (payload.kind === "comp-new") return prefs.competitions.announced;
  if (payload.kind === "comp-reg" || payload.kind === "comp-open") return prefs.competitions.registration;
  return prefs.competitions.start;
}

/** Giờ yên tĩnh theo giờ địa phương; khung có thể qua nửa đêm (22 đến 7). */
export function isAlertQuietHour(now: number, tzOffsetMinutes: number, quiet: QuietHours) {
  if (!quiet.enabled || quiet.startHour === quiet.endHour) return false;
  const local = new Date(now - tzOffsetMinutes * 60_000).getUTCHours();
  return quiet.startHour < quiet.endHour
    ? local >= quiet.startHour && local < quiet.endHour
    : local >= quiet.startHour || local < quiet.endHour;
}

export function formatAlertAttempt(eventId: string, type: RecordType, value: number): string {
  if (eventId === "333fm") return type === "single" ? String(value) : (value / 100).toFixed(2);
  if (eventId === "333mbf") {
    const missed = value % 100;
    const seconds = Math.floor(value / 100) % 100_000;
    const solved = 99 - Math.floor(value / 10_000_000) + missed;
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    return `${solved}/${solved + missed} ${clock}`;
  }
  const minutes = Math.floor(value / 6000);
  const rest = ((value % 6000) / 100).toFixed(2);
  return minutes > 0 ? `${minutes}:${rest.padStart(5, "0")}` : rest;
}

export type AlertText = { title: string; body: string; url: string };

const fillDate = (iso: string, locale: AlertLocale) => {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
};

export function alertUrl(payload: AlertPayload) {
  if (payload.kind === "record") return payload.competitionId ? `/wca/competitions/${encodeURIComponent(payload.competitionId)}` : "/wca";
  return `/wca/competitions/${encodeURIComponent(payload.competitionId)}`;
}

/** Nội dung hiển thị trong chuông và trong thông báo đẩy, theo ngôn ngữ người dùng. */
export function alertText(payload: AlertPayload, locale: AlertLocale): AlertText {
  const vi = locale === "vi";
  const url = alertUrl(payload);
  if (payload.kind === "record") {
    const scope = payload.tag === "WR" ? (vi ? "kỷ lục thế giới" : "World Record") : payload.tag === "CR" ? (vi ? "kỷ lục châu lục" : "Continental Record") : vi ? "kỷ lục quốc gia" : "National Record";
    const kind = payload.type === "single" ? (vi ? "single" : "single") : vi ? "average" : "average";
    const where = payload.countryIso2 ? ` (${payload.countryIso2})` : "";
    return {
      title: `${payload.tag}: ${alertEventName(payload.eventId)} ${kind}`,
      body: vi
        ? `${payload.personName}${where} phá ${scope} với ${formatAlertAttempt(payload.eventId, payload.type, payload.value)}${payload.competitionName ? ` tại ${payload.competitionName}` : ""}.`
        : `${payload.personName}${where} broke the ${scope} with ${formatAlertAttempt(payload.eventId, payload.type, payload.value)}${payload.competitionName ? ` at ${payload.competitionName}` : ""}.`,
      url,
    };
  }
  const place = [payload.city, payload.countryIso2].filter(Boolean).join(", ");
  const range = payload.startDate === payload.endDate ? fillDate(payload.startDate, locale) : `${fillDate(payload.startDate, locale)} – ${fillDate(payload.endDate, locale)}`;
  if (payload.kind === "comp-new")
    return {
      title: vi ? "Giải mới được công bố" : "New competition announced",
      body: `${payload.name}${place ? ` · ${place}` : ""} · ${range}`,
      url,
    };
  if (payload.kind === "comp-reg")
    return {
      title: vi
        ? payload.within === 1 ? "Sắp hết hạn đăng ký (trong 1 ngày)" : "Hạn đăng ký còn dưới 7 ngày"
        : payload.within === 1 ? "Registration closes within a day" : "Registration closes within 7 days",
      body: `${payload.name}${place ? ` · ${place}` : ""} · ${range}`,
      url,
    };
  if (payload.kind === "comp-open")
    return {
      title: vi ? "Sắp mở đăng ký (trong 1 ngày)" : "Registration opens within a day",
      body: `${payload.name}${place ? ` · ${place}` : ""} · ${range}`,
      url,
    };
  if (payload.kind === "comp-mine") {
    const days = payload.daysLeft;
    return {
      title: vi ? (days === 1 ? "Còn 1 ngày nữa đến giải bạn đã đăng ký" : `Còn ${days} ngày nữa đến giải bạn đã đăng ký`) : days === 1 ? "1 day until your competition" : `${days} days until your competition`,
      body: `${payload.name}${place ? ` · ${place}` : ""} · ${range}`,
      url,
    };
  }
  return {
    title: vi ? (payload.within === 1 ? "Giải diễn ra trong 1 ngày tới" : "Giải diễn ra trong 7 ngày tới") : payload.within === 1 ? "Competition starts within a day" : "Competition starts within 7 days",
    body: `${payload.name}${place ? ` · ${place}` : ""} · ${range}`,
    url,
  };
}

export function alertDigestText(count: number, locale: AlertLocale): AlertText {
  return locale === "vi"
    ? { title: "Cập nhật WCA mới", body: `${count} thông báo mới về kỷ lục và giải đấu.`, url: "/wca" }
    : { title: "New WCA updates", body: `${count} new notifications about records and competitions.`, url: "/wca" };
}

export function parseAlertPayload(raw: string): AlertPayload | null {
  try {
    const value = JSON.parse(raw) as { kind?: unknown };
    return value && typeof value === "object" && (value.kind === "record" || value.kind === "comp-new" || value.kind === "comp-reg" || value.kind === "comp-open" || value.kind === "comp-start" || value.kind === "comp-mine") ? (value as AlertPayload) : null;
  } catch {
    return null;
  }
}

/** Số ngày còn lại đến ngày bắt đầu (làm tròn lên, theo ngày UTC); null nếu giải đã bắt đầu. */
export function daysUntilStart(startDate: string, now: number): number | null {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  if (!Number.isFinite(start) || start <= now) return null;
  return Math.ceil((start - now) / 86_400_000);
}

/** Mốc đếm ngược nhỏ nhất còn bao phủ số ngày còn lại (vd còn 5 ngày thì mốc 7). */
export function mineCountdownWindow(daysLeft: number): MineCountdownDays | null {
  return MINE_COUNTDOWN_DAYS.find(window => daysLeft <= window) ?? null;
}
