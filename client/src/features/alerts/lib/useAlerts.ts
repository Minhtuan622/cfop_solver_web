import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import type { AlertPrefs } from "../../../../../shared/wcaAlerts";
import { ALERT_CHANGE_EVENT, loadAlertPrefs, loadAlertSeenId, saveAlertPrefs, saveAlertSeenId } from "./alertStorage";

export const ALERT_REFRESH_MS = 5 * 60_000;

/** Cài đặt thông báo lưu trong trình duyệt (không cần đăng nhập), đồng bộ giữa các thành phần qua một sự kiện. */
export function useAlertPrefs() {
  const [prefs, setPrefsState] = useState<AlertPrefs>(loadAlertPrefs);
  const [seenId, setSeenId] = useState(loadAlertSeenId);
  useEffect(() => {
    const sync = () => {
      setPrefsState(loadAlertPrefs());
      setSeenId(loadAlertSeenId());
    };
    window.addEventListener(ALERT_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ALERT_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const setPrefs = useCallback((next: AlertPrefs) => saveAlertPrefs(next), []);
  return { prefs, setPrefs, seenId };
}

/** Tài khoản đã liên kết WCA ID thì tự điền vào cài đặt để nhận đếm ngược giải đã đăng ký. */
export function useLinkedWcaId(prefs: AlertPrefs, setPrefs: (next: AlertPrefs) => void) {
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const linked = account.data?.wcaId?.toUpperCase() ?? null;
  useEffect(() => {
    if (linked && prefs.wcaId !== linked) setPrefs({ ...prefs, wcaId: linked });
  }, [linked, prefs, setPrefs]);
  return linked;
}

export function useAlertFeed() {
  const trpc = useTRPC();
  const { prefs, setPrefs, seenId } = useAlertPrefs();
  useLinkedWcaId(prefs, setPrefs);
  const feed = useQuery(
    trpc.alerts.feed.queryOptions(
      { prefs },
      { refetchInterval: ALERT_REFRESH_MS, staleTime: ALERT_REFRESH_MS / 2, retry: false, refetchOnWindowFocus: true }
    )
  );
  const events = useMemo(() => feed.data ?? [], [feed.data]);
  const unread = useMemo(() => events.filter(event => event.id > seenId).length, [events, seenId]);
  const markAllRead = useCallback(() => {
    const newest = events[0]?.id;
    if (newest && newest > seenId) saveAlertSeenId(newest);
  }, [events, seenId]);
  return { events, unread, markAllRead, prefs, setPrefs, loading: feed.isLoading, failed: feed.isError, retry: () => void feed.refetch() };
}
