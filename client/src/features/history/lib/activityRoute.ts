import { localDayKey } from "./practiceCalendar";

export const HISTORY_ACTIVITY_HREF = "/history?view=activity";

export function isHistoryActivityRoute(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.size === 1 && params.get("view") === "activity";
}

/** A date from the activity report opens the ordinary Results list. Invalid
 * dates (including rollover dates) are ignored; imports retain precedence. */
export function historyDayFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const day = params.get("day");
  if (params.size !== 1 || !day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const time = new Date(day + "T12:00:00").getTime();
  return Number.isFinite(time) && localDayKey(time) === day ? day : null;
}
