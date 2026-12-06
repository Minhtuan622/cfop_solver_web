import { pageContainerClass } from "@/components/ui/StudioUI";
import { AlertCircle, Home } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();
  const { t } = useLanguage();
  return (
    <div className={pageContainerClass("compact")}>
      <div className="rounded-card bg-surface text-center">
        <div className="p-6 sm:p-8 md:p-12">
          <AlertCircle className="text-4xl text-danger mb-4" />
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">404</h1>
          <h2 className="text-lg font-semibold tracking-tight mt-4">
            {t("notFound.title")}
          </h2>
          <p className="text-muted mb-6">{t("notFound.detail")}</p>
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
