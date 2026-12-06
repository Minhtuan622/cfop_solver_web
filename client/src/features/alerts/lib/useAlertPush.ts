import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { forgetNativePush, nativePushDenied, nativePushPlatform, registerForNativePush, storedNativeEndpoint } from "@/lib/nativePush";
import { pushSupported, urlBase64ToBytes } from "@/features/settings/lib/useReviewReminders";
import type { AlertPrefs } from "../../../../../shared/wcaAlerts";

export type AlertPushStatus = "checking" | "unsupported" | "unavailable" | "denied" | "off" | "on";

async function currentEndpoint(): Promise<string | null> {
  if (nativePushPlatform()) return storedNativeEndpoint();
  const registration = await navigator.serviceWorker.ready;
  return (await registration.pushManager.getSubscription())?.endpoint ?? null;
}

/** Đăng ký web push / push native cho thông báo WCA, không cần tài khoản; cài đặt được đẩy lên server khi đổi. */
export function useAlertPush(prefs: AlertPrefs) {
  const { language } = useLanguage();
  const trpc = useTRPC();
  const config = useQuery(trpc.push.config.queryOptions(undefined, { staleTime: 300_000, retry: false }));
  const subscribe = useMutation(trpc.alerts.subscribe.mutationOptions());
  const subscribeNative = useMutation(trpc.alerts.subscribeNative.mutationOptions());
  const update = useMutation(trpc.alerts.updatePrefs.mutationOptions());
  const unsubscribe = useMutation(trpc.alerts.unsubscribe.mutationOptions());
  const [endpoint, setEndpoint] = useState<string | null | undefined>(undefined);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const supported = pushSupported();
  const nativePlatform = nativePushPlatform();
  const ready = nativePlatform ? Boolean(config.data?.native?.[nativePlatform]) : Boolean(config.data?.enabled);
  const tz = () => new Date().getTimezoneOffset();

  useEffect(() => {
    if (!supported || !ready) return;
    let cancelled = false;
    (nativePlatform ? nativePushDenied() : Promise.resolve(Notification.permission === "denied")).then(value => !cancelled && setDenied(value)).catch(() => undefined);
    currentEndpoint()
      .then(found => !cancelled && setEndpoint(found))
      .catch(() => !cancelled && setEndpoint(null));
    return () => {
      cancelled = true;
    };
  }, [supported, ready, nativePlatform]);

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const updateRemote = update.mutateAsync;
  const prefsKey = JSON.stringify(prefs);
  useEffect(() => {
    if (!endpoint) return;
    const timer = window.setTimeout(() => {
      updateRemote({ endpoint, prefs: prefsRef.current, tzOffsetMinutes: new Date().getTimezoneOffset(), locale: language }).catch(() => undefined);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [endpoint, prefsKey, language, updateRemote]);

  const enable = useCallback(async () => {
    setError(null);
    try {
      if (nativePlatform) {
        const registered = await registerForNativePush();
        if (registered.status === "denied") return setDenied(true);
        const saved = await subscribeNative.mutateAsync({ platform: nativePlatform, token: registered.token, tzOffsetMinutes: tz(), locale: language, prefs });
        return setEndpoint(saved.endpoint);
      }
      const publicKey = config.data?.publicKey;
      if (!publicKey) return;
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setDenied(permission === "denied");
      const registration = await navigator.serviceWorker.ready;
      const sub =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(publicKey) }));
      const json = sub.toJSON();
      await subscribe.mutateAsync({ endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "", tzOffsetMinutes: tz(), locale: language, prefs });
      setEndpoint(sub.endpoint);
    } catch (next) {
      setError(next);
    }
  }, [config.data?.publicKey, language, nativePlatform, prefs, subscribe, subscribeNative]);

  const disable = useCallback(async () => {
    setError(null);
    try {
      const current = await currentEndpoint();
      if (current) await unsubscribe.mutateAsync({ endpoint: current }).catch(() => undefined);
      if (nativePlatform) forgetNativePush();
      setEndpoint(null);
    } catch (next) {
      setError(next);
    }
  }, [nativePlatform, unsubscribe]);

  const status: AlertPushStatus = !supported
    ? "unsupported"
    : config.isLoading
      ? "checking"
      : !ready
        ? "unavailable"
        : denied
          ? "denied"
          : endpoint === undefined
            ? "checking"
            : endpoint
              ? "on"
              : "off";
  return { status, busy: subscribe.isPending || subscribeNative.isPending || unsubscribe.isPending, error, enable, disable };
}
