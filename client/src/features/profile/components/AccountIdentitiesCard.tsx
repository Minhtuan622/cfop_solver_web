import { useState } from "react";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Globe } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import {
  useCfopAccountSession,
} from "../lib/useCfopAccountSession";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { FacebookSignInButton } from "./FacebookSignInButton";
import { WcaUnlinkDialog } from "./ProfileWcaSection";

/**
 * Liên kết nhiều nhà cung cấp vào một tài khoản Cubivance: nếu mất Google hoặc
 * Facebook, người dùng vẫn đăng nhập được bằng nhà cung cấp còn lại.
 */
export function AccountIdentitiesCard() {
  const { t } = useLanguage();
  const session = useCfopAccountSession();
  const account = session.account;
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const identities = useQuery(trpc.cfopAccount.identities.queryOptions(undefined, {
    enabled: Boolean(account),
  }));
  const googleEnabled = useQuery(trpc.cfopAccount.googleConfigured.queryOptions(undefined));
  const facebookEnabled = useQuery(trpc.cfopAccount.facebookConfigured.queryOptions(undefined));
  const wcaStatus = useQuery(trpc.cfopAccount.wca.oauthStatus.queryOptions(undefined, {
    enabled: Boolean(account),
    staleTime: 60_000,
    retry: false,
  }));
  const startWca = useMutation(trpc.cfopAccount.wca.startOAuth.mutationOptions({
    onSuccess: result => window.location.assign(result.url),
  }));
  const unlinkWca = useMutation(trpc.cfopAccount.wca.unlink.mutationOptions({
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter()),
        queryClient.invalidateQueries(trpc.cfopAccount.wca.profile.queryFilter()),
      ]);
    },
  }));
  const link = useMutation(trpc.cfopAccount.linkIdentity.mutationOptions({
    onSuccess: async () => {
      await identities.refetch();
    },
  }));
  const unlink = useMutation(trpc.cfopAccount.unlinkIdentity.mutationOptions({
    onSuccess: async () => {
      await identities.refetch();
    },
  }));

  const [confirmWca, setConfirmWca] = useState(false);
  const [confirmProvider, setConfirmProvider] = useState<"google" | "facebook" | null>(null);
  const confirmName = confirmProvider === "facebook" ? "Facebook" : "Google";

  if (!account) return null;
  const rows = identities.data ?? [];
  const has = (provider: "google" | "facebook") => rows.some(row => row.provider === provider);
  const wcaId = account.wcaId;
  const error = [link.error, unlink.error, startWca.error, unlinkWca.error]
    .map(next => (next ? errorMessage(next, t) : ""))
    .find(Boolean) ?? "";

  return (
    <section className="@container rounded-card bg-surface p-4 sm:p-6">
      <h2 className="text-base font-semibold tracking-tight text-ink">
        {t("account.identitiesTitle")}
      </h2>
      <p className="mt-1 text-sm text-muted">{t("account.identitiesHint")}</p>
      <ul className="mt-4 space-y-2">
        {rows.length === 0 && !wcaId ? (
          <li className="text-sm text-muted">{t("account.identitiesNone")}</li>
        ) : (
          rows.map(row => (
            <li key={row.provider} className="flex items-center gap-3 rounded-panel bg-surface-2 px-4 py-2.5">
              <span className="text-sm font-medium text-ink">{row.provider === "google" ? "Google" : "Facebook"}</span>
              <span className="min-w-0 flex-1 text-xs text-muted wrap-anywhere">{row.email}</span>
              <Button
                variant="ghost"
                size="xs"
                disabled={unlink.isPending || rows.length <= 1}
                aria-label={t("account.unlinkNamed", { name: row.provider === "google" ? "Google" : "Facebook" })}
                onClick={() => setConfirmProvider(row.provider as "google" | "facebook")}
              >
                {t("account.unlink")}
              </Button>
            </li>
          ))
        )}
        {wcaId ? (
          <li className="flex items-center gap-3 rounded-panel bg-surface-2 px-4 py-2.5">
            <span className="text-sm font-medium text-ink">WCA</span>
            <span className="min-w-0 flex-1 truncate text-xs text-muted">{wcaId}</span>
            <Button variant="ghost" size="xs" disabled={unlinkWca.isPending} aria-label={t("account.unlinkNamed", { name: "WCA" })} onClick={() => setConfirmWca(true)}>
              {t("account.unlink")}
            </Button>
          </li>
        ) : null}
      </ul>
      {rows.length === 1 ? <p className="mt-2 mb-0 text-xs text-muted">{t("account.unlinkLastHint")}</p> : null}
      <div className="mt-4 grid items-start gap-3 @md:grid-cols-2 [&>div]:mt-0">
        {!has("google") ? (
          <GoogleSignInButton
            divider={false}
            enabled={Boolean(googleEnabled.data)}
            pending={link.isPending}
            label={t("account.linkGoogle")}
            onCredential={credential => link.mutate({ provider: "google", token: credential })}
          />
        ) : null}
        {!has("facebook") ? (
          <FacebookSignInButton
            enabled={Boolean(facebookEnabled.data)}
            pending={link.isPending}
            label={t("account.linkFacebook")}
            onAccessToken={token => link.mutate({ provider: "facebook", token })}
          />
        ) : null}
        {!wcaId ? (
          <Button
            variant="secondary"
            type="button"
            disabled={wcaStatus.data?.configured !== true || startWca.isPending}
            aria-describedby={wcaStatus.data?.configured === false ? "identities-wca-off" : undefined}
            className="w-full max-w-full whitespace-normal!"
            onClick={() => startWca.mutate()}
          >
            <Globe aria-hidden="true" />
            {startWca.isPending ? t("profile.wcaOauthLinkPending") : t("account.linkWca")}
          </Button>
        ) : null}
      </div>
      {!wcaId && wcaStatus.data?.configured === false ? (
        <p id="identities-wca-off" className="mt-2 mb-0 text-xs text-muted">{t("profile.wcaOauthOffTitle")}</p>
      ) : null}
      {error ? (
        <ErrorNote className="mt-3 mb-0">{error}</ErrorNote>
      ) : null}
      <ConfirmDialog
        open={confirmProvider !== null}
        title={t("account.unlinkTitle", { name: confirmName })}
        description={t("account.unlinkDetail", { name: confirmName })}
        confirmLabel={t("account.unlink")}
        tone="danger"
        pending={unlink.isPending}
        onConfirm={() => {
          if (confirmProvider) unlink.mutate({ provider: confirmProvider }, { onSettled: () => setConfirmProvider(null) });
        }}
        onClose={() => setConfirmProvider(null)}
      />
      <WcaUnlinkDialog open={confirmWca} onOpenChange={setConfirmWca} onConfirm={() => unlinkWca.mutate()} />
    </section>
  );
}
