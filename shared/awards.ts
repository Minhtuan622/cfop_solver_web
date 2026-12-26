import { DAILY_EVENTS, DAILY_UTC_OFFSET_HOURS, dailyDateKey, type DailyEventId } from "./dailyChallenge";

/** Cubing Awards là giải năm (giờ Việt Nam), mùa đầu là năm ra mắt. */
export const FIRST_AWARD_YEAR = 2026;
/** Bầu chọn mở từ 1/1 năm sau và kéo dài chừng này ngày. */
export const VOTING_DAYS = 15;

export type FastestAward = `fastest${DailyEventId}`;
export const FASTEST_AWARDS: readonly FastestAward[] = DAILY_EVENTS.map(eventId => `fastest${eventId}` as const);
/** Các giải web tự trao còn lại, ngoài giải nhanh nhất từng nội dung. */
export const ACTIVITY_AWARDS = ["diligent", "improved", "roomWins", "topPost"] as const;
export type DataAward = FastestAward | (typeof ACTIVITY_AWARDS)[number];

/** Giải bầu chọn, chia hai nhóm cho trang dễ xem. */
export const PEOPLE_AWARDS = ["cuber", "vncuber", "breakthrough", "female", "creator", "contributor", "moment"] as const;
export const CUBE_AWARDS = ["cube3x3", "cubeBudget", "cube2x2", "cubePyraminx"] as const;
export const VOTE_AWARDS = [...PEOPLE_AWARDS, ...CUBE_AWARDS] as const;
export type VoteAward = (typeof VOTE_AWARDS)[number];
export type AwardCategory = DataAward | VoteAward;

export function fastestEvent(category: string): DailyEventId | null {
  const eventId = category.startsWith("fastest") ? category.slice("fastest".length) : "";
  return (DAILY_EVENTS as readonly string[]).includes(eventId) ? (eventId as DailyEventId) : null;
}

/** Số ngày chơi Thử thách ngày tối thiểu để được xét "Chăm chỉ nhất". */
export const MIN_DILIGENT_DAYS = 5;
/** "Tiến bộ nhất" so trung bình từng này lượt 3x3 đầu năm với từng này lượt cuối năm ở Thử thách ngày. */
export const IMPROVED_WINDOW = 10;
export const MIN_ROOM_WINS = 3;
export const MIN_POST_REACTIONS = 3;
/** Người thắng giải bầu chọn phải được ít nhất từng này phiếu. */
export const MIN_VOTES = 2;
/** Tài khoản đủ tuổi này mới được bỏ phiếu, để khỏi lập tài khoản ảo. */
export const MIN_VOTER_AGE_DAYS = 3;
export const MAX_NOMINEES = 20;
/** Chưa liên kết Google, Facebook hay WCA thì phải chơi Thử thách ngày từ từng này ngày mới được bỏ phiếu. */
export const MIN_VOTER_DAILY_DAYS = 3;

/** Huy hiệu cho người đi bầu: đã bỏ phiếu, và có phiếu trúng người thắng. Không nằm trong bảng vinh danh. */
export type VoterBadge = "voter" | "oracle";

const DAY_MS = 86_400_000;

export function awardYear(now: number | Date = Date.now()) {
  return Number(dailyDateKey(now).slice(0, 4));
}

/** Lúc năm bắt đầu: 00:00 ngày 1/1, giờ Việt Nam. */
export function yearStartsAt(year: number) {
  return Date.UTC(year, 0, 1) - DAILY_UTC_OFFSET_HOURS * 3_600_000;
}

export const votingOpensAt = (year: number) => yearStartsAt(year + 1);
export const votingClosesAt = (year: number) => votingOpensAt(year) + VOTING_DAYS * DAY_MS;

/** Mùa đang hiện: năm trước cho tới khi đóng bầu chọn, sau đó là năm nay. */
export function currentAwardYear(now: number = Date.now()) {
  const year = awardYear(now);
  if (year - 1 >= FIRST_AWARD_YEAR && now < votingClosesAt(year - 1)) return year - 1;
  return Math.max(year, FIRST_AWARD_YEAR);
}

export function votingOpen(year: number, now: number = Date.now()) {
  return now >= votingOpensAt(year) && now < votingClosesAt(year);
}

/** Các năm đã đóng bầu chọn, cũ trước. */
export function finishedAwardYears(now: number = Date.now()) {
  const years: number[] = [];
  for (let year = FIRST_AWARD_YEAR; votingClosesAt(year) <= now; year += 1) years.push(year);
  return years;
}

/** Khoảng khoá ngày (YYYY-MM-DD) của một năm, so sánh chuỗi được. */
export function yearDateRange(year: number) {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function accountAgeDays(createdAt: Date, at: number) {
  return (at - createdAt.getTime()) / DAY_MS;
}
