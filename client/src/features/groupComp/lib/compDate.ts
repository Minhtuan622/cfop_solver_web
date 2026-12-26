import { formatDate, localeOf } from "@/lib/locale";
import type { Language } from "@/contexts/LanguageContext";

const pad = (value: number) => String(value).padStart(2, "0");

/** Hôm nay theo giờ máy, dạng của ô chọn ngày. */
export function todayInput(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "2026-12-27" thành "27/12/2026" (tiếng Anh: "Dec 27, 2026"). */
export function compDateLabel(heldOn: string, language: Language) {
  const [year, month, day] = heldOn.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return heldOn;
  return formatDate(date, localeOf(language), language === "vi" ? { day: "2-digit", month: "2-digit", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" });
}
