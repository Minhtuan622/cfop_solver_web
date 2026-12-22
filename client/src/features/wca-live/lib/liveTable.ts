import { recordTone, type WcaLiveRow } from "@shared/wcaLive";

export const LIVE_VISIBLE_ROWS = 100;

export type LiveStat = { key: "average" | "best"; recordKey: "averageRecord" | "singleRecord" };

/** The stat that ranks the round comes first and is bold, like WCA Live. */
export function liveStats(attemptCount: number, sortBy: "average" | "best", eventId: string): LiveStat[] {
  const best: LiveStat = { key: "best", recordKey: "singleRecord" };
  const average: LiveStat = { key: "average", recordKey: "averageRecord" };
  if (attemptCount < 3 || eventId === "333mbf") return [best];
  return sortBy === "best" ? [best, average] : [average, best];
}

export function rankTone(row: WcaLiveRow): string {
  if (row.advancing) return "bg-tile-green text-on-tile";
  if (row.advancingQuestionable) return "bg-tile-yellow text-on-tile-light";
  return "text-muted";
}

const RECORD_TONES = {
  world: "bg-tile-red text-on-tile",
  continental: "bg-tile-yellow text-on-tile-light",
  national: "bg-tile-green text-on-tile",
  personal: "bg-surface-3 text-muted",
} as const;

export const recordClass = (tag: string) => RECORD_TONES[recordTone(tag)];

export function countryName(iso2: string | null, language: string): string {
  if (!iso2) return "";
  try {
    return new Intl.DisplayNames([language], { type: "region" }).of(iso2.toUpperCase()) ?? iso2;
  } catch {
    return iso2;
  }
}

export const hasResult = (row: WcaLiveRow) => row.attempts.some(attempt => attempt.text !== null);

/**
 * The projector board is drawn for a wide venue screen: rank, name, country and the two results take
 * 448px plus 39% of the width, and every attempt needs its own column of 30px digits (wider past a minute).
 */
export function projectorScale(width: number, attemptCount: number, rows: ReadonlyArray<{ attempts: ReadonlyArray<{ text: string | null }> }>): number {
  if (width <= 0) return 1;
  const long = rows.some(row => row.attempts.some(attempt => attempt.text?.includes(":")));
  return Math.min(1, width / ((448 + attemptCount * (long ? 165 : 125)) / 0.61));
}
