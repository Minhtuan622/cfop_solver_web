import { formatDateTime, formatNumber, localeOf } from "@/lib/locale";
import { CheckCircleFill } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";

export function ProfileSyncCard({
  connected,
  failed = false,
  updatedAt,
  pending,
  onSync,
  cloudSolves,
  localSolves,
}: {
  /** Số lượt giải đang lưu trên tài khoản và trên máy này, để biết hai bên đã khớp chưa. */
  cloudSolves?: number | null;
  localSolves?: number;
  connected: boolean;
  /** Hỏi máy chủ không được: nói rõ thay vì báo "đang kiểm tra" mãi. */
  failed?: boolean;
  updatedAt: string | number | Date | null | undefined;
  pending: boolean;
  onSync: () => void;
}) {
  const { language, t } = useLanguage();
  const locale = localeOf(language);
  return (
    <div className="rounded-card bg-surface">
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className={connected ? "rounded-xl bg-success-soft p-2 text-success" : "rounded-xl bg-surface-2 p-2 text-muted"}>
            <CheckCircleFill className="text-lg" />
          </div>
          <div>
            <h2 className="text-base font-semibold tracking-tight mb-1">
              {t("profile.syncTitle")}
            </h2>
            <p className="text-sm text-muted mb-2">
              {t("profile.syncHint")}
            </p>
          </div>
        </div>
        <p className="text-sm mb-4 mt-4">
          <span
            className={
              connected ? "text-success" : "text-muted"
            }
          >
            {connected
              ? t("profile.syncConnected")
              : t(failed ? "profile.syncUnreachable" : "profile.syncChecking")}
          </span>
          {failed ? null : updatedAt
            ? ` · ${formatDateTime(updatedAt, locale)}`
            : ` · ${t("profile.syncNeverSaved")}`}
        </p>
        {localSolves !== undefined ? (
          <p className="-mt-2 mb-4 text-xs text-muted">
            {t("profile.syncCounts", {
              cloud: cloudSolves === null || cloudSolves === undefined ? "—" : formatNumber(cloudSolves, locale),
              local: formatNumber(localSolves, locale),
            })}
          </p>
        ) : null}
        <Button
          variant="primary"
          size="md"
          className="w-full"
          type="button"
          onClick={onSync}
          loading={pending}
          >
          {pending
            ? t("profile.syncPending")
            : t("profile.syncNow")}
        </Button>
      </div>
    </div>
  );
}
