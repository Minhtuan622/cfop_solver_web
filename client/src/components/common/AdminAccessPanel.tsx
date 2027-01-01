import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import type { SiteFeature } from "@shared/siteFeatures";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Switch } from "@/components/ui/StudioForm";
import { EmptyState, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

/** Tab Quyền ở trang Quản trị: mình đang có quyền gì, vì sao, và ai cùng có. */
export function AccessPanel() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const access = useQuery(trpc.admin.permissions.queryOptions());
  if (access.isPending) return <EmptyState flat title={t("admin.loading")} />;
  if (access.isError) return <StatusFeedback tone="danger" onRetry={() => void access.refetch()}>{errorMessage(access.error, t)}</StatusFeedback>;
  const data = access.data;
  const via = (list: readonly string[]) => list.map(item => t(`admin.access.via.${item}`)).join(", ");
  return (
    <div className="flex flex-col gap-3">
      <section aria-labelledby="admin-access-mine" className="flex flex-col gap-2 rounded-card bg-surface p-4">
        <h2 id="admin-access-mine" className="m-0 font-display text-lg font-bold text-ink">{t("admin.access.role")}</h2>
        <p className="m-0 text-sm text-muted [overflow-wrap:anywhere]">{t("admin.access.account", { id: data.accountId, email: data.email })}</p>
        {data.mine.map(item => (
          <p key={item.email} className="m-0 text-sm text-muted [overflow-wrap:anywhere]">{t("admin.access.because", { email: item.email, via: via(item.via) })}</p>
        ))}
        <p className="m-0 text-sm text-ink">{t("admin.access.can")}</p>
      </section>
      <section aria-labelledby="admin-access-all" className="flex flex-col gap-2 rounded-card bg-surface p-4">
        <h2 id="admin-access-all" className="m-0 font-display text-lg font-bold text-ink">{t("admin.access.holders")}</h2>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {data.holders.map(holder => (
            <li key={holder.email} className="rounded-panel bg-surface-2 p-3">
              <p className="m-0 text-sm font-semibold text-ink [overflow-wrap:anywhere]">{holder.email}</p>
              <p className="m-0 text-xs text-muted">
                {holder.accounts.length
                  ? holder.accounts.map(account => `${account.displayName} (#${account.id})`).join(", ")
                  : t("admin.access.noAccount")}
              </p>
            </li>
          ))}
        </ul>
        <p className="m-0 text-xs leading-relaxed text-muted">{t("admin.access.source")}</p>
      </section>
    </div>
  );
}

/** Tab Tính năng: công tắc của web, chỉ quyền cao nhất. Tắt thì hỏi lại một lần. */
export function FeaturesPanel() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<SiteFeature | null>(null);
  const features = useQuery(trpc.admin.features.queryOptions());
  const save = useMutation(trpc.admin.setFeature.mutationOptions({
    onSuccess: (_data, input) => {
      toast.success(t(input.enabled ? "admin.features.turnedOn" : "admin.features.turnedOff", { name: t(`features.name.${input.feature}`) }));
      void queryClient.invalidateQueries(trpc.admin.features.queryFilter());
      void queryClient.invalidateQueries(trpc.features.disabled.queryFilter());
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  if (features.isPending) return <EmptyState flat title={t("admin.loading")} />;
  if (features.isError) return <StatusFeedback tone="danger" onRetry={() => void features.refetch()}>{errorMessage(features.error, t)}</StatusFeedback>;
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-xs leading-relaxed text-muted">{t("admin.features.hint")}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {features.data.map(item => (
          <li key={item.feature} className="rounded-card bg-surface p-4">
            <Switch
              id={`feature-${item.feature}`}
              checked={item.enabled}
              disabled={save.isPending}
              label={
                <>
                  {t(`features.name.${item.feature}`)}
                  {item.enabled ? null : <Badge tone="danger" className="ml-2">{t("admin.features.off")}</Badge>}
                </>
              }
              help={t(`admin.features.help.${item.feature}`)}
              onChange={enabled => (enabled ? save.mutate({ feature: item.feature, enabled }) : setConfirming(item.feature))}
            />
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={confirming !== null}
        tone="danger"
        title={confirming ? t("admin.features.confirmTitle", { name: t(`features.name.${confirming}`) }) : ""}
        description={t("admin.features.confirmDetail")}
        confirmLabel={t("admin.features.confirm")}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming) save.mutate({ feature: confirming, enabled: false });
          setConfirming(null);
        }}
      />
    </div>
  );
}
