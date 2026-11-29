import { useCallback, useEffect, useState } from "react";
import { createCfopCloudState } from "@/lib/cloudSync";
import { reviewSchedule } from "@/lib/reviewSchedule";
import { trpc } from "@/lib/trpc";

export type ReminderStatus =
  | "checking"
  | "unsupported"
  | "signedOut"
  | "unavailable"
  | "denied"
  | "off"
  | "on";

export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function urlBase64ToBytes(value: string) {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

export function readCurrentReviewSchedule(now = Date.now()) {
  const state = createCfopCloudState(now);
  const lanes = [
    state.lastLayer,
    state.twoByTwo,
    state.pyraminx,
    state.skewb,
    state.roux,
    state.sq1,
    state.parity,
    state.l2e,
    state.l3t,
    state.l3t2,
  ];
  return reviewSchedule(lanes, now);
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export function useReviewReminders() {
  const account = trpc.cfopAccount.me.useQuery(undefined, {
    staleTime: 60_000,
    retry: false,
  });
  const config = trpc.push.config.useQuery(undefined, {
    staleTime: 300_000,
    retry: false,
  });
  const subscribe = trpc.push.subscribe.useMutation();
  const sync = trpc.push.sync.useMutation();
  const unsubscribe = trpc.push.unsubscribe.useMutation();
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const supported = pushSupported();
  const signedIn = Boolean(account.data);
  const serverReady = Boolean(config.data?.enabled);

  useEffect(() => {
    if (!supported || !signedIn || !serverReady) return;
    let cancelled = false;
    setDenied(Notification.permission === "denied");
    currentSubscription()
      .then(sub => {
        if (cancelled) return;
        setSubscribed(Boolean(sub));
        setEndpoint(sub?.endpoint ?? null);
      })
      .catch(() => {
        if (!cancelled) setSubscribed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supported, signedIn, serverReady]);

  const syncSchedule = useCallback(async () => {
    const sub = await currentSubscription();
    if (!sub) return;
    const schedule = readCurrentReviewSchedule();
    const result = await sync.mutateAsync({
      endpoint: sub.endpoint,
      nextDueAt: schedule.nextDueAt,
      dueCount: schedule.dueCount,
      tzOffsetMinutes: new Date().getTimezoneOffset(),
    });
    if (!result.subscribed) setSubscribed(false);
  }, [sync]);

  const enable = useCallback(async () => {
    setError(null);
    try {
      const publicKey = config.data?.publicKey;
      if (!publicKey) return;
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setDenied(permission === "denied");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const sub =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToBytes(publicKey),
        }));
      const json = sub.toJSON();
      await subscribe.mutateAsync({
        endpoint: sub.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
        tzOffsetMinutes: new Date().getTimezoneOffset(),
      });
      setSubscribed(true);
      setEndpoint(sub.endpoint);
      await syncSchedule();
    } catch (next) {
      setError(next);
    }
  }, [config.data?.publicKey, subscribe, syncSchedule]);

  const disable = useCallback(async () => {
    setError(null);
    try {
      const sub = await currentSubscription();
      if (sub) {
        await unsubscribe
          .mutateAsync({ endpoint: sub.endpoint })
          .catch(() => undefined);
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setEndpoint(null);
    } catch (next) {
      setError(next);
    }
  }, [unsubscribe]);

  const utils = trpc.useUtils();
  const dailyStatus = trpc.push.dailyStatus.useQuery(
    { endpoint: endpoint ?? "https://fcm.googleapis.com/placeholder" },
    { enabled: Boolean(endpoint) && subscribed === true, retry: false, staleTime: 60_000 }
  );
  const setDailyMutation = trpc.push.setDaily.useMutation({
    onSuccess: () => utils.push.dailyStatus.invalidate(),
  });
  const setDaily = useCallback(
    async (enabled: boolean) => {
      if (!endpoint) return;
      setError(null);
      try {
        await setDailyMutation.mutateAsync({ endpoint, enabled });
      } catch (next) {
        setError(next);
      }
    },
    [endpoint, setDailyMutation]
  );

  const status: ReminderStatus = !supported
    ? "unsupported"
    : account.isLoading || config.isLoading
      ? "checking"
      : !signedIn
        ? "signedOut"
        : !serverReady
          ? "unavailable"
          : denied
            ? "denied"
            : subscribed === null
              ? "checking"
              : subscribed
                ? "on"
                : "off";

  return {
    status,
    busy: subscribe.isPending || unsubscribe.isPending,
    error,
    enable,
    disable,
    syncSchedule,
    daily: dailyStatus.data?.daily ?? false,
    dailyBusy: setDailyMutation.isPending,
    setDaily,
    subscribed: status === "on",
  };
}
