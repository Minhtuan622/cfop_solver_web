import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isNativeApp } from "@/lib/nativeApp";
import { useTRPC } from "@/lib/trpc";
import { clearTyping, noteTyping } from "./chatTyping";

/** Khi luồng sự kiện chạy thì chỉ cần hỏi lại thưa thưa cho chắc; không có luồng thì hỏi dày hơn. */
export const CHAT_POLL_FALLBACK_MS = 4_000;
export const CHAT_POLL_LIVE_MS = 60_000;

export function chatPollInterval(live: boolean) {
  return live ? CHAT_POLL_LIVE_MS : CHAT_POLL_FALLBACK_MS;
}

/**
 * Một luồng sự kiện dùng chung cho cả tab: trang Cộng đồng, trang chat và các cửa sổ chat nổi cùng nghe
 * một kết nối, để không mở nhiều kết nối tới máy chủ cho cùng một người.
 */
type Subscriber = { onChange: () => void; onLive: (live: boolean) => void };
const subscribers = new Set<Subscriber>();
let source: EventSource | null = null;
let live = false;

function setLive(next: boolean) {
  live = next;
  for (const subscriber of subscribers) subscriber.onLive(next);
}

type ChatEventData = { type?: string; conversationId: number; actor?: { id: number; name: string } };

function readEvent(event: Event): ChatEventData | null {
  try {
    const data = JSON.parse((event as MessageEvent<string>).data) as ChatEventData;
    return typeof data?.conversationId === "number" ? data : null;
  } catch {
    return null;
  }
}

function connect() {
  if (source) return;
  source = new EventSource("/api/chat/events", { withCredentials: true });
  source.addEventListener("ready", () => setLive(true));
  // Mọi người nghe dùng chung một bộ đệm truy vấn, nên một người tải lại là đủ.
  source.addEventListener("change", event => {
    const change = readEvent(event);
    if (change?.type === "message" && change.actor) clearTyping(change.conversationId, change.actor.id);
    subscribers.values().next().value?.onChange();
  });
  source.addEventListener("typing", event => {
    const change = readEvent(event);
    if (change?.actor) noteTyping(change.conversationId, change.actor);
  });
  source.onerror = () => setLive(false);
}

function disconnect() {
  source?.close();
  source = null;
  live = false;
}

/**
 * Nghe tin mới, tin đã xem và thông báo mới của tài khoản đang đăng nhập rồi tải lại tin nhắn và chuông.
 * App điện thoại không dùng EventSource nên trả về false để trang tự hỏi lại theo chu kỳ.
 */
export function useChatEvents(enabled: boolean) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [isLive, setIsLive] = useState(false);
  const reload = () => {
    void queryClient.invalidateQueries(trpc.chat.pathFilter());
    void queryClient.invalidateQueries(trpc.notifications.pathFilter());
  };
  const refresh = useRef(reload);
  refresh.current = reload;

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined" || isNativeApp()) {
      setIsLive(false);
      return;
    }
    const subscriber: Subscriber = { onChange: () => refresh.current(), onLive: setIsLive };
    subscribers.add(subscriber);
    connect();
    setIsLive(live);
    return () => {
      subscribers.delete(subscriber);
      if (subscribers.size === 0) disconnect();
      setIsLive(false);
    };
  }, [enabled]);

  return isLive;
}
