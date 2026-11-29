import { useState } from "react";
import { ExternalLink, GeoAlt, Globe, LogIn, Settings, Unlink } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { RefreshIndicator, SkeletonCard } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { WcaProfileData } from "../lib/profilePresentation";
import { WcaProfileDetails } from "./WcaProfileDetails";

export function ProfileWcaSection({
  wcaId,
  wcaProfile,
  refreshing,
  loading,
  entries,
  oauthConfigured,
  oauthPending,
  onStartOAuth,
  unlinkPending,
  onUnlink,
}: {
  wcaId: string | null | undefined;
  wcaProfile: WcaProfileData | undefined;
  refreshing: boolean;
  loading: boolean;
  entries: SolveHistoryEntry[];
  oauthConfigured: boolean | undefined;
  oauthPending: boolean;
  onStartOAuth: () => void;
  unlinkPending: boolean;
  onUnlink: () => void;
}) {
  const { t } = useLanguage();
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const linkButton = (
    <Button
      variant="primary"
      type="button"
      disabled={oauthConfigured !== true || oauthPending}
      onClick={onStartOAuth}
    >
      <LogIn aria-hidden="true" />
      {oauthPending ? t("profile.wcaOauthLinkPending") : t("profile.wcaOauthLink")}
    </Button>
  );
  return (
    <section className="rounded-card bg-surface">
      <div className="p-5 sm:p-6">
        {wcaId ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="m-0 text-lg font-semibold tracking-tight text-ink">{t("profile.wcaTitle")}</h2>
                <p className="m-0 mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
                    {wcaId}
                  </span>
                  {wcaProfile ? (
                    <span className="inline-flex items-center gap-1">
                      <GeoAlt aria-hidden="true" className="text-sm" />
                      {wcaProfile.countryName || wcaProfile.countryIso2 || t("profile.wcaCountryUnknown")}
                    </span>
                  ) : null}
                </p>
              </div>
              <Dropdown
                id="wca-menu"
                variant="soft"
                label={t("profile.menu")}
                button={
                  <>
                    <Settings aria-hidden="true" />
                    {t("profile.menu")}
                  </>
                }
              >
                <DropdownItem asChild>
                  <a
                    className={MENU_ITEM_CLASS}
                    href={wcaProfile?.profileUrl ?? `https://www.worldcubeassociation.org/persons/${wcaId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink aria-hidden="true" />
                    {t("profile.wcaOpen")}
                  </a>
                </DropdownItem>
                <DropdownItem asChild disabled={unlinkPending} onSelect={() => setConfirmUnlink(true)}>
                  <button type="button" className={`${MENU_ITEM_CLASS} text-danger`}>
                    <Unlink aria-hidden="true" />
                    {unlinkPending ? t("profile.wcaUnlinkPending") : t("profile.wcaUnlink")}
                  </button>
                </DropdownItem>
              </Dropdown>
            </div>
            {refreshing ? (
              <div className="mt-4">
                <RefreshIndicator label={t("profile.wcaRefreshing")} />
              </div>
            ) : null}
            {loading ? <SkeletonCard lines={4} className="mt-4" label={t("profile.wcaLoading")} /> : null}
            {wcaProfile ? <WcaProfileDetails profile={wcaProfile} entries={entries} /> : null}
          </>
        ) : (
          <>
            <div className="flex min-w-0 items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                <Globe aria-hidden="true" className="text-xl" />
              </span>
              <div className="min-w-0">
                <h2 className="m-0 text-lg font-semibold tracking-tight text-ink">{t("profile.wcaLinkTitle")}</h2>
                <p className="m-0 mt-1 text-sm text-muted">{t("profile.wcaLinkHint")}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {linkButton}
                <span className="text-xs text-muted">
                  {oauthConfigured === false ? t("profile.wcaOauthOffTitle") : t("profile.wcaLinkPrivacy")}
                </span>
              </div>
            </div>
          </>
        )}
      </div>
      <Dialog open={confirmUnlink} onOpenChange={setConfirmUnlink}>
        <DialogContent>
          <DialogHeader>
            <div>
              <DialogTitle>{t("profile.wcaUnlinkTitle")}</DialogTitle>
              <DialogDescription>{t("profile.wcaUnlinkDetail")}</DialogDescription>
            </div>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              size="md"
              type="button"
              onClick={() => setConfirmUnlink(false)}
            >
              {t("profile.wcaUnlinkCancel")}
            </Button>
            <Button
              variant="dangerSolid"
              size="md"
              type="button"
              onClick={() => {
                setConfirmUnlink(false);
                onUnlink();
              }}
            >
              {t("profile.wcaUnlink")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
