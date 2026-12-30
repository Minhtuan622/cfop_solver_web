import { useSyncExternalStore } from "react";
import { onlineManager, type QueryClient } from "@tanstack/react-query";

const subscribe = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  const stop = onlineManager.subscribe(notify);
  return () => {
    stop();
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};
/** Trình duyệt biết chắc là đang mất mạng. Có mạng mà máy chủ không trả lời thì vẫn tính là có mạng. */
export const isOffline = () => typeof navigator !== "undefined" && (navigator.onLine === false || !onlineManager.isOnline());
export const useOffline = () => useSyncExternalStore(subscribe, isOffline, () => false);

/**
 * Trang mở lúc đang mất mạng thì mọi phép tải đều hỏng ngay, và react-query chỉ tự tải lại khi chính nó thấy mạng rớt
 * rồi có lại. Nên có mạng lại thì tải lại những phần đang báo lỗi trên màn hình.
 */
export function retryFailedWhenOnline(queryClient: QueryClient) {
  const retry = () => void queryClient.refetchQueries({ type: "active", predicate: query => query.state.status === "error" });
  window.addEventListener("online", retry);
  return () => window.removeEventListener("online", retry);
}
