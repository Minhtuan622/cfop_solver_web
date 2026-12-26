import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Target } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";

/** Danh hiệu đoán podium của một người. Chưa đạt gì thì không chiếm chỗ. */
export function PodiumBadges({ accountId }: { accountId: number }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const badges = useQuery(trpc.podium.badges.queryOptions({ accountId }, { staleTime: 5 * 60_000, retry: false }));
  if (!badges.data?.length) return null;
  return (
    <ul aria-label={t("podium.badges")} className="m-0 mt-3 flex list-none flex-wrap justify-center gap-2 p-0">
      {badges.data.map(({ badge, count }) => (
        <li key={badge}>
          <Link href="/podium?tab=board" className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary hover:underline">
            <Target aria-hidden="true" />
            {t(`podium.badge.${badge}`, { count })}
          </Link>
        </li>
      ))}
    </ul>
  );
}
