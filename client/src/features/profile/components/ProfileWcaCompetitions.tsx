import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { buttonClass } from "@/components/ui/Button";
import { MyCompetitionsPanel } from "@/features/wca";
import { PROFILE_WCA_COMPETITIONS_ID } from "../lib/profileViews";
import { cn } from "@/lib/utils";

/** The same list works in the dashboard and the direct, read-only profile view. */
export function ProfileWcaCompetitions({ standalone = false }: { standalone?: boolean }) {
  const { t } = useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (standalone) headingRef.current?.focus();
  }, [standalone]);
  return (
    <section id={PROFILE_WCA_COMPETITIONS_ID} aria-labelledby="profile-wca-competitions-title" className="min-w-0 scroll-mt-24">
      {standalone ? (
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
          <h1 ref={headingRef} tabIndex={-1} id="profile-wca-competitions-title" className="m-0 min-w-0 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {t("account.myCompetitions")}
          </h1>
          <Link href="/profile" className={cn(buttonClass("soft", "md"), "min-h-11")}>
            {t("profile.competitions.back")}
          </Link>
        </header>
      ) : (
        <h2 id="profile-wca-competitions-title" className="mb-3 mt-0 px-1 text-base font-semibold tracking-tight text-ink">
          {t("account.myCompetitions")}
        </h2>
      )}
      <MyCompetitionsPanel compact linkProfile={standalone} />
    </section>
  );
}
