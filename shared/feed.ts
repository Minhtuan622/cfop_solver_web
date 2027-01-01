import { isTimerEventId, type TimerEventId } from "./timerEvents";

/** Kỷ lục được tự đăng lên bảng tin. ao50/ao100 ít ai quan tâm nên không đăng. */
export const FEED_RECORD_KEYS = ["single", "ao5", "ao12"] as const;
export type FeedRecordKey = (typeof FEED_RECORD_KEYS)[number];

/** Nội dung có thể tự đăng PB: bỏ FMC và MBLD vì điểm của chúng không phải thời gian. */
export const FEED_RECORD_EVENTS = [
  "222", "333", "333oh", "333bf", "444", "444bf", "555", "555bf", "666", "777",
  "pyram", "skewb", "minx", "fto", "sq1", "clock",
] as const satisfies readonly TimerEventId[];

/** Chỉ đăng PB khi đã có ít nhất chừng này lần giải trước đó, tránh "PB" của mấy lần giải đầu. */
export const FEED_RECORD_MIN_HISTORY = 25;
/** Kỷ lục dưới mức này là lượt bấm nhầm (chạm hai lần liền), không đăng lên bảng tin. */
export const FEED_RECORD_MIN_MS = 100;

/** Các mốc chuỗi ngày thử thách hằng ngày được tự đăng. */
export const FEED_STREAK_MILESTONES = [7, 30, 100, 365] as const;

export const FEED_TEXT_MAX = 500;
export const FEED_COMMENT_MAX = 500;
/** Số ảnh tối đa đính kèm một bài. */
export const FEED_IMAGES_MAX = 4;
/** Mỗi ảnh sau khi trình duyệt thu nhỏ (cạnh dài tối đa 1600px) và nén lại. */
export const FEED_IMAGE_MAX_BYTES = 800 * 1024;
export const FEED_IMAGE_MAX_DATA_URL_LENGTH = Math.ceil(FEED_IMAGE_MAX_BYTES / 3) * 4 + 64;
/** Cạnh dài ảnh trình duyệt thu về trước khi gửi. */
export const FEED_IMAGE_LONG_SIDE = 1600;

/** Cảm xúc thả cho bài. "like" là nút Thích quen thuộc. */
export const FEED_REACTIONS = ["like", "haha", "wow"] as const;
export type FeedReaction = (typeof FEED_REACTIONS)[number];
export type FeedReactionCounts = Record<FeedReaction, number>;
export const FEED_REACTION_EMOJI: Record<FeedReaction, string> = { like: "❤️", haha: "😆", wow: "😮" };

export function emptyReactionCounts(): FeedReactionCounts {
  return { like: 0, haha: 0, wow: 0 };
}

export function isFeedReaction(value: unknown): value is FeedReaction {
  return (FEED_REACTIONS as readonly unknown[]).includes(value);
}

/** Bình chọn trong bài: 2 đến 4 lựa chọn, mỗi lựa chọn tối đa 80 ký tự. */
export const FEED_POLL_MIN_OPTIONS = 2;
export const FEED_POLL_MAX_OPTIONS = 4;
export const FEED_POLL_OPTION_MAX = 80;

/** Số người nhắc tên được trong một bình luận. */
export const FEED_MENTIONS_MAX = 10;
export type FeedMention = { id: number; name: string };

/** Đọc lại danh sách nhắc tên đã lưu, bỏ mục hỏng. */
export function parseFeedMentions(value: unknown): FeedMention[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    const data = record(item);
    const id = finite(data?.id);
    return data && id !== null && id > 0 && typeof data.name === "string" && data.name ? [{ id, name: data.name }] : [];
  }).slice(0, FEED_MENTIONS_MAX);
}

/** Chỉ giữ người còn được nhắc "@Tên" trong nội dung (người dùng có thể đã xoá chữ đó đi). */
export function mentionsInText(text: string, mentions: readonly FeedMention[]): FeedMention[] {
  const seen = new Set<number>();
  return mentions.filter(mention => {
    if (seen.has(mention.id) || !text.includes(`@${mention.name}`)) return false;
    seen.add(mention.id);
    return true;
  });
}

/**
 * Chia nội dung thành đoạn chữ thường và đoạn nhắc tên để hiện thành liên kết.
 * Tên dài khớp trước để "@Minh Tuấn" không bị cắt thành "@Minh".
 */
export function splitMentions(text: string, mentions: readonly FeedMention[]): ({ text: string } | { text: string; mention: FeedMention })[] {
  const ordered = [...mentions].sort((a, b) => b.name.length - a.name.length);
  const parts: ({ text: string } | { text: string; mention: FeedMention })[] = [];
  let rest = text;
  while (rest) {
    let best: { index: number; mention: FeedMention } | null = null;
    for (const mention of ordered) {
      const index = rest.indexOf(`@${mention.name}`);
      if (index >= 0 && (!best || index < best.index)) best = { index, mention };
    }
    if (!best) {
      parts.push({ text: rest });
      break;
    }
    if (best.index > 0) parts.push({ text: rest.slice(0, best.index) });
    const token = `@${best.mention.name}`;
    parts.push({ text: token, mention: best.mention });
    rest = rest.slice(best.index + token.length);
  }
  return parts;
}

export type FeedPbRecord = { record: FeedRecordKey; valueMs: number };
/** Một bài PB gộp mọi kỷ lục của một nội dung trong ngày: record/valueMs là kỷ lục đứng đầu, more là các kỷ lục còn lại. */
export type FeedPbDetails = FeedPbRecord & { eventId: TimerEventId; more?: FeedPbRecord[] };
export type FeedCompetitionDetails = { roomName: string; eventId: string; format: string; rank: number; players: number; scoreMs: number | null };
export type FeedStreakDetails = { days: number };

/** Lần giải gắn vào bài: lấy từ lịch sử bấm giờ của người đăng. */
export const FEED_SOLVE_SCRAMBLE_MAX = 800;
export const FEED_SOLVE_SOLUTION_MAX = 2500;
export const FEED_SOLVE_PENALTIES = ["none", "+2", "DNF"] as const;
export type FeedSolvePenalty = (typeof FEED_SOLVE_PENALTIES)[number];
export const FEED_SOLVE_SOURCES = ["smartcube", "video"] as const;
export type FeedSolveSource = (typeof FEED_SOLVE_SOURCES)[number];

/** Nguồn do người đăng cung cấp, không phải xác minh độ chính xác của dữ liệu. */
export function feedSolveSource(source: unknown, eventId: unknown, elapsedMs: number): FeedSolveSource | undefined {
  if (source === "smartcube") return source;
  if (source === "video" && eventId === "333" && elapsedMs > 0 && elapsedMs <= 24 * 60 * 60 * 1000) return source;
  return undefined;
}
export type FeedSolveSplit = { phase: string; ms: number };
export type FeedSolveDetails = {
  eventId: TimerEventId;
  elapsedMs: number;
  penalty: FeedSolvePenalty;
  scramble: string;
  /** Cách giải thu được từ khối thông minh hay người giải tự nhập; trống nếu không có. */
  solution: string;
  moves: number;
  splits: FeedSolveSplit[];
  /** Chỉ có ở lượt chia sẻ mới với nguồn ghi rõ; lời giải theo khung WCA. */
  source?: FeedSolveSource;
  /** Người đăng muốn được góp ý lượt này. */
  askFeedback?: boolean;
};
/** Chỉ chữ ký hiệu nước xoay, để scramble và lời giải không mang theo thứ gì lạ. */
export const FEED_SOLVE_SAFE_TEXT = /^[A-Za-z0-9'+\-(),/{}\s]*$/;

/** Thời gian tính điểm của lần giải: +2 cộng thêm hai giây, DNF không có thời gian. */
export function feedSolveResultMs(solve: Pick<FeedSolveDetails, "elapsedMs" | "penalty">) {
  return solve.penalty === "DNF" ? null : solve.elapsedMs + (solve.penalty === "+2" ? 2000 : 0);
}

export type FeedAchievement =
  | ({ kind: "pb" } & FeedPbDetails)
  | ({ kind: "competition" } & FeedCompetitionDetails)
  | ({ kind: "streak" } & FeedStreakDetails)
  | ({ kind: "solve" } & FeedSolveDetails)
  /** Chia sẻ lại một bài khác; bài gốc đi kèm riêng vì người xem có thể không còn xem được nó. */
  | { kind: "share"; postId: number }
  | { kind: "text" };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function pbRecord(value: unknown): FeedPbRecord | null {
  const data = record(value);
  const valueMs = finite(data?.valueMs);
  if (!data || valueMs === null || valueMs <= 0 || !(FEED_RECORD_KEYS as readonly unknown[]).includes(data.record)) return null;
  return { record: data.record as FeedRecordKey, valueMs };
}

/** Mọi kỷ lục trong một bài PB, mỗi loại một lần, theo thứ tự single, ao5, ao12. */
export function feedPbRecords(details: unknown): FeedPbRecord[] {
  const data = record(details);
  const head = pbRecord(data);
  if (!head) return [];
  const all = [head, ...(Array.isArray(data!.more) ? data!.more.flatMap(item => pbRecord(item) ?? []) : [])];
  return FEED_RECORD_KEYS.flatMap(key => all.find(item => item.record === key) ?? []);
}

function pbDetails(eventId: TimerEventId, records: readonly FeedPbRecord[]): FeedPbDetails {
  const [head, ...more] = records;
  return { record: head!.record, eventId, valueMs: head!.valueMs, ...(more.length ? { more } : {}) };
}

/**
 * Gộp một kỷ lục mới vào bài PB trong ngày. Trả về null khi không có gì tốt hơn cái đã ghi,
 * để bài không bị sửa vô ích.
 */
export function mergeFeedPb(previous: unknown, next: FeedPbDetails): FeedPbDetails | null {
  const records = feedPbRecords(previous);
  const existing = records.find(item => item.record === next.record);
  if (existing && existing.valueMs <= next.valueMs) return null;
  const merged = [...records.filter(item => item.record !== next.record), { record: next.record, valueMs: next.valueMs }];
  return pbDetails(next.eventId, FEED_RECORD_KEYS.flatMap(key => merged.find(item => item.record === key) ?? []));
}

/** Đọc lại details đã lưu, bỏ qua dữ liệu hỏng: bài lỗi hiện như bài chỉ có lời nhắn. */
export function parseFeedAchievement(kind: string, details: unknown): FeedAchievement {
  const data = record(details);
  if (kind === "pb" && data) {
    const records = feedPbRecords(data);
    if (isTimerEventId(data.eventId) && records.length) return { kind: "pb", ...pbDetails(data.eventId, records) };
  }
  if (kind === "competition" && data) {
    const rank = finite(data.rank);
    const players = finite(data.players);
    if (typeof data.roomName === "string" && typeof data.eventId === "string" && rank !== null && players !== null)
      return {
        kind: "competition",
        roomName: data.roomName,
        eventId: data.eventId,
        format: typeof data.format === "string" ? data.format : "",
        rank,
        players,
        scoreMs: finite(data.scoreMs),
      };
  }
  if (kind === "streak" && data) {
    const days = finite(data.days);
    if (days !== null && days > 0) return { kind: "streak", days };
  }
  if (kind === "solve" && data) {
    const elapsedMs = finite(data.elapsedMs);
    const moves = finite(data.moves) ?? 0;
    const scramble = typeof data.scramble === "string" ? data.scramble : "";
    const solution = typeof data.solution === "string" ? data.solution : "";
    const penalty = (FEED_SOLVE_PENALTIES as readonly unknown[]).includes(data.penalty) ? (data.penalty as FeedSolvePenalty) : "none";
    if (isTimerEventId(data.eventId) && elapsedMs !== null && elapsedMs >= 0 && scramble && FEED_SOLVE_SAFE_TEXT.test(scramble) && FEED_SOLVE_SAFE_TEXT.test(solution)) {
      const source = feedSolveSource(data.source, data.eventId, elapsedMs);
      const splits = source !== "video" && Array.isArray(data.splits)
        ? data.splits.flatMap(item => {
            const split = record(item);
            const ms = finite(split?.ms);
            return split && typeof split.phase === "string" && ms !== null && ms >= 0 ? [{ phase: split.phase.slice(0, 16), ms }] : [];
          }).slice(0, 8)
        : [];
      return { kind: "solve", eventId: data.eventId, elapsedMs, penalty, scramble, solution, moves, splits, ...(source ? { source } : {}), ...(data.askFeedback === true ? { askFeedback: true } : {}) };
    }
  }
  if (kind === "share" && data) {
    const postId = finite(data.postId);
    if (postId !== null && Number.isInteger(postId) && postId > 0) return { kind: "share", postId };
  }
  return { kind: "text" };
}

/** Hai lần giải có cùng một đề: cùng nội dung và cùng scramble (không tính khoảng trắng thừa). */
export function sameFeedScramble(a: Pick<FeedSolveDetails, "eventId" | "scramble">, b: Pick<FeedSolveDetails, "eventId" | "scramble">) {
  const clean = (value: string) => value.replace(/\s+/g, " ").trim();
  return a.eventId === b.eventId && clean(a.scramble) === clean(b.scramble);
}

export type FeedSolveRank<T> = { rank: number; row: T };

/** Xếp các lần giải cùng một đề: mỗi người giữ lần tốt nhất, DNF đứng cuối, cùng giờ thì cùng hạng. */
export function rankFeedSolves<T extends { accountId: number; solve: Pick<FeedSolveDetails, "elapsedMs" | "penalty"> }>(rows: readonly T[]): FeedSolveRank<T>[] {
  const time = (row: T) => feedSolveResultMs(row.solve) ?? Number.MAX_SAFE_INTEGER;
  const best = new Map<number, T>();
  for (const row of rows) {
    const current = best.get(row.accountId);
    if (!current || time(row) < time(current)) best.set(row.accountId, row);
  }
  const ordered = [...best.values()].sort((a, b) => time(a) - time(b));
  let rank = 0;
  return ordered.map((row, index) => {
    if (index === 0 || time(row) !== time(ordered[index - 1]!)) rank = index + 1;
    return { rank, row };
  });
}

/** Ngày (theo giờ Việt Nam) dùng để gộp các PB của một nội dung trong một ngày thành một bài. */
export function feedDayKey(now: number | Date = Date.now()) {
  const time = typeof now === "number" ? now : now.getTime();
  return new Date(time + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Số hashtag tối đa ghi cho một bài, và độ dài mỗi tag (không tính dấu #). */
export const FEED_TAGS_MAX = 10;
export const FEED_TAG_MIN = 2;
export const FEED_TAG_MAX = 40;

const FEED_TEXT_TOKEN = /(?<=^|\s)#([\p{L}\p{M}\p{N}_]{2,40})(?![\p{L}\p{M}\p{N}_])|(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/giu;

/** Chuẩn hoá một hashtag để so khớp: bỏ dấu #, viết thường, dựng chữ có dấu về một dạng. */
export function normalizeFeedTag(tag: string) {
  return tag.replace(/^#/, "").normalize("NFC").toLocaleLowerCase("vi");
}

export function isFeedTag(tag: string) {
  return new RegExp(`^[\\p{L}\\p{M}\\p{N}_]{${FEED_TAG_MIN},${FEED_TAG_MAX}}$`, "u").test(tag);
}

/** Các hashtag khác nhau trong lời nhắn, theo thứ tự xuất hiện, tối đa FEED_TAGS_MAX. */
export function extractFeedTags(text: string): string[] {
  const tags: string[] = [];
  for (const match of text.matchAll(FEED_TEXT_TOKEN)) {
    if (!match[1]) continue;
    const tag = normalizeFeedTag(match[1]);
    if (!tags.includes(tag)) tags.push(tag);
    if (tags.length >= FEED_TAGS_MAX) break;
  }
  return tags;
}

export type FeedTextPart = { text: string } | { tag: string; text: string } | { url: string; text: string };

/** Tách lời nhắn thành chữ thường, hashtag và địa chỉ web để trang vẽ thành liên kết. */
export function splitFeedText(text: string): FeedTextPart[] {
  const parts: FeedTextPart[] = [];
  let from = 0;
  for (const match of text.matchAll(FEED_TEXT_TOKEN)) {
    const at = match.index ?? 0;
    if (at > from) parts.push({ text: text.slice(from, at) });
    parts.push(match[1] ? { tag: normalizeFeedTag(match[1]), text: match[0] } : { url: match[0], text: match[0] });
    from = at + match[0].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
