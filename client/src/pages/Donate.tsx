import { toast } from "sonner";
import { buttonClass } from "@/components/ui/Button";
import { Bug, GitPullRequest, Heart, Share2, Star } from "@/components/ui/Icon";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { DonateQrPanel } from "@/features/info/components/DonateQrPanel";
import { InfoTile } from "@/features/info/components/InfoTile";
import { DONATE_LINKS, DONATE_QR, REPOSITORY_URL } from "@/features/info/lib/links";
import { shareOrCopy } from "@/lib/share";

export default function Donate() {
  const { t } = useLanguage();

  const share = () => {
    const url = typeof window === "undefined" ? REPOSITORY_URL : window.location.origin;
    void shareOrCopy({ title: t("share.previewTitle"), url }).then(outcome => {
      if (outcome === "copied") toast.success(t("share.copied"));
      if (outcome === "failed") toast.error(t("share.manual") + " " + url);
    });
  };

  return (
    <div className={pageContainerClass("wide")}>
      <PageSplit
        title={t("donate.title")}
        side={
          <section
            data-theme="light"
            aria-labelledby="donate-money-title"
            className="flex flex-col gap-4 rounded-card bg-tile-yellow p-5 text-on-tile-light sm:p-6"
          >
            <div className="flex items-start gap-3">
              <Heart className="mt-1 size-6 shrink-0" aria-hidden="true" />
              <div>
                <h2 id="donate-money-title" className="m-0 font-display text-2xl font-bold tracking-tight">
                  {t("donate.money.title")}
                </h2>
                <p className="m-0 mt-1 text-sm leading-relaxed">{t("donate.money.body")}</p>
              </div>
            </div>
            <DonateQrPanel items={DONATE_QR} />
            {DONATE_LINKS.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {DONATE_LINKS.map(link => (
                  <a
                    key={link.id}
                    className={buttonClass("primary", "md")}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            ) : null}
          </section>
        }
      >
        <section aria-labelledby="donate-free-title" className="flex flex-col gap-4">
          <h2 id="donate-free-title" className="m-0 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t("donate.free.title")}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 short:grid-cols-2">
            <InfoTile
              color="red"
              icon={Star}
              title={t("donate.free.starTitle")}
              body={t("donate.free.star")}
              href={REPOSITORY_URL}
              external
              className="sm:min-h-60"
            />
            <InfoTile
              color="blue"
              icon={Share2}
              title={t("donate.free.shareTitle")}
              body={t("donate.free.share")}
              onClick={share}
              className="sm:min-h-60"
            />
            <InfoTile
              color="green"
              icon={Bug}
              title={t("donate.free.reportTitle")}
              body={t("donate.free.report")}
              href="/report-bug"
            />
            <InfoTile
              color="orange"
              icon={GitPullRequest}
              title={t("donate.free.contributeTitle")}
              body={t("donate.free.contribute")}
              href={`${REPOSITORY_URL}/pulls`}
              external
            />
          </div>
          <p className="m-0 mt-2 font-display text-xl font-semibold text-ink">{t("donate.thanks")}</p>
        </section>
      </PageSplit>
    </div>
  );
}
