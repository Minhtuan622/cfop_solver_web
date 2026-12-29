import { WcaLoadError } from "@/features/wca/components/WcaLoadError";
import { Link, useRoute } from "wouter";
import { PageHeader, SkeletonList, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import { wcaEventName } from "@/lib/wcaEvents";
import { rankText } from "@/features/wca/lib/personRanks";
import { PersonStatsGrid } from "@/features/wca/components/PersonStat";

/** Trang chi tiết thống kê của một người chơi WCA (điện thoại tách khỏi trang tóm tắt). */
export default function WcaPersonDetailsPage() {
  const { language, t } = useLanguage();
  const [, params] = useRoute("/wca/persons/:wcaId/details");
  const wcaId = params?.wcaId ?? "";
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.person.queryOptions({ wcaId }, { enabled: Boolean(wcaId), staleTime: 10 * 60 * 1000, retry: false }));
  const person = query.data;
  return (
    <div className={pageContainerClass("narrow")}>
      <PageHeader
        title={person?.name ?? t("wcax.person.title")}
        description={person ? `${person.wcaId} · ${flagEmoji(person.countryIso2)} ${person.countryName}` : undefined}
        mobileDescription
      />
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <WcaLoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : null}
      {person ? (
        <div className="flex flex-col gap-5">
        <p className="m-0 text-center text-sm">
          <Link href={`/wca/persons/${person.wcaId}`} className="inline-flex min-h-6 items-center text-primary underline underline-offset-2">
            {t("wcax.person.backToProfile", { name: person.name })}
          </Link>
        </p>
        <PersonStatsGrid person={person} />
        {person.personalRecords.length ? (
          <section>
            <h2 className="mb-2 mt-0 text-sm font-semibold tracking-tight text-ink">{t("wcax.person.ranks")}</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {person.personalRecords.map(record => (
                <li key={record.eventId} className="rounded-panel bg-surface px-4 py-3 text-sm">
                  <p className="m-0 font-semibold text-ink">{wcaEventName(record.eventId, language)}</p>
                  <p className="m-0 text-xs text-muted">{t("wca.mine.pr.single")}: {rankText(record.singleRanks)}</p>
                  <p className="m-0 text-xs text-muted">{t("wca.mine.pr.average")}: {rankText(record.averageRanks)}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        </div>
      ) : null}
    </div>
  );
}
