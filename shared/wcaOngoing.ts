const ONGOING_WINDOW_DAYS = 14;

function shiftIsoDate(isoDate: string, days: number): string {
  const shifted = new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 24 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

/**
 * The WCA API's `start`/`end` bounds are about a competition's own dates, so asking for
 * today..today only returns one-day events. A wide window around today catches multi-day
 * competitions too; callers then keep those whose dates actually include today.
 */
export function ongoingQueryWindow(today: string): { start: string; end: string } {
  return { start: shiftIsoDate(today, -ONGOING_WINDOW_DAYS), end: shiftIsoDate(today, ONGOING_WINDOW_DAYS) };
}

export function isRunningOn(competition: { startDate: string; endDate: string }, today: string): boolean {
  return competition.startDate <= today && competition.endDate >= today;
}
