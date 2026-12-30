import type { ReactNode } from "react";
import { ExternalLink, GeoAlt, KeyRound, Pencil, Target, Trash2, Unlink } from "@/components/ui/Icon";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { initials } from "@/lib/initials";

const chipClass = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold";

export type ProfileHeroWca = {
  id: string;
  country?: string;
  profileUrl: string;
  unlinkPending: boolean;
  onUnlink: () => void;
};

/** Ảnh, tên và lời giới thiệu ở đầu trang hồ sơ; trang của mình và trang của người khác dùng chung. */
export function ProfileIdentity({
  displayName,
  bio,
  avatarUrl,
  titleAddon,
  onEdit,
}: {
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  titleAddon?: ReactNode;
  /** Hồ sơ của mình: bấm vào ảnh là sửa hồ sơ. */
  onEdit?: () => void;
}) {
  const { t } = useLanguage();
  const avatar = (
    <div
      className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-3 text-2xl font-semibold text-ink sm:size-24 sm:text-3xl max-md:size-14 max-md:text-lg"
      aria-label={t("profile.avatarAlt")}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={t("profile.avatarAlt")} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
      ) : (
        initials(displayName)
      )}
    </div>
  );
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 px-10 text-center sm:gap-4 max-md:flex-1 max-md:flex-row max-md:flex-wrap max-md:px-0 max-md:text-left md:max-lg:flex-1 md:max-lg:flex-row md:max-lg:gap-5 md:max-lg:px-0 md:max-lg:text-left">
      {onEdit ? (
        <button type="button" onClick={onEdit} aria-label={t("profile.editProfile")} title={t("profile.editProfile")} className="relative shrink-0 rounded-full">
          {avatar}
          <span className="absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full bg-surface text-xs text-ink">
            <Pencil aria-hidden="true" />
          </span>
        </button>
      ) : (
        avatar
      )}
      <div className="min-w-0 max-md:flex-1 max-md:basis-28">
        <h1 className="m-0 break-words font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl lg:text-4xl short:!text-3xl max-md:line-clamp-2 max-md:text-xl max-md:leading-tight md:max-lg:line-clamp-2 md:max-lg:text-4xl md:max-lg:leading-tight">
          {displayName}
          {titleAddon}
        </h1>
        {bio ? <p className="m-0 mt-1 text-sm text-muted max-md:line-clamp-2">{bio}</p> : null}
      </div>
    </div>
  );
}

export const profileChipClass = chipClass;

/** Một card duy nhất cho danh tính (trên điện thoại xếp thành một hàng gọn: ảnh, tên, nút menu), mọi tùy chọn (gom trong một nút Tùy chọn) và phần WCA (children). */
export function ProfileHero({
  account,
  goalLabel,
  wca,
  onEdit,
  onChangePassword,
  onDelete,
  layout,
  children,
}: {
  account: { displayName: string; bio?: string | null; avatarUrl?: string | null };
  goalLabel: string;
  wca: ProfileHeroWca | null;
  onEdit: () => void;
  onChangePassword: () => void;
  onDelete: () => void;
  layout?: PageLayoutOptions;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <section className="px-1 py-4 sm:py-8 max-md:py-0 md:max-lg:py-2">
      <div className="relative flex items-start justify-center max-md:items-center max-md:gap-3 md:max-lg:items-center md:max-lg:gap-5">
        <ProfileIdentity displayName={account.displayName} bio={account.bio} avatarUrl={account.avatarUrl} onEdit={onEdit} />
        <PageOptions layout={layout} className="absolute right-0 top-0 shrink-0 max-md:static md:max-lg:static">
          {close => (
            <>
              <OptionsGroup title={t("profile.options.account")}>
                <OptionsRow icon={<Pencil aria-hidden="true" />} label={t("profile.editProfile")} onClick={() => { close(); onEdit(); }} />
                <OptionsRow icon={<KeyRound aria-hidden="true" />} label={t("profile.changePassword")} onClick={() => { close(); onChangePassword(); }} />
                <OptionsRow icon={<Trash2 aria-hidden="true" />} label={t("profile.deleteAccount")} tone="danger" onClick={() => { close(); onDelete(); }} />
              </OptionsGroup>
              {wca ? (
                <OptionsGroup title="WCA">
                  <OptionsRow
                    icon={<ExternalLink aria-hidden="true" />}
                    label={t("profile.wcaOpen")}
                    onClick={() => {
                      close();
                      window.open(wca.profileUrl, "_blank", "noopener,noreferrer");
                    }}
                  />
                  <OptionsRow
                    icon={<Unlink aria-hidden="true" />}
                    label={wca.unlinkPending ? t("profile.wcaUnlinkPending") : t("profile.wcaUnlink")}
                    tone="danger"
                    disabled={wca.unlinkPending}
                    onClick={() => {
                      close();
                      wca.onUnlink();
                    }}
                  />
                </OptionsGroup>
              ) : null}
            </>
          )}
        </PageOptions>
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
