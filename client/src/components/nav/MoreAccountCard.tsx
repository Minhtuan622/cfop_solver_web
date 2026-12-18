import { Link } from "wouter";
import { BoxArrowRight, PersonCircle, Settings, ShieldCheck } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { PillGroup } from "@/components/ui/DesignSystem";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import type { useCfopAccountSession } from "@/features/profile";
import { initials } from "@/features/profile/lib/profilePresentation";
import type { Language } from "@/lib/i18n";
import type { Theme } from "@/lib/theme";

/**
 * Thẻ tài khoản đầu sheet "Thêm" trên điện thoại (thay cho nút tài khoản ở thanh trên):
 * danh tính, đăng nhập/đăng ký, cài đặt, ngôn ngữ và giao diện.
 */
export type AccountSession = ReturnType<typeof useCfopAccountSession>;

export function MoreAccountCard({ session, onNavigate }: { session: AccountSession; onNavigate: () => void }) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const account = session.account;
  const identity = (
    <>
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-3 text-base font-semibold text-ink">
        {account ? (
          account.avatarUrl ? (
            <img
              src={account.avatarUrl}
              alt={t("account.avatarAlt", { name: account.displayName })}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            initials(account.displayName)
          )
        ) : (
          <PersonCircle className="text-2xl text-muted" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold text-ink">
          {account ? account.displayName : t("account.guest")}
        </span>
        <span className="block truncate text-xs text-muted">
          {account
            ? account.wcaId
              ? t("account.wcaId", { id: account.wcaId })
              : t("account.profile")
            : t("account.guestHint")}
        </span>
      </span>
    </>
  );

  return (
    <>
      <section aria-label={t("nav.utilities")} className="flex flex-col gap-3 rounded-card bg-surface-2 p-3">
        {account ? (
          <Link
            href="/profile"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-panel focus-visible:ring-4 focus-visible:ring-primary/20"
          >
            {identity}
          </Link>
        ) : (
          <>
            <div className="flex items-center gap-3">{identity}</div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => {
                  onNavigate();
                  session.show("login");
                }}
              >
                {t("account.signIn")}
              </Button>
              <Button
                type="button"
                variant="soft"
                size="md"
                onClick={() => {
                  onNavigate();
                  session.show("register");
                }}
              >
                {t("account.register")}
              </Button>
            </div>
          </>
        )}
        <div className="flex flex-col gap-2">
          <PillGroup<Language>
            fill
            size="sm"
            label={t("language.label")}
            value={language}
            onChange={setLanguage}
            options={[
              { value: "vi", label: "Tiếng Việt" },
              { value: "en", label: "English" },
            ]}
          />
          <PillGroup<Theme>
            fill
            size="sm"
            label={t("theme.label")}
            value={theme}
            onChange={setTheme}
            options={[
              { value: "light", label: t("theme.light") },
              { value: "dark", label: t("theme.dark") },
              { value: "system", label: t("theme.system") },
            ]}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/settings"
            onClick={onNavigate}
            className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface text-sm font-semibold text-ink"
          >
            <Settings aria-hidden="true" className="text-base text-muted" />
            {t("nav.settings")}
          </Link>
          {account ? (
            <Button
              type="button"
              variant="soft"
              size="md"
              disabled={session.logoutPending}
              onClick={() => session.logout.mutate()}
            >
              <BoxArrowRight aria-hidden="true" className="text-base" />
              {t("account.logout")}
            </Button>
          ) : null}
          {account?.isAdmin ? (
            <Link
              href="/admin"
              onClick={onNavigate}
              className="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface text-sm font-semibold text-ink"
            >
              <ShieldCheck aria-hidden="true" className="text-base text-muted" />
              {t("admin.title")}
            </Link>
          ) : null}
        </div>
      </section>
    </>
  );
}
