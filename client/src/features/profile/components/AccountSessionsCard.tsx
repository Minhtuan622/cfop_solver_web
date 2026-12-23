import { ErrorNote } from "@/components/ui/ErrorNote";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Monitor, Smartphone, Tablet } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import type { DeviceType } from "../../../../../shared/deviceInfo";
import { Badge } from "@/components/ui/Badge";

const DEVICE_ICON = { phone: Smartphone, tablet: Tablet, desktop: Monitor } as const;

function relativeTime(date: Date, language: "vi" | "en") {
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60_000));
  const format = new Intl.RelativeTimeFormat(language === "vi" ? "vi" : "en", { numeric: "auto" });
  if (minutes < 1) return format.format(0, "minute");
  if (minutes < 60) return format.format(-minutes, "minute");
  if (minutes < 1440) return format.format(-Math.round(minutes / 60), "hour");
  return format.format(-Math.round(minutes / 1440), "day");
}

/** Danh sách phiên đăng nhập của tài khoản: mỗi dòng là một trình duyệt hoặc app đang giữ cookie/token. */
export function AccountSessionsCard() {
  const { t, language } = useLanguage();
  const trpc = useTRPC();
  const { data: account } = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const [confirmOthers, setConfirmOthers] = useState(false);
  const list = useQuery(trpc.cfopAccount.sessions.list.queryOptions(undefined, {
    enabled: Boolean(account),
    retry: false,
  }));
  const refresh = () => list.refetch();
  const revoke = useMutation(trpc.cfopAccount.sessions.revoke.mutationOptions({ onSuccess: refresh }));
  const revokeOthers = useMutation(trpc.cfopAccount.sessions.revokeOthers.mutationOptions({
    onSuccess: async () => {
      await refresh();
      setConfirmOthers(false);
    },
  }));

  if (!account) return null;
  const sessions = list.data?.sessions ?? [];
  const hasOthers = sessions.some(row => !row.current);
  const error = [list.error, revoke.error, revokeOthers.error]
    .map(next => (next ? errorMessage(next, t) : ""))
    .find(Boolean) ?? "";

  return (
    <section className="rounded-card bg-surface p-4 sm:p-6" aria-labelledby="account-sessions-title">
      <h2 id="account-sessions-title" className="text-base font-semibold tracking-tight text-ink">
        {t("sessions.title")}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("sessions.hint")}</p>
      <ul className="mt-4 space-y-2">
        {sessions.map(row => {
          const Icon = DEVICE_ICON[(row.deviceType as DeviceType) in DEVICE_ICON ? (row.deviceType as DeviceType) : "desktop"];
          const name = row.clientKind === "app"
            ? t("sessions.app")
            : [row.browser, row.os].filter(Boolean).join(" · ") || t("sessions.unknown");
          const details = [
            t(`sessions.${row.deviceType in DEVICE_ICON ? row.deviceType : "desktop"}`),
            t("sessions.lastActive", { time: relativeTime(row.lastSeenAt, language).toLocaleLowerCase(language) }),
            row.ipMasked ? t("sessions.network", { ip: row.ipMasked }) : "",
          ].filter(Boolean).join(" · ");
          return (
            <li key={row.id} className="flex items-center gap-3 rounded-panel bg-surface-2 px-4 py-2.5">
              <Icon aria-hidden="true" className="shrink-0 text-lg text-muted" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-ink">
                  <span className="min-w-0 break-words">{name}</span>
                  {row.current ? (
                    <Badge tone="soft">
                      {t("sessions.current")}
                    </Badge>
                  ) : null}
                </span>
                <span className="text-xs text-muted">{details}</span>
              </span>
              {row.current ? null : (
                <Button variant="ghost" size="xs" disabled={revoke.isPending} onClick={() => revoke.mutate({ id: row.id })}>
                  {t("sessions.signOut")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {hasOthers ? (
        <div className="mt-4">
          <Button variant="secondary" type="button" onClick={() => setConfirmOthers(true)}>
            {t("sessions.signOutOthers")}
          </Button>
        </div>
      ) : null}
      {error ? <ErrorNote className="mt-3 mb-0">{error}</ErrorNote> : null}
      <ConfirmDialog
        open={confirmOthers}
        title={t("sessions.confirmTitle")}
        description={t("sessions.confirmBody")}
        confirmLabel={t("sessions.signOutOthers")}
        tone="danger"
        pending={revokeOthers.isPending}
        onConfirm={() => revokeOthers.mutate()}
        onClose={() => setConfirmOthers(false)}
      />
    </section>
  );
}
