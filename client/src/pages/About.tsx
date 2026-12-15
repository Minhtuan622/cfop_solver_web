import { StickerCube } from "@/components/common/StickerCube";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { ArrowRight, BookOpenCheck, ExternalLink, Puzzle, Timer, Trophy } from "@/components/ui/Icon";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { useDesk } from "@/lib/useDesk";
import { InfoIconBox } from "@/features/info/components/InfoIconBox";
import { REPOSITORY_URL } from "@/features/info/lib/links";

const FEATURES = [
  { id: "solve", icon: Puzzle, href: "/learn/solve" },
  { id: "timer", icon: Timer, href: "/timer" },
  { id: "study", icon: BookOpenCheck, href: "/learn/review" },
  { id: "compete", icon: Trophy, href: "/rooms" },
] as const;

export default function About() {
  const { t } = useLanguage();
  const desk = useDesk();
  const mission = (
    <section>
      <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("about.mission.title")}</h2>
      <p className="mb-0 mt-3 text-base leading-relaxed text-ink desk:mt-2 desk:text-sm">{t("about.mission.body")}</p>
    </section>
  );
  const tech = (
    <section>
      <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("about.tech.title")}</h2>
      <p className="mb-0 mt-3 text-base leading-relaxed text-ink desk:mt-2 desk:text-sm">{t("about.tech.body")}</p>
    </section>
  );
  const privacyLink = (
    <p className="m-0 text-sm text-muted">
      <Link href="/privacy" className="underline">
        {t("privacy.link")}
      </Link>
    </p>
  );
  return (
    <div className={pageContainerClass("wide", "flex flex-col gap-6 sm:gap-10 desk:gap-4")}>
      <header className="grid items-center gap-8 py-6 sm:py-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:py-16 desk:!py-2">
        <div className="flex flex-col items-start">
        <span className="inline-flex rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-semibold text-muted">
          {t("about.eyebrow")}
        </span>
        <h1 className="mt-5 max-w-4xl text-balance font-display text-4xl font-bold leading-[0.98] tracking-tight text-ink sm:text-6xl xl:text-7xl short:!text-4xl desk:!text-5xl">
          {t("about.hero.title")}
        </h1>
        <p className="mb-0 mt-4 max-w-2xl text-balance text-base leading-relaxed text-muted sm:text-lg">
          {t("about.subtitle")}
        </p>
        <div className="mt-8 flex w-full flex-col gap-2 sm:flex-row desk:mt-5">
          <Link href="/learn" className={cn(buttonClass("primary", "md"), "w-full sm:w-auto")}>
            {t("about.hero.cta")}
            <ArrowRight aria-hidden="true" />
          </Link>
          <a
            className={cn(buttonClass("secondary", "md"), "w-full sm:w-auto")}
            href={REPOSITORY_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("about.open.link")}
            <ExternalLink aria-hidden="true" />
          </a>
        </div>
        </div>
        <StickerCube size={desk ? 150 : 220} className="max-lg:hidden" />
      </header>

      <section aria-labelledby="about-features" className="w-full">
        <h2 id="about-features" className="sr-only">
          {t("about.features.title")}
        </h2>
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-4">
          {FEATURES.map(feature => (
            <li key={feature.id} className="flex">
              <Link
                href={feature.href}
                className="flex w-full flex-col gap-4 rounded-card bg-surface p-5 transition-colors hover:bg-menu sm:p-6 desk:flex-row desk:items-start desk:gap-3 desk:!p-4"
              >
                <InfoIconBox icon={feature.icon} />
                <span className="min-w-0">
                  <span className="block text-base font-semibold text-ink">
                    {t(`about.featureTitle.${feature.id}`)}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted">
                    {t(`about.features.${feature.id}`)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {desk ? (
        /* Máy tính: mục tiêu, công nghệ và lời mời mã nguồn mở chung một hàng để cả trang vừa một màn hình. */
        <div className="grid grid-cols-3 gap-6">
          {mission}
          {tech}
          <section className="flex flex-col items-start gap-3 rounded-card bg-primary-soft p-5">
            <h2 className="m-0 font-display text-xl font-bold tracking-tight text-ink">{t("about.open.title")}</h2>
            <p className="m-0 text-sm leading-relaxed text-ink">{t("about.open.body")}</p>
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <a className={buttonClass("primary", "sm")} href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
                {t("about.open.link")}
                <ExternalLink aria-hidden="true" />
              </a>
              {privacyLink}
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="grid gap-10 py-6 md:grid-cols-2 md:gap-16">
            {mission}
            {tech}
          </div>

          <section className="flex w-full flex-col items-start gap-4 rounded-card bg-primary-soft p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div>
              <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("about.open.title")}</h2>
              <p className="m-0 mt-2 max-w-2xl text-sm leading-relaxed text-ink sm:text-base">{t("about.open.body")}</p>
            </div>
            <a
              className={buttonClass("primary", "md")}
              href={REPOSITORY_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("about.open.link")}
              <ExternalLink aria-hidden="true" />
            </a>
          </section>
          {privacyLink}
        </>
      )}
    </div>
  );
}
