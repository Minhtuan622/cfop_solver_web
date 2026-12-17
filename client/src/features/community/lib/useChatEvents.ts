import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isNativeApp } from "@/lib/nativeApp";
import { useTRPC } from "@/lib/trpc";

/** Khi luồng sự kiện chạy thì chỉ cần hỏi lại thưa thưa cho chắc; không có luồng thì hỏi dày hơn. */
export const CHAT_POLL_FALLBACK_MS = 4_000;
export const CHAT_POLL_LIVE_MS = 60_000;

export function chatPollInterval(live: boolean) {
  return live ? CHAT_POLL_LIVE_MS : CHAT_POLL_FALLBACK_MS;
}

/**
 * Nghe tin mới, tin đã xem và thông báo mới của tài khoản đang đăng nhập rồi tải lại tin nhắn và chuông.
 * App điện thoại không dùng EventSource nên trả về false để trang tự hỏi lại theo chu kỳ.
 */
export function useChatEvents(enabled: boolean) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [live, setLive] = useState(false);
  const reload = () => {
    void queryClient.invalidateQueries(trpc.chat.pathFilter());
    void queryClient.invalidateQueries(trpc.notifications.pathFilter());
  };
  const refresh = useRef(reload);
  refresh.current = reload;

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined" || isNativeApp()) {
      setLive(false);
      return;
    }
    const source = new EventSource("/api/chat/events", { withCredentials: true });
    source.addEventListener("ready", () => setLive(true));
    source.addEventListener("change", () => refresh.current());
    source.onerror = () => setLive(false);
    return () => {
      source.close();
      setLive(false);
    };
  }, [enabled]);

  return live;
}
