import { useSyncExternalStore } from "react";

/** Người khác gửi tín hiệu đang nhập mỗi vài giây; im quá khoảng này thì coi như đã ngừng gõ. */
export const CHAT_TYPING_VISIBLE_MS = 6_000;
/** Trang báo đang nhập tối đa mỗi khoảng này một lần trong lúc gõ. */
export const CHAT_TYPING_SEND_MS = 3_000;

export type ChatTypist = { id: number; name: string };

type Entry = ChatTypist & { until: number };

const typing = new Map<number, Map<number, Entry>>();
const listeners = new Set<() => void>();
const snapshots = new Map<number, ChatTypist[]>();
const EMPTY: ChatTypist[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function emit(conversationId: number) {
  snapshots.delete(conversationId);
  for (const listener of Array.from(listeners)) listener();
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = null;
  let next = Infinity;
  for (const people of typing.values()) for (const entry of people.values()) next = Math.min(next, entry.until);
  if (next === Infinity) return;
  timer = setTimeout(expire, Math.max(0, next - Date.now()) + 20);
}

function expire() {
  const now = Date.now();
  for (const [conversationId, people] of Array.from(typing)) {
    let changed = false;
    for (const [id, entry] of Array.from(people)) {
      if (entry.until <= now) {
        people.delete(id);
        changed = true;
      }
    }
    if (!people.size) typing.delete(conversationId);
    if (changed) emit(conversationId);
  }
  schedule();
}

/** Có tín hiệu đang nhập từ máy chủ. */
export function noteTyping(conversationId: number, person: ChatTypist, now = Date.now()) {
  let people = typing.get(conversationId);
  if (!people) {
    people = new Map();
    typing.set(conversationId, people);
  }
  people.set(person.id, { ...person, until: now + CHAT_TYPING_VISIBLE_MS });
  emit(conversationId);
  schedule();
}

/** Người đó vừa gửi tin thì thôi hiện đang nhập. */
export function clearTyping(conversationId: number, personId: number) {
  const people = typing.get(conversationId);
  if (!people?.delete(personId)) return;
  if (!people.size) typing.delete(conversationId);
  emit(conversationId);
  schedule();
}

export function typingPeople(conversationId: number): ChatTypist[] {
  const cached = snapshots.get(conversationId);
  if (cached) return cached;
  const people = typing.get(conversationId);
  const list = people?.size ? Array.from(people.values(), ({ id, name }) => ({ id, name })) : EMPTY;
  snapshots.set(conversationId, list);
  return list;
}

export function resetChatTyping() {
  typing.clear();
  snapshots.clear();
  if (timer) clearTimeout(timer);
  timer = null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Những người khác đang nhập trong cuộc trò chuyện này. */
export function useChatTyping(conversationId: number) {
  return useSyncExternalStore(subscribe, () => typingPeople(conversationId), () => EMPTY);
}

/**
 * Trả về hàm gọi mỗi lần gõ phím; hàm chỉ thật sự báo máy chủ mỗi CHAT_TYPING_SEND_MS một lần.
 * Gửi tin xong thì gọi reset để lần gõ kế tiếp báo ngay.
 */
export function createTypingNotifier(send: () => void, now: () => number = Date.now) {
  let last = 0;
  return {
    typed() {
      const at = now();
      if (at - last < CHAT_TYPING_SEND_MS) return;
      last = at;
      send();
    },
    reset() {
      last = 0;
    },
  };
}
