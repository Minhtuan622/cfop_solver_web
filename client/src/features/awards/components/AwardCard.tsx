import type { ReactNode } from "react";
import type { AwardCategory } from "@shared/awards";
import { useLanguage } from "@/contexts/LanguageContext";
import { AWARD_ICONS } from "../lib/awardIcons";

/** Thẻ một hạng mục: biểu tượng, tên, điều kiện một dòng và phần nội dung. */
export function AwardCard({ category, children }: { category: AwardCategory; children: ReactNode }) {
  const { t } = useLanguage();
  const AwardIcon = AWARD_ICONS[category];
  const headingId = `award-${category}`;
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-4 rounded-card bg-surface p-5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-lg text-primary">
          <AwardIcon />
        </span>
        <div className="min-w-0">
          <h2 id={headingId} className="m-0 text-base font-semibold tracking-tight text-ink">{t(`awards.${category}`)}</h2>
          <p className="m-0 text-xs leading-relaxed text-muted">{t(`awards.${category}.rule`)}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
