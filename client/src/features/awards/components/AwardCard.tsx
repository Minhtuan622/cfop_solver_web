import type { ReactNode } from "react";
import { Trophy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { WordParams } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { AWARD_ICONS } from "../lib/awardIcons";

/** Thẻ một hạng mục: biểu tượng, tên, điều kiện một dòng và phần nội dung. */
export function AwardCard({ category, className, titleParams, children }: { category: string; className?: string; titleParams?: WordParams; children: ReactNode }) {
  const { t } = useLanguage();
  const AwardIcon = AWARD_ICONS[category] ?? Trophy;
  const headingId = `award-${category}`;
  return (
    <section aria-labelledby={headingId} className={cn("flex min-w-0 flex-col gap-4 rounded-card bg-surface p-5", className)}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-lg text-primary">
          <AwardIcon />
        </span>
        <div className="min-w-0">
          <h3 id={headingId} className="m-0 text-base font-semibold tracking-tight text-ink">{t(`awards.${category}`, titleParams)}</h3>
          <p className="m-0 text-xs leading-relaxed text-muted">{t(`awards.${category}.rule`)}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
