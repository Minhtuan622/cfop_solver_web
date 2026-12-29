import { Link } from "wouter";
import { ACTIVITY_AWARDS, fastestEvent, type DataAward } from "@shared/awards";
import { communityProfileHref } from "@/features/community";
import { useLanguage } from "@/contexts/LanguageContext";
import { timerEventLabel } from "@/lib/timerEvents";
import { awardValueLabel } from "../lib/awardFormat";
import { AwardCard } from "./AwardCard";
import { AwardPerson, type AwardPersonData } from "./AwardPerson";

/** Số người đồng hạng hiện tên trong một thẻ. */
const SHOWN = 3;

export type SiteAward = { category: DataAward; leaders: (AwardPersonData & { value: number; postId: number | null })[] };

/** Một bảng gọn cho 13 giải nhanh nhất, thay cho 13 thẻ. */
function FastestCard({ awards }: { awards: SiteAward[] }) {
  const { language, t } = useLanguage();
  return (
    <AwardCard category="fastest" className="sm:col-span-2 lg:col-span-4">
      <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {awards.map(({ category, leaders }) => {
          const eventId = fastestEvent(category);
          if (!eventId) return null;
          const [first] = leaders;
          return (
            <li key={category} className="flex min-w-0 items-center gap-3 rounded-panel bg-surface-2 px-3 py-2 text-sm">
              <span className="w-20 shrink-0 font-semibold text-ink">{timerEventLabel(eventId, language)}</span>
              {first ? (
                <>
                  <Link href={communityProfileHref(first.accountId)} className="flex min-w-0 flex-1 items-center self-stretch text-muted hover:underline coarse:min-h-11 coarse:min-w-11">
                    <span className="truncate">{leaders.length > 1 ? `${first.displayName} +${leaders.length - 1}` : first.displayName}</span>
                  </Link>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">{awardValueLabel(category, first.value, t)}</span>
                </>
              ) : (
                <span className="min-w-0 flex-1 text-muted">{t("awards.web.none")}</span>
              )}
            </li>
          );
        })}
      </ul>
    </AwardCard>
  );
}

/** Giải web tự trao: ai đang dẫn đầu từng hạng mục trong năm. */
export function SiteAwards({ awards }: { awards: SiteAward[] }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-center text-sm text-muted">{t("awards.web.note")}</p>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <FastestCard awards={awards} />
        {ACTIVITY_AWARDS.map(category => {
          const leaders = awards.find(award => award.category === category)?.leaders ?? [];
          return (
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
          );
        })}
      </div>
    </div>
  );
}
