import type { ReactNode } from "react";
import { Link } from "wouter";
import { ExternalLink, GeoAlt, KeyRound, LayoutGrid, Pencil, Settings, ShieldCheck, Target, Timer, Trash2, Unlink } from "@/components/ui/Icon";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { useLanguage } from "@/contexts/LanguageContext";
import { initials } from "../lib/profilePresentation";

const chipClass = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold";

export type ProfileHeroWca = {
  id: string;
  country?: string;
  profileUrl: string;
  unlinkPending: boolean;
  onUnlink: () => void;
};

/** Một card duy nhất cho danh tính (trên điện thoại xếp thành một hàng gọn: ảnh, tên, nút menu), mọi nút chức năng (gom trong một menu) và phần WCA (children). */
export function ProfileHero({
  account,
  goalLabel,
  wca,
  onEdit,
  onChangePassword,
  onDelete,
  onOpenLayout,
  children,
}: {
  account: { displayName: string; bio?: string | null; avatarUrl?: string | null };
  goalLabel: string;
  wca: ProfileHeroWca | null;
  onEdit: () => void;
  onChangePassword: () => void;
  onDelete: () => void;
  onOpenLayout?: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <section className="px-1 py-4 sm:py-8 max-md:py-0 md:max-lg:py-2">
      <div className="relative flex items-start justify-center max-md:items-center max-md:gap-3 md:max-lg:items-center md:max-lg:gap-5">
        <div className="flex min-w-0 flex-col items-center gap-3 px-10 text-center sm:gap-4 max-md:flex-1 max-md:flex-row max-md:px-0 max-md:text-left md:max-lg:flex-1 md:max-lg:flex-row md:max-lg:gap-5 md:max-lg:px-0 md:max-lg:text-left">
          <div
            className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-3 text-2xl font-semibold text-ink sm:size-24 sm:text-3xl max-md:size-14 max-md:text-lg"
            aria-label={t("profile.avatarAlt")}
          >
            {account.avatarUrl ? (
              <img src={account.avatarUrl} alt={t("profile.avatarAlt")} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
            ) : (
              initials(account.displayName)
            )}
          </div>
          <div className="min-w-0">
            <h1 className="m-0 break-words font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl lg:text-4xl short:!text-3xl max-md:line-clamp-2 max-md:text-xl max-md:leading-tight md:max-lg:line-clamp-2 md:max-lg:text-4xl md:max-lg:leading-tight">
              {account.displayName}
            </h1>
            {account.bio ? <p className="m-0 mt-1 text-sm text-muted max-md:line-clamp-1">{account.bio}</p> : null}
          </div>
        </div>
        <Dropdown
          id="profile-menu"
          variant="soft"
          label={t("profile.menu")}
          className="absolute right-0 top-0 shrink-0 max-md:static md:max-lg:static"
          button={
            <>
              <Settings aria-hidden="true" />
              <span className="hidden sm:inline">{t("profile.menu")}</span>
            </>
          }
        >
          <DropdownItem asChild>
            <Link href="/timer" className={MENU_ITEM_CLASS}>
              <Timer aria-hidden="true" />
              {t("profile.openTimer")}
            </Link>
          </DropdownItem>
          <DropdownItem asChild onSelect={onEdit}>
            <button type="button" className={MENU_ITEM_CLASS}>
              <Pencil aria-hidden="true" />
              {t("profile.editProfile")}
            </button>
          </DropdownItem>
          <DropdownItem asChild onSelect={onChangePassword}>
            <button type="button" className={MENU_ITEM_CLASS}>
              <KeyRound aria-hidden="true" />
              {t("profile.changePassword")}
            </button>
          </DropdownItem>
          {onOpenLayout ? (
            <DropdownItem asChild onSelect={onOpenLayout}>
              <button type="button" className={MENU_ITEM_CLASS}>
                <LayoutGrid aria-hidden="true" />
                {t("layout.open")}
              </button>
            </DropdownItem>
          ) : null}
          <DropdownItem asChild>
            <Link href="/privacy" className={MENU_ITEM_CLASS}>
              <ShieldCheck aria-hidden="true" />
              {t("privacy.link")}
            </Link>
          </DropdownItem>
          <DropdownItem asChild onSelect={onDelete}>
            <button type="button" className={`${MENU_ITEM_CLASS} text-danger`}>
              <Trash2 aria-hidden="true" />
              {t("profile.deleteAccount")}
            </button>
          </DropdownItem>
          {wca ? (
            <>
              <DropdownItem asChild>
                <a className={MENU_ITEM_CLASS} href={wca.profileUrl} target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden="true" />
                  {t("profile.wcaOpen")}
                </a>
              </DropdownItem>
              <DropdownItem asChild disabled={wca.unlinkPending} onSelect={wca.onUnlink}>
                <button type="button" className={`${MENU_ITEM_CLASS} text-danger`}>
                  <Unlink aria-hidden="true" />
                  {wca.unlinkPending ? t("profile.wcaUnlinkPending") : t("profile.wcaUnlink")}
                </button>
              </DropdownItem>
            </>
          ) : null}
        </Dropdown>
      </div>
      <div className="mt-3 mb-4 flex flex-wrap justify-center gap-2 max-md:mb-0 max-md:justify-start md:max-lg:mb-0 md:max-lg:justify-start">
        <span className={`${chipClass} bg-surface-2 text-muted`}>
          <Target className="text-sm" aria-hidden="true" />
          {t("profile.goalChip", { goal: goalLabel })}
        </span>
        {wca ? <span className={`${chipClass} bg-primary-soft text-primary`}>{wca.id}</span> : null}
        {wca?.country ? (
          <span className={`${chipClass} bg-surface-2 text-muted`}>
            <GeoAlt className="text-sm" aria-hidden="true" />
            {wca.country}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}
