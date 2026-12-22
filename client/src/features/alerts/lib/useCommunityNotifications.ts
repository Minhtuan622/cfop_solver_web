import { useCallback, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { nativePushPlatform, storedNativeEndpoint } from "@/lib/nativePush";
import { useTRPC } from "@/lib/trpc";
import { pushSupported } from "@/features/settings/lib/useReviewReminders";
import type { AlertPrefs } from "../../../../../shared/wcaAlerts";

/** Số chưa đọc hỏi lại mỗi phút; khi đang ở trang cộng đồng thì luồng sự kiện tin nhắn báo ngay. */
export const NOTIFICATION_REFRESH_MS = 60_000;
/** Số dòng thông báo cộng đồng hiện trong chuông. */
export const BELL_COMMUNITY_ROWS = 15;

/**
 * Thông báo cộng đồng của tài khoản đang đăng nhập. Danh sách chỉ tải khi mở chuông;
 * đóng chuông thì đánh dấu đã đọc hết như phần thông báo WCA.
 */
export function useCommunityNotifications(accountId: number | null, open: boolean) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const signedIn = accountId !== null;
  const unread = useQuery(
    trpc.notifications.unreadCount.queryOptions(undefined, {
      enabled: signedIn,
      refetchInterval: NOTIFICATION_REFRESH_MS,
      refetchOnWindowFocus: true,
      retry: false,
    })
  );
  const list = useQuery(trpc.notifications.list.queryOptions(undefined, { enabled: signedIn && open, staleTime: 0, retry: false }));
  const markRead = useMutation(
    trpc.notifications.markRead.mutationOptions({
      onSettled: () => void queryClient.invalidateQueries(trpc.notifications.pathFilter()),
    })
  );
  const unreadCount = signedIn ? (unread.data ?? 0) : 0;
  const markAllRead = useCallback(() => {
    if (unreadCount > 0) markRead.mutate({});
  }, [markRead, unreadCount]);
  return {
    signedIn,
    items: signedIn ? (list.data ?? []).slice(0, BELL_COMMUNITY_ROWS) : [],
    unread: unreadCount,
    loading: list.isLoading && open && signedIn,
    failed: list.isError,
    retry: () => void list.refetch(),
    markAllRead,
  };
}

const LINK_KEY = "cfop-alert-account-link-v1";

async function devicePushEndpoint(): Promise<string | null> {
  if (nativePushPlatform()) return storedNativeEndpoint();
  if (!pushSupported() || Notification.permission !== "granted") return null;
  const registration = await navigator.serviceWorker.ready;
  return (await registration.pushManager.getSubscription())?.endpoint ?? null;
}

/**
 * Thiết bị đã bật thông báo đẩy thì báo cho server biết ai đang đăng nhập (hoặc vừa đăng xuất),
 * để thông báo cộng đồng đến đúng người. Chỉ gửi khi cặp thiết bị và tài khoản đổi so với lần trước.
 */
export function useAlertAccountLink(accountId: number | null, ready: boolean, prefs: AlertPrefs) {
  const { language } = useLanguage();
  const trpc = useTRPC();
  const update = useMutation(trpc.alerts.updatePrefs.mutationOptions());
  const send = update.mutateAsync;
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    devicePushEndpoint()
      .then(endpoint => {
        if (cancelled || !endpoint) return;
        const key = `${endpoint}|${accountId ?? ""}`;
        try {
          if (localStorage.getItem(LINK_KEY) === key) return;
          localStorage.setItem(LINK_KEY, key);
        } catch {
          return;
        }
        return send({ endpoint, prefs, tzOffsetMinutes: new Date().getTimezoneOffset(), locale: language }).catch(() => {
          try {
            localStorage.removeItem(LINK_KEY);
          } catch {
            /* bỏ qua */
          }
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // prefs và ngôn ngữ đã có đường đồng bộ riêng trong hộp cài đặt; ở đây chỉ theo dõi tài khoản đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, ready]);
}
