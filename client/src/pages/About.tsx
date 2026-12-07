import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { ArrowRight, BookOpenCheck, ExternalLink, Puzzle, Timer, Trophy } from "@/components/ui/Icon";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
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
  return (
    <div className={pageContainerClass("narrow", "flex flex-col gap-4 sm:gap-6")}>
      <header className="flex flex-col items-center px-2 py-8 text-center sm:py-14">
        <span className="inline-flex rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-semibold text-muted">
          {t("about.eyebrow")}
        </span>
        <h1 className="mt-5 max-w-3xl text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-6xl">
          {t("about.hero.title")}
        </h1>
        <p className="mb-0 mt-4 max-w-2xl text-balance text-base leading-relaxed text-muted sm:text-lg">
          {t("about.subtitle")}
        </p>
        <div className="mt-8 flex w-full flex-col justify-center gap-2 sm:flex-row">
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
      </header>

      <section aria-labelledby="about-features" className="mx-auto w-full max-w-2xl">
        <h2 id="about-features" className="sr-only">
          {t("about.features.title")}
        </h2>
        <ul className="m-0 flex list-none flex-col gap-1 rounded-card bg-surface p-2 sm:p-3">
          {FEATURES.map(feature => (
            <li key={feature.id} className="flex">
              <Link
                href={feature.href}
                className="flex w-full gap-4 rounded-panel p-3 transition-colors hover:bg-surface-2 sm:p-4"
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

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-10 py-6">
        <section>
          <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("about.mission.title")}</h2>
          <p className="mb-0 mt-3 text-base leading-relaxed text-ink">{t("about.mission.body")}</p>
        </section>
        <section>
          <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("about.tech.title")}</h2>
          <p className="mb-0 mt-3 text-base leading-relaxed text-ink">{t("about.tech.body")}</p>
        </section>
      </div>

      <section className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 rounded-card bg-primary-soft p-6 text-center sm:p-8">
        <div>
          <h2 className="m-0 font-display text-2xl font-bold tracking-tight text-ink">{t("about.open.title")}</h2>
          <p className="m-0 mx-auto mt-2 max-w-xl text-sm leading-relaxed text-ink">{t("about.open.body")}</p>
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
      <p className="m-0 text-center text-sm text-muted">
        <Link href="/privacy" className="underline">
          {t("privacy.link")}
        </Link>
      </p>
    </div>
  );
}
