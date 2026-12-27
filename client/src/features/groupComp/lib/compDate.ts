import { formatDate, localeOf } from "@/lib/locale";
import type { Language } from "@/contexts/LanguageContext";

const pad = (value: number) => String(value).padStart(2, "0");

/** Hôm nay theo giờ máy, dạng của ô chọn ngày. */
export function todayInput(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "2026-12-27" thành "27/12/2026" (tiếng Anh: "Dec 27, 2026"). */
export function compDateLabel(heldOn: string, language: Language) {
  // A competition date is a calendar day, not a local timestamp. Do not
  // normalize legacy impossible dates or let Date map years 0–99 to 1900–1999.
  if (heldOn.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(heldOn)) return heldOn;
  const [year, month, day] = heldOn.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return heldOn;
  const common: Intl.DateTimeFormatOptions = { year: "numeric", timeZone: "UTC", ...(year === 0 ? { era: "short" } : {}) };
  return formatDate(date, localeOf(language), language === "vi" ? { ...common, day: "2-digit", month: "2-digit" } : { ...common, day: "numeric", month: "short" });
}
