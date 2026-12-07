import { buttonClass } from "@/components/ui/Button";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { ISSUES_URL } from "@/features/info/lib/links";

const SECTIONS = ["local", "account", "sync", "video", "telemetry", "thirdParty", "delete", "children"] as const;

export default function Privacy() {
  const { t } = useLanguage();
  return (
    <div className={pageContainerClass("narrow")}>
      <PageHeader title={t("privacy.title")} description={t("privacy.subtitle")} />
      <article className="mx-auto max-w-2xl">
      <p className="-mt-6 mb-10 text-center text-sm text-muted">{t("privacy.updated")}</p>
      <div className="flex flex-col gap-10">
        {SECTIONS.map(id => (
          <section key={id}>
            <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t(`privacy.${id}.title`)}</h2>
            <p className="m-0 mt-3 text-base leading-relaxed text-ink">{t(`privacy.${id}.body`)}</p>
          </section>
        ))}
        <section className="rounded-card bg-surface p-6 text-center">
          <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("privacy.contact.title")}</h2>
          <div className="mt-3 flex flex-col items-center gap-4">
            <p className="m-0 text-base leading-relaxed text-ink">{t("privacy.contact.body")}</p>
            <a
              className={buttonClass("outline", "md")}
              href={ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("privacy.contact.link")}
            </a>
          </div>
        </section>
      </div>
      </article>
    </div>
  );
}
