import { Button } from "@/components/ui/Button";
import { Lock } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { requestSignIn } from "@/lib/signInRequest";

export type SettingsAccountStatus = "pending" | "guest" | "signedIn" | "error";

/** Thay cho nội dung nhóm cần đăng nhập: không dựng thông tin riêng tư khi chưa biết là ai. */
export function SettingsSignInNotice({
  status,
  groupLabel,
  onRetry,
  onLeave,
}: {
  status: SettingsAccountStatus;
  groupLabel: string;
  onRetry: () => void;
  onLeave: () => void;
}) {
  const { t } = useLanguage();
  if (status === "pending") {
    return (
      <p className="m-0 rounded-card bg-surface px-4 py-6 text-sm text-muted sm:px-6" role="status">
        {t("settings.account.checking")}
      </p>
    );
  }
  const failed = status === "error";
  return (
    <section className="flex flex-col items-start gap-3 rounded-card bg-surface px-4 py-6 sm:px-6">
      <Lock className="text-2xl text-muted" aria-hidden="true" />
      <p className="m-0 text-lg font-semibold text-ink">
        {failed ? t("settings.account.error") : t("settings.account.signInTitle", { group: groupLabel })}
      </p>
      <p className="m-0 text-sm leading-relaxed text-muted">
        {failed ? t("settings.account.errorHelp") : t("settings.account.signInHelp")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="primary" size="md" className="max-w-full whitespace-normal!" onClick={failed ? onRetry : requestSignIn}>
          {failed ? t("settings.account.retry") : t("settings.account.signIn")}
        </Button>
        <Button type="button" variant="soft" size="md" className="max-w-full whitespace-normal!" onClick={onLeave}>
          {t("settings.account.leave")}
        </Button>
      </div>
    </section>
  );
}
