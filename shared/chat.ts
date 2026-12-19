/** Tin nhắn trên trang Cộng đồng: chỉ chữ và emoji, lịch sử giữ mãi. */
export const CHAT_MESSAGE_MAX = 1000;
/** Số tin mỗi lần tải thêm trong một cuộc trò chuyện. */
export const CHAT_PAGE_SIZE = 40;
/** Số ký tự tin gốc hiện trên tin trả lời. */
export const CHAT_REPLY_PREVIEW_MAX = 140;
/** Danh sách tin nhắn hiện tối đa chừng này cuộc trò chuyện gần nhất. */
/** Số tin ghim tối đa ở đầu một cuộc trò chuyện. */
export const CHAT_PINS_MAX = 3;

/** Tìm chữ trong một cuộc trò chuyện: độ dài từ khoá và số kết quả tối đa. */
export const CHAT_SEARCH_MIN = 2;
export const CHAT_SEARCH_MAX = 50;
export const CHAT_SEARCH_LIMIT = 20;

/** Số người tối đa hiện trong danh sách đã xem một tin của chat nhóm. */
export const CHAT_SEEN_LIST_LIMIT = 50;

/** Người gửi sửa được chữ trong tin của mình trong chừng này thời gian sau khi gửi. */
export const CHAT_EDIT_WINDOW_MS = 15 * 60_000;

/** Tin này còn sửa được không, tính từ lúc gửi. */
export function canEditChatMessage(createdAt: Date | string, now = Date.now()) {
  return now - new Date(createdAt).getTime() <= CHAT_EDIT_WINDOW_MS;
}

export const CHAT_LIST_LIMIT = 100;

export const CHAT_KINDS = ["direct", "group"] as const;
export type ChatKind = (typeof CHAT_KINDS)[number];

export function asChatKind(value: unknown): ChatKind {
  return value === "group" ? "group" : "direct";
}

/** Cặp tài khoản của cuộc trò chuyện hai người luôn lưu theo thứ tự id nhỏ trước. */
export function directPair(a: number, b: number): [number, number] {
  return a < b ? [a, b] : [b, a];
}

/** Bỏ khoảng trắng thừa hai đầu và gộp quá ba dòng trống liền nhau. */
export function normalizeChatText(text: string) {
  return text.replace(/\r\n?/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
}

/**
 * Số người khác đã xem tới tin này. lastReads là tin cuối mỗi người khác đã xem.
 */
export function seenByCount(messageId: number, lastReads: readonly number[]) {
  return lastReads.filter(id => id >= messageId).length;
}

/** Đường dẫn ảnh gửi trong tin nhắn; máy chủ kiểm người xem có đọc được cuộc trò chuyện không rồi mới trả ảnh. */
export function chatImageUrl(token: string) {
  return `/api/chat-image/${token}`;
}

/** Các mức tắt thông báo một cuộc trò chuyện; forever là tới khi tự bật lại. */
export const CHAT_MUTE_OPTIONS = ["1h", "8h", "24h", "forever"] as const;
export type ChatMuteOption = (typeof CHAT_MUTE_OPTIONS)[number];

const MUTE_HOURS: Record<Exclude<ChatMuteOption, "forever">, number> = { "1h": 1, "8h": 8, "24h": 24 };

/** Lúc hết tắt thông báo, hoặc null nếu tắt tới khi tự bật lại. */
export function chatMuteUntil(option: ChatMuteOption, now = Date.now()): Date | null {
  return option === "forever" ? null : new Date(now + MUTE_HOURS[option] * 3_600_000);
}
