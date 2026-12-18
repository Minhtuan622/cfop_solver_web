/**
 * Báo cho từng tài khoản biết có tin mới, có người vừa xem tin hay có thông báo mới,
 * để trang tin nhắn và chuông tải lại. "notify" không gắn với cuộc trò chuyện nào (conversationId = 0).
 */
export type ChatEventType = "message" | "read" | "notify" | "typing";

/** Người gây ra sự kiện: người vừa gửi tin hoặc người đang nhập, để trang biết ai đang nhập. */
export type ChatEventActor = { id: number; name: string };

export type ChatEvent = { type: ChatEventType; conversationId: number; at: number; actor?: ChatEventActor };

type Listener = (event: ChatEvent) => void;

const listeners = new Map<number, Set<Listener>>();

export function publishChatEvent(
  accountIds: readonly number[],
  type: ChatEventType,
  conversationId: number,
  actor?: ChatEventActor,
) {
  const event: ChatEvent = actor ? { type, conversationId, at: Date.now(), actor } : { type, conversationId, at: Date.now() };
  for (const accountId of new Set(accountIds)) {
    const subscribers = listeners.get(accountId);
    if (!subscribers?.size) continue;
    for (const listener of Array.from(subscribers)) {
      try {
        listener(event);
      } catch {
        // Một kết nối hỏng không được làm hỏng các kết nối khác.
      }
    }
  }
}

export function subscribeChatEvents(accountId: number, listener: Listener): () => void {
  let subscribers = listeners.get(accountId);
  if (!subscribers) {
    subscribers = new Set();
    listeners.set(accountId, subscribers);
  }
  subscribers.add(listener);
  return () => {
    const current = listeners.get(accountId);
    if (!current) return;
    current.delete(listener);
    if (!current.size) listeners.delete(accountId);
  };
}

/** Người này đang mở luồng sự kiện (đang ở trang cộng đồng), nên không cần đẩy thông báo tin nhắn ra máy. */
export function hasChatListener(accountId: number) {
  return (listeners.get(accountId)?.size ?? 0) > 0;
}

export const MAX_CHAT_STREAMS_PER_ACCOUNT = 6;

const streamsByAccount = new Map<number, number>();

export function acquireChatStream(accountId: number): boolean {
  const current = streamsByAccount.get(accountId) ?? 0;
  if (current >= MAX_CHAT_STREAMS_PER_ACCOUNT) return false;
  streamsByAccount.set(accountId, current + 1);
  return true;
}

export function releaseChatStream(accountId: number) {
  const current = streamsByAccount.get(accountId) ?? 0;
  if (current <= 1) streamsByAccount.delete(accountId);
  else streamsByAccount.set(accountId, current - 1);
}

export function resetChatEventBus() {
  listeners.clear();
  streamsByAccount.clear();
}
