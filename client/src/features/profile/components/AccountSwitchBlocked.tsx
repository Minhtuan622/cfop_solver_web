import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useCfopAccountSession } from "@/features/profile/lib/useCfopAccountSession";

/** Bộ nhớ đầy nên chưa cất được dữ liệu của tài khoản trước: không hiện lịch sử đó cho tài khoản đang đăng nhập. */
export default function AccountSwitchBlocked() {
  const { t } = useLanguage();
  const { logout, logoutPending } = useCfopAccountSession();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-xl font-semibold text-ink">{t("profile.switchBlocked.title")}</h1>
      <p className="text-sm text-muted">{t("profile.switchBlocked.detail")}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="md" onClick={() => window.location.reload()}>
          {t("profile.switchBlocked.retry")}
        </Button>
        <Button type="button" variant="secondary" size="md" disabled={logoutPending} onClick={() => logout.mutate(undefined, { onSuccess: () => window.location.reload() })}>
          {t("account.logout")}
        </Button>
      </div>
    </main>
  );
}
