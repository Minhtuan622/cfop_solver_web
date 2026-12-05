import { buttonClass } from "@/components/ui/Button";
import { PageHeader, SectionCard } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { ISSUES_URL } from "@/features/info/lib/links";

const SECTIONS = ["local", "account", "sync", "video", "telemetry", "thirdParty", "delete", "children"] as const;

export default function Privacy() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader title={t("privacy.title")} description={t("privacy.subtitle")} />
      <p className="mb-4 mt-0 text-sm text-muted">{t("privacy.updated")}</p>
      <div className="flex flex-col gap-4">
        {SECTIONS.map(id => (
          <SectionCard key={id} title={t(`privacy.${id}.title`)}>
            <p className="m-0 text-sm leading-relaxed text-ink">{t(`privacy.${id}.body`)}</p>
          </SectionCard>
        ))}
        <SectionCard title={t("privacy.contact.title")}>
          <div className="flex flex-col gap-3">
            <p className="m-0 text-sm leading-relaxed text-ink">{t("privacy.contact.body")}</p>
            <a
              className={buttonClass("outline", "md")}
              href={ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("privacy.contact.link")}
            </a>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
