import { Globe, LogIn } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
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
}: {
  wcaId: string | null | undefined;
  wcaProfile: WcaProfileData | undefined;
  refreshing: boolean;
  loading: boolean;
  entries: SolveHistoryEntry[];
  oauthConfigured: boolean | undefined;
  oauthPending: boolean;
  onStartOAuth: () => void;
}) {
  const { t } = useLanguage();
  if (wcaId) {
    return (
      <>
        {refreshing ? (
          <div className="mt-4">
            <RefreshIndicator label={t("profile.wcaRefreshing")} />
          </div>
        ) : null}
        {loading ? <SkeletonCard lines={4} className="mt-4" label={t("profile.wcaLoading")} /> : null}
        {wcaProfile ? <WcaProfileDetails profile={wcaProfile} entries={entries} /> : null}
      </>
    );
  }
  return (
    <div className="@container mt-5 rounded-panel bg-surface-2 p-4 max-md:mt-3 max-md:p-3">
      {/* Xếp theo bề rộng của chính thẻ: đủ rộng thì nút đứng bên cạnh, hẹp thì chữ chiếm trọn hàng và nút xuống dưới. */}
      <div className="flex flex-col gap-3 @md:flex-row @md:items-center">
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary max-md:size-8 max-md:rounded-xl">
          <Globe aria-hidden="true" className="text-xl max-md:text-base" />
        </span>
        {/* Chữ phóng to mà cột hẹp thì biểu tượng đứng riêng một hàng, chữ được cả bề rộng. */}
        <div className="min-w-[min(100%,10rem)] flex-1">
          <h2 className="m-0 text-base font-semibold tracking-tight text-ink">{t("profile.wcaLinkTitle")}</h2>
          <p className="m-0 mt-0.5 text-sm text-muted max-md:hidden">{t("profile.wcaLinkHint")}</p>
          <p className="m-0 mt-1 text-xs text-muted">
            {oauthConfigured === false ? t("profile.wcaOauthOffTitle") : t("profile.wcaLinkPrivacy")}
          </p>
        </div>
      </div>
      <Button
        variant="primary"
        type="button"
        disabled={oauthConfigured !== true || oauthPending}
        onClick={onStartOAuth}
        className="w-full shrink-0 @md:w-auto"
      >
        <LogIn aria-hidden="true" />
        {oauthPending ? t("profile.wcaOauthLinkPending") : t("profile.wcaOauthLink")}
      </Button>
      </div>
    </div>
  );
}

export function WcaUnlinkDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div>
            <DialogTitle>{t("profile.wcaUnlinkTitle")}</DialogTitle>
            <DialogDescription>{t("profile.wcaUnlinkDetail")}</DialogDescription>
          </div>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" size="md" type="button" onClick={() => onOpenChange(false)}>
            {t("profile.wcaUnlinkCancel")}
          </Button>
          <Button
            variant="dangerSolid"
            size="md"
            type="button"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            {t("profile.wcaUnlink")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
