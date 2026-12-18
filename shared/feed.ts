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

export function isFeedReaction(value: unknown): value is FeedReaction {
  return (FEED_REACTIONS as readonly unknown[]).includes(value);
}

/** Bình chọn trong bài: 2 đến 4 lựa chọn, mỗi lựa chọn tối đa 80 ký tự. */
export const FEED_POLL_MIN_OPTIONS = 2;
export const FEED_POLL_MAX_OPTIONS = 4;
export const FEED_POLL_OPTION_MAX = 80;

export type FeedPbDetails = { record: FeedRecordKey; eventId: TimerEventId; valueMs: number };
export type FeedCompetitionDetails = { roomName: string; eventId: string; format: string; rank: number; players: number; scoreMs: number | null };
export type FeedStreakDetails = { days: number };

export type FeedAchievement =
  | ({ kind: "pb" } & FeedPbDetails)
  | ({ kind: "competition" } & FeedCompetitionDetails)
  | ({ kind: "streak" } & FeedStreakDetails)
  | { kind: "text" };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Đọc lại details đã lưu, bỏ qua dữ liệu hỏng: bài lỗi hiện như bài chỉ có lời nhắn. */
export function parseFeedAchievement(kind: string, details: unknown): FeedAchievement {
  const data = record(details);
  if (kind === "pb" && data) {
    const valueMs = finite(data.valueMs);
    if (isTimerEventId(data.eventId) && (FEED_RECORD_KEYS as readonly unknown[]).includes(data.record) && valueMs !== null && valueMs > 0)
      return { kind: "pb", record: data.record as FeedRecordKey, eventId: data.eventId, valueMs };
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
  return { kind: "text" };
}

/** Ngày (theo giờ Việt Nam) dùng để gộp các PB cùng loại trong một ngày thành một bài. */
export function feedDayKey(now: number | Date = Date.now()) {
  const time = typeof now === "number" ? now : now.getTime();
  return new Date(time + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
