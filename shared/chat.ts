/** Tin nhắn trên trang Cộng đồng: chỉ chữ và emoji, lịch sử giữ mãi. */
export const CHAT_MESSAGE_MAX = 1000;
/** Số tin mỗi lần tải thêm trong một cuộc trò chuyện. */
export const CHAT_PAGE_SIZE = 40;
/** Số ký tự tin gốc hiện trên tin trả lời. */
export const CHAT_REPLY_PREVIEW_MAX = 140;
/** Danh sách tin nhắn hiện tối đa chừng này cuộc trò chuyện gần nhất. */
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
