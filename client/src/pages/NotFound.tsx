import { Link } from "wouter";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { AlertCircle } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <div className={pageContainerClass("wide")}>
      <div className="grid items-center gap-6 py-10 sm:py-16 short:py-4 lg:min-h-[calc(100dvh-14rem)] lg:grid-cols-2 lg:gap-16">
        {/* Số 404 chỉ để trang trí: màn thấp thì nhường chỗ cho lời giải thích và lối về. */}
        <p aria-hidden="true" className="m-0 font-display text-[min(6rem,40vw)] font-bold leading-none tracking-[-0.06em] text-ink sm:text-[12rem] xl:text-[16rem] short:hidden">404</p>
        <div className="min-w-0 break-words">
          <AlertCircle className="mb-4 text-4xl text-danger short:hidden" aria-hidden="true" />
          <h1 className="m-0 font-display text-3xl font-bold tracking-tight sm:text-5xl short:text-3xl">
            {t("notFound.title")}
          </h1>
          <p className="mb-0 mt-3 text-base text-muted sm:text-lg">{t("notFound.detail")}</p>
          <Link href="/" className={`${buttonClass("primary", "md")} mt-5 min-h-11`}>
            {t("notFound.home")}
          </Link>
        </div>
      </div>
    </div>
  );
}
