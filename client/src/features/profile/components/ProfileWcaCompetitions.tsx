import { useEffect, useRef } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { MyCompetitionsPanel } from "@/features/wca";

export const PROFILE_WCA_COMPETITIONS_ID = "wca-competitions";

/** The linked WCA account's competitions; the account menu links here with #wca-competitions. */
export function ProfileWcaCompetitions() {
  const { t } = useLanguage();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash === `#${PROFILE_WCA_COMPETITIONS_ID}`) ref.current?.scrollIntoView({ block: "start" });
  }, []);
  return (
    <section ref={ref} id={PROFILE_WCA_COMPETITIONS_ID} aria-labelledby="profile-wca-competitions-title" className="min-w-0 scroll-mt-24">
      <h2 id="profile-wca-competitions-title" className="mb-3 mt-0 px-1 text-base font-semibold tracking-tight text-ink">
        {t("account.myCompetitions")}
      </h2>
      <MyCompetitionsPanel compact />
    </section>
  );
}
