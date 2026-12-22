import { pageContainerClass } from "@/components/ui/StudioUI";
import { AlertCircle } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <div className={pageContainerClass("wide")}>
      <div className="grid items-center gap-6 py-10 sm:py-16 short:grid-cols-2 short:py-4 lg:min-h-[calc(100dvh-14rem)] lg:grid-cols-2 lg:gap-16">
        <h1 className="m-0 font-display text-8xl font-bold leading-none tracking-[-0.06em] text-ink sm:text-[12rem] xl:text-[16rem] short:text-8xl">404</h1>
        <div>
          <AlertCircle className="mb-4 text-4xl text-danger" />
          <h2 className="m-0 font-display text-3xl font-bold tracking-tight sm:text-5xl short:text-3xl">
            {t("notFound.title")}
          </h2>
          <p className="mb-0 mt-3 text-base text-muted sm:text-lg">{t("notFound.detail")}</p>
        </div>
      </div>
    </div>
  );
}
