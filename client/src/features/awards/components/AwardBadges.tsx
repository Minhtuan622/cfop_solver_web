import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Trophy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { awardMonthLabel } from "../lib/awardFormat";

/** Số danh hiệu hiện trên trang cá nhân; còn lại xem ở bảng vinh danh. */
const SHOWN = 6;

/** Danh hiệu Cubing Awards của một người. Chưa có giải nào thì không chiếm chỗ. */
export function AwardBadges({ accountId }: { accountId: number }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const awards = useQuery(trpc.awards.forAccount.queryOptions({ accountId }, { staleTime: 5 * 60_000, retry: false }));
  if (!awards.data?.length) return null;
  return (
    <ul aria-label={t("awards.badges")} className="m-0 mt-3 flex list-none flex-wrap justify-center gap-2 p-0">
      {awards.data.slice(0, SHOWN).map(award => (
        <li key={`${award.month}-${award.category}`}>
          <Link href="/awards?tab=hall" className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary hover:underline">
            <Trophy aria-hidden="true" />
            {t("awards.badge", { name: t(`awards.${award.category}`), month: awardMonthLabel(award.month, language) })}
          </Link>
        </li>
      ))}
    </ul>
  );
}
