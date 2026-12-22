import type { Language } from "@/contexts/LanguageContext";

/** Locale dùng để hiện ngày, giờ và số theo ngôn ngữ đang chọn (không theo máy). */
export const localeOf = (language: Language): "vi-VN" | "en-US" => (language === "vi" ? "vi-VN" : "en-US");

type When = number | string | Date;
type DateOptions = Intl.DateTimeFormatOptions;

// Dựng Intl.DateTimeFormat/NumberFormat tốn vài chục micro giây mỗi lần, cộng lại thành giật khi
// vẽ danh sách dài: mỗi cặp locale + tuỳ chọn chỉ dựng một lần.
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const numberFormats = new Map<string, Intl.NumberFormat>();

const DATE_FIELDS = ["weekday", "year", "month", "day"] as const;
const TIME_FIELDS = ["dayPeriod", "hour", "minute", "second", "fractionalSecondDigits"] as const;
const DATE_DEFAULTS: DateOptions = { year: "numeric", month: "numeric", day: "numeric" };
const TIME_DEFAULTS: DateOptions = { hour: "numeric", minute: "numeric", second: "numeric" };

/** Bù các trường mặc định đúng như `toLocaleDateString` / `toLocaleTimeString` / `toLocaleString`. */
function withDefaults(kind: "date" | "time" | "dateTime", options: DateOptions): DateOptions {
  if (options.dateStyle || options.timeStyle) return options;
  const has = (fields: readonly (keyof DateOptions)[]) => fields.some(field => options[field] !== undefined);
  if (kind === "date") return has(DATE_FIELDS) ? options : { ...options, ...DATE_DEFAULTS };
  if (kind === "time") return has(TIME_FIELDS) ? options : { ...options, ...TIME_DEFAULTS };
  return has(DATE_FIELDS) || has(TIME_FIELDS) ? options : { ...options, ...DATE_DEFAULTS, ...TIME_DEFAULTS };
}

function format(kind: "date" | "time" | "dateTime", value: When, locale: string, options: DateOptions) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid Date";
  const key = `${kind}|${locale}|${JSON.stringify(options)}`;
  let formatter = dateFormats.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, withDefaults(kind, options));
    dateFormats.set(key, formatter);
  }
  return formatter.format(date);
}

export const formatDate = (value: When, locale: string, options: DateOptions = {}) => format("date", value, locale, options);
export const formatTime = (value: When, locale: string, options: DateOptions = {}) => format("time", value, locale, options);
export const formatDateTime = (value: When, locale: string, options: DateOptions = {}) => format("dateTime", value, locale, options);

export function numberFormatter(locale: string, options: Intl.NumberFormatOptions = {}) {
  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = numberFormats.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormats.set(key, formatter);
  }
  return formatter;
}

export const formatNumber = (value: number, locale: string, options: Intl.NumberFormatOptions = {}) =>
  numberFormatter(locale, options).format(value);
