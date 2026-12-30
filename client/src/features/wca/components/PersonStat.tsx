import { formatNumber } from "@/lib/locale";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
export function PersonStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-panel bg-surface px-4 py-3">
      <p className="m-0 text-xs font-semibold text-muted">{label}</p>
      <p className="m-0 mt-0.5 font-display text-2xl font-bold tabular-nums text-ink">{formatNumber(value, "en-US")}</p>
    </div>
  );
}

type PersonTotals = {
  competitionCount: number;
  totalSolves: number;
  medals: { gold: number; silver: number; bronze: number };
  records: { total: number };
};

/** Sáu con số tổng của một vận động viên, dùng ở trang hồ sơ và trang chi tiết. */
export function PersonStatsGrid({ person, className }: { person: PersonTotals; className?: string }) {
  const { t } = useLanguage();
  return (
    <div className={cn("grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(40%,7.5rem)),1fr))] gap-2 sm:grid-cols-4 lg:grid-cols-6", className)}>
      <PersonStat label={t("wcax.person.competitions")} value={person.competitionCount} />
      <PersonStat label={t("wcax.person.solves")} value={person.totalSolves} />
      <PersonStat label={t("wcax.person.gold")} value={person.medals.gold} />
      <PersonStat label={t("wcax.person.silver")} value={person.medals.silver} />
      <PersonStat label={t("wcax.person.bronze")} value={person.medals.bronze} />
      <PersonStat label={t("wcax.person.records")} value={person.records.total} />
    </div>
  );
}
