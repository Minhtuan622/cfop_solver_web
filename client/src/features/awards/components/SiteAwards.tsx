import { Link } from "wouter";
import type { DataAward } from "@shared/awards";
import { useLanguage } from "@/contexts/LanguageContext";
import { awardValueLabel } from "../lib/awardFormat";
import { AwardCard } from "./AwardCard";
import { AwardPerson, type AwardPersonData } from "./AwardPerson";

/** Số người đồng hạng hiện tên trong một thẻ. */
const SHOWN = 3;

export type SiteAward = { category: DataAward; leaders: (AwardPersonData & { value: number; postId: number | null })[] };

/** Giải web tự trao: ai đang dẫn đầu từng hạng mục trong tháng. */
export function SiteAwards({ awards }: { awards: SiteAward[] }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-center text-sm text-muted">{t("awards.web.note")}</p>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {awards.map(({ category, leaders }) => (
          <AwardCard key={category} category={category}>
            {leaders.length === 0 ? (
              <p className="m-0 text-sm text-muted">{t("awards.web.empty")}</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {leaders.slice(0, SHOWN).map(leader => (
                  <AwardPerson
                    key={leader.accountId}
                    person={leader}
                    detail={awardValueLabel(category, leader.value, t)}
                    action={leader.postId ? (
                      <Link href={`/community/p/${leader.postId}`} className="text-sm font-semibold text-primary hover:underline">
                        {t("awards.web.post")}
                      </Link>
                    ) : null}
                  />
                ))}
              </ul>
            )}
            {leaders.length > SHOWN ? <p className="m-0 text-xs text-muted">{t("awards.web.more", { count: leaders.length - SHOWN })}</p> : null}
          </AwardCard>
        ))}
      </div>
    </div>
  );
}
