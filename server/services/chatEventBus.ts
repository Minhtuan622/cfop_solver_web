/** Báo cho từng tài khoản biết có tin mới hay có người vừa xem tin, để trang tin nhắn tải lại. */
export type ChatEventType = "message" | "read";

export type ChatEvent = { type: ChatEventType; conversationId: number; at: number };

type Listener = (event: ChatEvent) => void;

const listeners = new Map<number, Set<Listener>>();

export function publishChatEvent(accountIds: readonly number[], type: ChatEventType, conversationId: number) {
  const event: ChatEvent = { type, conversationId, at: Date.now() };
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
