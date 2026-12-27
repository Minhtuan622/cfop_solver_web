/**
 * Giải CLB offline: câu lạc bộ (nhóm) tổ chức tại chỗ, người ghi nhập thời gian, web tính và xếp hạng theo luật WCA.
 * Đây là giải không chính thức, kết quả không vào WCA.
 */
import { toCentis } from "./wcaAverage";
import { TIMER_EVENT_IDS, type TimerEventId } from "./timerEvents";

export const COMP_NAME_MIN = 2;
export const COMP_NAME_MAX = 80;
export const COMP_COMPETITOR_NAME_MAX = 40;
/** Số giải tối đa mỗi nhóm giữ lại; muốn tạo thêm thì xoá giải cũ. */
export const COMPS_PER_GROUP = 50;
export const COMP_COMPETITORS_MAX = 100;
/** Số tên thêm được trong một lần. */
export const COMP_NAMES_PER_CALL = 50;
/** Một lượt dài nhất nhập được: 2 giờ. */
export const COMP_ATTEMPT_MAX_MS = 2 * 60 * 60 * 1000;

export const COMP_FORMATS = ["ao5", "mo3", "bo3"] as const;
export type CompFormat = (typeof COMP_FORMATS)[number];
export const COMP_PENALTIES = ["none", "+2", "DNF", "DNS"] as const;
export type CompPenalty = (typeof COMP_PENALTIES)[number];
/** `ms` là thời gian trên đồng hồ, chưa cộng +2. DNF, DNS thì ms bằng 0. */
export type CompAttempt = { ms: number; penalty: CompPenalty };
/** Một ô chưa nhập là null. */
export type CompAttempts = (CompAttempt | null)[];

/** Nội dung tính bằng thời gian; FMC (số nước) và MBLD (điểm) không có trong giải CLB. */
export type CompEventId = Exclude<TimerEventId, "333fm" | "333mbf">;
export const COMP_EVENT_IDS = TIMER_EVENT_IDS.filter((id): id is CompEventId => id !== "333fm" && id !== "333mbf");
export type CompEvent = { eventId: CompEventId; format: CompFormat };

export function isCompEventId(value: unknown): value is CompEventId {
  return (COMP_EVENT_IDS as readonly unknown[]).includes(value);
}

/** Thể thức mặc định như WCA: 6×6, 7×7 lấy Mo3; bịt mắt lấy lượt tốt nhất trong 3; còn lại Ao5. */
export function defaultCompFormat(eventId: CompEventId): CompFormat {
  if (eventId === "666" || eventId === "777") return "mo3";
  if (eventId === "333bf" || eventId === "444bf" || eventId === "555bf") return "bo3";
  return "ao5";
}

export const attemptCount = (format: CompFormat) => (format === "ao5" ? 5 : 3);

const TEN_MINUTES_CENTIS = 60_000;
/** Luật WCA 9f2: từ 10 phút trở lên thì làm tròn tới giây. */
const overTenMinutes = (centis: number) => (centis >= TEN_MINUTES_CENTIS ? Math.round(centis / 100) * 100 : centis);

/** Kết quả một lượt, tính bằng phần trăm giây (đã cắt như WCA và cộng +2); null là DNF hay DNS. */
export function attemptCentis(attempt: CompAttempt): number | null {
  if (attempt.penalty === "DNF" || attempt.penalty === "DNS") return null;
  return overTenMinutes(toCentis(attempt.ms) + (attempt.penalty === "+2" ? 200 : 0));
}

export function sameAttempt(a: CompAttempt | null | undefined, b: CompAttempt | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.ms === b.ms && a.penalty === b.penalty;
}

/**
 * Gộp các ô một người ghi vừa sửa vào bản đang lưu. `base` là giờ người đó thấy lúc bắt đầu nhập.
 * Ô họ không đổi thì giữ bản đang lưu. Ô họ đổi mà người khác cũng đã đổi khác đi thì trả null (xung đột).
 * Giữ các ô ngoài thể thức hiện tại: khi đổi Ao5 sang Mo3/Bo3, các lượt 4–5 có thể được phục hồi khi đổi lại Ao5.
 */
export function mergeAttempts(count: number, current: CompAttempts, base: CompAttempts, next: CompAttempts): CompAttempts | null {
  const merged: CompAttempts = [];
  for (let index = 0; index < count; index += 1) {
    const stored = current[index] ?? null;
    const seen = base[index] ?? null;
    const wanted = next[index] ?? null;
    if (sameAttempt(wanted, seen)) merged.push(stored);
    else if (sameAttempt(stored, seen) || sameAttempt(stored, wanted)) merged.push(wanted);
    else return null;
  }
  return [...merged, ...current.slice(count)];
}

const sameName = (name: string) => name.toLocaleLowerCase("vi");

/** Những tên chưa có trong giải (không phân biệt hoa thường), bỏ cả tên lặp trong chính danh sách thêm. */
export function newCompetitorNames(existing: readonly string[], names: readonly string[]): string[] {
  const taken = new Set(existing.map(sameName));
  return names.filter(name => {
    const key = sameName(name);
    if (taken.has(key)) return false;
    taken.add(key);
    return true;
  });
}

export type CompSummary = {
  /** Số lượt đã nhập. */
  entered: number;
  /** Lượt tốt nhất (phần trăm giây); null khi chưa có lượt nào hợp lệ. */
  best: number | null;
  /** Ao5 hoặc Mo3 (phần trăm giây); null là DNF; undefined khi thể thức không lấy trung bình hoặc chưa đủ lượt. */
  average: number | null | undefined;
};

export function compSummary(format: CompFormat, attempts: CompAttempts): CompSummary {
  const count = attemptCount(format);
  const entered = attempts.slice(0, count).filter((attempt): attempt is CompAttempt => attempt != null);
  const values = entered.map(attemptCentis);
  const valid = values.filter((value): value is number => value !== null).sort((a, b) => a - b);
  const best = valid[0] ?? null;
  if (format === "bo3" || entered.length < count) return { entered: entered.length, best, average: undefined };
  // Ao5 bỏ lượt nhanh nhất và chậm nhất nên chịu được một DNF; Mo3 có DNF là DNF.
  const allowedDnf = format === "ao5" ? 1 : 0;
  if (count - valid.length > allowedDnf) return { entered: entered.length, best, average: null };
  const counted = format === "ao5" ? valid.slice(1, 4) : valid;
  const mean = Math.round(counted.reduce((sum, value) => sum + value, 0) / counted.length);
  return { entered: entered.length, best, average: overTenMinutes(mean) };
}

/**
 * Xếp hạng theo luật WCA 9f: Ao5, Mo3 so trung bình, bằng nhau thì so lượt tốt nhất; Bo3 so lượt tốt nhất.
 * DNF đứng sau mọi kết quả hợp lệ. Bằng nhau thì cùng hạng.
 * Ao5/Mo3 phải đủ lượt để có trung bình (kể cả DNF). Bo3 có thể xếp theo
 * lượt hợp lệ tốt nhất hiện tại; chưa đủ lượt và chưa có lượt hợp lệ thì
 * chưa có hạng. Các dòng chưa có kết quả vẫn hiện sau những dòng có hạng.
 */
export function rankStandings<T extends { name: string; attempts: CompAttempts }>(format: CompFormat, rows: readonly T[]) {
  const worst = Number.MAX_SAFE_INTEGER;
  const scored = rows.map(row => {
    const summary = compSummary(format, row.attempts);
    // Undefined average means incomplete, not a completed DNF. A best-of
    // round can already have a provisional result after one valid attempt.
    const rankable = format === "bo3"
      ? summary.best !== null || summary.entered === attemptCount(format)
      : summary.average !== undefined;
    const primary = format === "bo3" ? summary.best ?? worst : summary.average ?? worst;
    return { ...row, summary, rankable, primary, secondary: summary.best ?? worst };
  });
  scored.sort((a, b) =>
    Number(!a.rankable) - Number(!b.rankable)
    || Number(a.summary.entered === 0) - Number(b.summary.entered === 0)
    || a.primary - b.primary
    || a.secondary - b.secondary
    || a.name.localeCompare(b.name, "vi"));
  let rank = 0;
  return scored.map(({ primary, secondary, rankable, ...row }, index) => {
    const previous = scored[index - 1];
    if (!previous || previous.primary !== primary || previous.secondary !== secondary) rank = index + 1;
    return { ...row, rank: rankable ? rank : null };
  });
}

/** Phần trăm giây thành chữ: "9.50", "1:02.34", từ 10 phút trở lên chỉ tới giây "10:23". */
export function formatCentis(centis: number): string {
  const minutes = Math.floor(centis / 6000);
  const seconds = Math.floor(centis / 100) % 60;
  const hundredths = String(centis % 100).padStart(2, "0");
  if (!minutes) return `${seconds}.${hundredths}`;
  const text = `${minutes}:${String(seconds).padStart(2, "0")}`;
  return centis >= TEN_MINUTES_CENTIS ? text : `${text}.${hundredths}`;
}

/** Một lượt đã nhập: "12.34", "14.34+" (đã cộng +2), "DNF", "DNS". */
export function formatAttempt(attempt: CompAttempt): string {
  const centis = attemptCentis(attempt);
  if (centis === null) return attempt.penalty;
  return `${formatCentis(centis)}${attempt.penalty === "+2" ? "+" : ""}`;
}
