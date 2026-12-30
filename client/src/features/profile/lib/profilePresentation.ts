import { formatNumber, localeOf } from "@/lib/locale";
import { formatSolveTime } from "@/lib/solveHistory";
import type { Language, Translate } from "@/lib/i18n";
import { formatWcaRecordValue } from "@/features/wca/lib/wcaRecords";

export { errorMessage } from "@/lib/apiError";
export { wcaEventName } from "@/lib/wcaEvents";

export type WcaRecordRow = {
  eventId: string;
  singleCentiseconds: number | null;
  averageCentiseconds: number | null;
  singleRanks: { world: number | null; continental: number | null; country: number | null };
  averageRanks: { world: number | null; continental: number | null; country: number | null };
};

export type WcaProfileData = {
  wcaId: string;
  name: string;
  countryName: string;
  countryIso2: string;
  avatarUrl: string | null;
  profileUrl: string;
  competitionCount: number;
  totalSolves: number;
  medals: { gold: number; silver: number; bronze: number; total: number };
  records: { national: number; continental: number; world: number; total: number };
  personalRecords: WcaRecordRow[];
};

export function formatWcaTime(centiseconds: number | null | undefined) {
  return centiseconds ? formatSolveTime(centiseconds * 10) : "—";
}

/** FMC đếm số bước và Multi-BLD có mã riêng của WCA, không phải phần trăm giây như các nội dung khác. */
export function wcaRecordText(eventId: string, field: "single" | "average", value: number | null | undefined) {
  return eventId === "333fm" || eventId === "333mbf" ? formatWcaRecordValue(eventId, field, value ?? null) : formatWcaTime(value);
}

export function rankSummary(ranks: WcaRecordRow["singleRanks"], language: Language) {
  const parts = [["TG", ranks.world], ["CL", ranks.continental], ["QG", ranks.country]].filter((item): item is [string, number] => typeof item[1] === "number");
  const locale = localeOf(language);
  return parts.length ? parts.map(([label, rank]) => `${label} #${formatNumber(rank, locale)}`).join(" · ") : "—";
}

export function rankParts(ranks: WcaRecordRow["singleRanks"], language: Language) {
  const locale = localeOf(language);
  const items: [string, number | null][] = [["TG", ranks.world], ["CL", ranks.continental], ["QG", ranks.country]];
  return items.flatMap(([label, rank]) => (typeof rank === "number" ? [`${label} #${formatNumber(rank, locale)}`] : []));
}

/** Độ dài hai thanh so sánh theo %, thanh ngắn hơn là kết quả nhanh hơn. */
export function compareBarWidths(timerMs: number | null, wcaMs: number | null) {
  if (timerMs === null || wcaMs === null) return null;
  const max = Math.max(timerMs, wcaMs);
  if (max <= 0) return null;
  return { timer: Math.round((timerMs / max) * 100), wca: Math.round((wcaMs / max) * 100) };
}

export function comparisonMessage(deltaMs: number | null, t: Translate) {
  if (deltaMs === null) return t("profile.compare.deltaMissing");
  if (deltaMs === 0) return t("profile.compare.deltaEqual");
  const difference = formatSolveTime(Math.abs(deltaMs));
  return deltaMs < 0
    ? t("profile.compare.timerFaster", { value: difference })
    : t("profile.compare.wcaFaster", { value: difference });
}
