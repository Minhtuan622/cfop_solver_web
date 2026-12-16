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

const HOUR_MS = 60 * 60 * 1000;

/**
 * Ngày hôm nay ở nơi tổ chức giải. Danh sách giải của WCA không kèm múi giờ nên ước theo
 * kinh độ (15° một giờ, kẹp trong UTC−12..UTC+14). Lệch một hai giờ so với múi giờ thật
 * vẫn đúng ngày ở hầu hết thời điểm, còn lấy ngày theo máy người xem có thể lệch cả ngày.
 * Không có kinh độ thì dùng ngày của người xem như trước.
 */
export function venueToday(now: Date, longitude: number | null | undefined, viewerToday: string): string {
  if (typeof longitude !== "number" || !Number.isFinite(longitude)) return viewerToday;
  const offsetHours = Math.min(14, Math.max(-12, Math.round(longitude / 15)));
  return new Date(now.getTime() + offsetHours * HOUR_MS).toISOString().slice(0, 10);
}

type DatedCompetition = { startDate: string; endDate: string; longitude?: number | null };

/** Giải đang diễn ra theo ngày ở nơi tổ chức. */
export function isRunningAt(competition: DatedCompetition, now: Date, viewerToday: string): boolean {
  return isRunningOn(competition, venueToday(now, competition.longitude, viewerToday));
}

/** Giải đã bắt đầu theo ngày ở nơi tổ chức. */
export function hasStartedAt(competition: DatedCompetition, now: Date, viewerToday: string): boolean {
  return competition.startDate <= venueToday(now, competition.longitude, viewerToday);
}

/** Giải đã kết thúc theo ngày ở nơi tổ chức (ngày cuối đã qua). */
export function hasEndedAt(competition: DatedCompetition, now: Date, viewerToday: string): boolean {
  return competition.endDate < venueToday(now, competition.longitude, viewerToday);
}

/** Một năm gần nhất khi lọc theo một nước, 60 ngày khi xem cả thế giới (đỡ phải tải hàng nghìn giải). */
const PAST_WINDOW_DAYS_COUNTRY = 365;
const PAST_WINDOW_DAYS_WORLD = 60;

/**
 * Khoảng ngày để lấy các giải vừa diễn ra gần đây, kết thúc ở ngày hôm qua.
 * WCA lọc `start`/`end` theo ngày của giải nên giải kết thúc hôm qua vẫn nằm trong khoảng.
 */
export function recentPastQueryWindow(today: string, hasCountry: boolean): { start: string; end: string } {
  const days = hasCountry ? PAST_WINDOW_DAYS_COUNTRY : PAST_WINDOW_DAYS_WORLD;
  return { start: shiftIsoDate(today, -days), end: shiftIsoDate(today, -1) };
}

/** Giải đã kết thúc (theo ngày ở nơi tổ chức), không tính giải bị huỷ, mới kết thúc xếp trước. */
export function recentPastCompetitions<T extends DatedCompetition & { status?: string; id: string }>(
  competitions: readonly T[],
  now: Date,
  viewerToday: string
): T[] {
  return competitions
    .filter(competition => competition.status === "approved" && hasEndedAt(competition, now, viewerToday))
    .sort((a, b) => b.endDate.localeCompare(a.endDate) || b.startDate.localeCompare(a.startDate) || a.id.localeCompare(b.id));
}
