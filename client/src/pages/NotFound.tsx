import { pageContainerClass } from "@/components/ui/StudioUI";
import { AlertCircle, Home } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();
  const { t } = useLanguage();
  return (
    <div className={pageContainerClass("wide")}>
      <div className="grid items-center gap-6 py-10 sm:py-16 lg:min-h-[calc(100dvh-14rem)] lg:grid-cols-2 lg:gap-16">
        <h1 className="m-0 font-display text-8xl font-bold leading-none tracking-[-0.06em] text-ink sm:text-[12rem] xl:text-[16rem]">404</h1>
        <div>
          <AlertCircle className="mb-4 text-4xl text-danger" />
          <h2 className="m-0 font-display text-3xl font-bold tracking-tight sm:text-5xl">
            {t("notFound.title")}
          </h2>
          <p className="mb-6 mt-3 text-base text-muted sm:text-lg">{t("notFound.detail")}</p>
          <Button
            variant="secondary"
            size="md"
            icon={<Home className="text-base" />}
            onClick={() => setLocation("/")}
          >
            {t("notFound.home")}
          </Button>
        </div>
      </div>
    </div>
  );
}
