/** Đoán podium giải WCA ở Việt Nam: kiểu dữ liệu, cách chấm điểm và danh hiệu, dùng chung client và server. */

export const PODIUM_COUNTRY = "VN";
export const PODIUM_SIZE = 3;
/** Đúng người đúng hạng; đúng người nhưng sai hạng; thưởng thêm khi trúng cả ba đúng thứ tự. */
export const EXACT_POINTS = 3;
export const ON_PODIUM_POINTS = 1;
export const PERFECT_BONUS = 2;
export const MAX_EVENT_POINTS = EXACT_POINTS * PODIUM_SIZE + PERFECT_BONUS;

export type PodiumPerson = { name: string; wcaId: string | null };
/** Một người trên podium thật: `position` là hạng chính thức (đồng hạng thì trùng số). */
export type PodiumPlace = PodiumPerson & { position: number };

/** Một người là một dòng: có WCA ID thì theo ID, người thi lần đầu thì theo tên. */
export function samePerson(left: PodiumPerson, right: PodiumPerson) {
  if (left.wcaId && right.wcaId) return left.wcaId === right.wcaId;
  return left.name.trim().toLocaleLowerCase("vi-VN") === right.name.trim().toLocaleLowerCase("vi-VN");
}

/** Điểm của một người ở dự đoán thứ `index` (0 là hạng nhất). */
export function pickPoints(pick: PodiumPerson, index: number, podium: readonly PodiumPlace[]): number {
  const found = podium.find(place => samePerson(place, pick));
  if (!found) return 0;
  return found.position === index + 1 ? EXACT_POINTS : ON_PODIUM_POINTS;
}

export function scorePodium(picks: readonly PodiumPerson[], podium: readonly PodiumPlace[]) {
  const each = picks.slice(0, PODIUM_SIZE).map((pick, index) => pickPoints(pick, index, podium));
  const perfect = each.length === PODIUM_SIZE && each.every(points => points === EXACT_POINTS);
  return { points: each.reduce((sum, points) => sum + points, 0) + (perfect ? PERFECT_BONUS : 0), perfect };
}

export const PODIUM_BADGES = ["perfect", "sharp", "seer"] as const;
export type PodiumBadge = (typeof PODIUM_BADGES)[number];
export const SHARP_POINTS = 30;
export const SEER_POINTS = 100;

/** Danh hiệu theo tổng điểm và số lần trúng trọn podium. */
export function podiumBadges(totals: { points: number; perfect: number }): { badge: PodiumBadge; count: number }[] {
  const badges: { badge: PodiumBadge; count: number }[] = [];
  if (totals.points >= SEER_POINTS) badges.push({ badge: "seer", count: totals.points });
  else if (totals.points >= SHARP_POINTS) badges.push({ badge: "sharp", count: totals.points });
  if (totals.perfect > 0) badges.push({ badge: "perfect", count: totals.perfect });
  return badges;
}

/**
 * Giờ khoá dự đoán: lúc vòng thi đầu tiên trong lịch bắt đầu. Giải chưa có lịch thì khoá từ 0 giờ
 * ngày khai mạc theo giờ Việt Nam.
 */
export function podiumLockAt(startDate: string, activities: readonly { code: string; startTime: string }[]) {
  const starts = activities
    .filter(activity => /^[a-z0-9]+-r\d+/.test(activity.code))
    .map(activity => Date.parse(activity.startTime))
    .filter(Number.isFinite);
  return starts.length ? Math.min(...starts) : Date.parse(`${startDate}T00:00:00+07:00`);
}
