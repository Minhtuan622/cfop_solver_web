import { DAILY_UTC_OFFSET_HOURS, dailyDateKey } from "./dailyChallenge";

/** Cubing Awards: mỗi tháng (giờ Việt Nam) là một mùa giải, mùa đầu là tháng ra mắt. */
export const FIRST_AWARD_MONTH = "2026-12";

/** Giải web tự trao theo số liệu máy chủ tự kiểm được. */
export const DATA_AWARDS = ["fastest333", "fastest333oh", "diligent", "improved", "roomWins", "topPost"] as const;
/** Giải cộng đồng bình chọn: mỗi người một phiếu mỗi hạng mục. */
export const VOTE_AWARDS = ["inspire", "helper", "newcomer"] as const;
export type DataAward = (typeof DATA_AWARDS)[number];
export type VoteAward = (typeof VOTE_AWARDS)[number];
export type AwardCategory = DataAward | VoteAward;

export function isVoteAward(value: string): value is VoteAward {
  return (VOTE_AWARDS as readonly string[]).includes(value);
}

/** Số ngày chơi Thử thách ngày tối thiểu để được xét "Chăm chỉ nhất". */
export const MIN_DILIGENT_DAYS = 5;
/** Số lượt 3x3 Thử thách ngày tối thiểu ở cả hai tháng để được xét "Tiến bộ nhất". */
export const MIN_IMPROVED_SOLVES = 5;
export const MIN_ROOM_WINS = 3;
export const MIN_POST_REACTIONS = 3;
/** Người thắng giải bình chọn phải được ít nhất từng này phiếu. */
export const MIN_VOTES = 2;
/** Tài khoản đủ tuổi này mới được bỏ phiếu, để khỏi lập tài khoản ảo bầu cho nhau. */
export const MIN_VOTER_AGE_DAYS = 3;
/** "Tân binh triển vọng" chỉ dành cho tài khoản tạo trong chừng này ngày tính tới cuối tháng. */
export const NEWCOMER_MAX_DAYS = 60;
/** Chốt giải sau khi tháng kết thúc chừng này, để lượt Thử thách ngày nộp muộn vẫn được tính. */
export const AWARD_CLOSE_GRACE_MS = 15 * 60_000;

const DAY_MS = 86_400_000;

export function awardMonth(now: number | Date = Date.now()) {
  return dailyDateKey(now).slice(0, 7);
}

function shiftMonth(month: string, by: number) {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7);
}

export const previousMonth = (month: string) => shiftMonth(month, -1);
export const nextMonth = (month: string) => shiftMonth(month, 1);

/** Lúc tháng bắt đầu: 00:00 ngày 1, giờ Việt Nam. */
export function monthStartsAt(month: string) {
  return Date.parse(`${month}-01T00:00:00Z`) - DAILY_UTC_OFFSET_HOURS * 3_600_000;
}

export function monthEndsAt(month: string) {
  return monthStartsAt(nextMonth(month));
}

/** Khoảng khoá ngày (YYYY-MM-DD) của một tháng, so sánh chuỗi được. */
export function monthDateRange(month: string) {
  return { from: `${month}-01`, to: `${month}-31` };
}

/** Các tháng đã đủ điều kiện chốt giải, cũ trước. */
export function finishedAwardMonths(now: number = Date.now()) {
  const months: string[] = [];
  for (let month = FIRST_AWARD_MONTH; monthEndsAt(month) + AWARD_CLOSE_GRACE_MS <= now; month = nextMonth(month)) months.push(month);
  return months;
}

export function accountAgeDays(createdAt: Date, at: number) {
  return (at - createdAt.getTime()) / DAY_MS;
}
