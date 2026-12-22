import { useCallback, useEffect, useState } from "react";
import { createCfopCloudState } from "@/lib/cloudSync";
import { reviewSchedule } from "./reviewSchedule";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import {
  forgetNativePush,
  nativePushDenied,
  nativePushPlatform,
  registerForNativePush,
  storedNativeEndpoint,
} from "@/lib/nativePush";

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
    nativePushPlatform() !== null ||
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
    state.cfop,
    state.bldStudy,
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

/** Endpoint của thiết bị này: token native trong app, hoặc subscription Web Push trong trình duyệt. */
async function currentEndpoint(): Promise<string | null> {
  if (nativePushPlatform()) return storedNativeEndpoint();
  return (await currentSubscription())?.endpoint ?? null;
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export function useReviewReminders() {
  const { language } = useLanguage();
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 60_000,
    retry: false,
  }));
  const config = useQuery(trpc.push.config.queryOptions(undefined, {
    staleTime: 300_000,
    retry: false,
  }));
  const subscribe = useMutation(trpc.push.subscribe.mutationOptions());
  const subscribeNative = useMutation(trpc.push.subscribeNative.mutationOptions());
  const sync = useMutation(trpc.push.sync.mutationOptions());
  const unsubscribe = useMutation(trpc.push.unsubscribe.mutationOptions());
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const supported = pushSupported();
  const signedIn = Boolean(account.data);
  const nativePlatform = nativePushPlatform();
  const serverReady = nativePlatform
    ? Boolean(config.data?.native?.[nativePlatform])
    : Boolean(config.data?.enabled);

  useEffect(() => {
    if (!supported || !signedIn || !serverReady) return;
    let cancelled = false;
    (nativePlatform
      ? nativePushDenied().then(value => !cancelled && setDenied(value))
      : Promise.resolve(setDenied(Notification.permission === "denied"))
    ).catch(() => undefined);
    currentEndpoint()
      .then(found => {
        if (cancelled) return;
        setSubscribed(Boolean(found));
        setEndpoint(found);
      })
      .catch(() => {
        if (!cancelled) setSubscribed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supported, signedIn, serverReady, nativePlatform]);

  const syncSchedule = useCallback(async () => {
    const current = await currentEndpoint();
    if (!current) return;
    const schedule = readCurrentReviewSchedule();
    const result = await sync.mutateAsync({
      endpoint: current,
      nextDueAt: schedule.nextDueAt,
      dueCount: schedule.dueCount,
      tzOffsetMinutes: new Date().getTimezoneOffset(),
      locale: language,
    });
    if (!result.subscribed) setSubscribed(false);
  }, [sync, language]);

  const enable = useCallback(async () => {
    setError(null);
    try {
      if (nativePlatform) {
        const registered = await registerForNativePush();
        if (registered.status === "denied") {
          setDenied(true);
          return;
        }
        const saved = await subscribeNative.mutateAsync({
          platform: nativePlatform,
          token: registered.token,
          tzOffsetMinutes: new Date().getTimezoneOffset(),
          locale: language,
        });
        setSubscribed(true);
        setEndpoint(saved.endpoint);
        await syncSchedule();
        return;
      }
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
  }, [config.data?.publicKey, language, nativePlatform, subscribe, subscribeNative, syncSchedule]);

  const disable = useCallback(async () => {
    setError(null);
    try {
      if (nativePlatform) {
        const current = storedNativeEndpoint();
        if (current) await unsubscribe.mutateAsync({ endpoint: current }).catch(() => undefined);
        forgetNativePush();
        setSubscribed(false);
        setEndpoint(null);
        return;
      }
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
  }, [nativePlatform, unsubscribe]);

  const queryClient = useQueryClient();
  const dailyStatus = useQuery(trpc.push.dailyStatus.queryOptions(
    { endpoint: endpoint ?? "https://fcm.googleapis.com/placeholder" },
    { enabled: Boolean(endpoint) && subscribed === true, retry: false, staleTime: 60_000 }
  ));
  const setDailyMutation = useMutation(trpc.push.setDaily.mutationOptions({
    onSuccess: () => queryClient.invalidateQueries(trpc.push.dailyStatus.queryFilter()),
  }));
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
    busy: subscribe.isPending || subscribeNative.isPending || unsubscribe.isPending,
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
