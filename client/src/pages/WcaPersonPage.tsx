import { Link, useRoute } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { ExternalLink, PersonCircle } from "@/components/ui/Icon";
import { PageHeader, SkeletonList, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import { rankText } from "@/features/wca/lib/personRanks";
import { PersonStat as Stat } from "@/features/wca/components/PersonStat";
import { ChevronRight } from "@/components/ui/Icon";
import { formatWcaRecordValue } from "@/features/wca/lib/wcaRecords";

export default function WcaPersonPage() {
  const { language, t } = useLanguage();
  const [, params] = useRoute("/wca/persons/:wcaId");
  const wcaId = params?.wcaId ?? "";
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.person.queryOptions({ wcaId }, { enabled: Boolean(wcaId), staleTime: 10 * 60 * 1000, retry: false }));
  const person = query.data;
  return (
    <div className={pageContainerClass("narrow")}>
      <PageHeader
        title={person?.name ?? t("wcax.person.title")}
        description={person ? `${person.wcaId} · ${flagEmoji(person.countryIso2)} ${person.countryName}` : undefined}
        actions={
          <>
            <Link href="/wca?tab=rankings" className={buttonClass("secondary", "md")}>
              {t("wcax.backToSearch")}
            </Link>
            {person ? (
              <Link href={`/wca/compare?a=${person.wcaId}`} className={buttonClass("secondary", "md")}>
                {t("wcax.compare.open")}
              </Link>
            ) : null}
            {person ? (
              <a href={person.profileUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md")}>
                {t("wca.mine.link.wca")}
                <ExternalLink className="text-sm" aria-hidden="true" />
              </a>
            ) : null}
          </>
        }
      />
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.failed")}>
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}
      {person ? (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-4 max-sm:hidden">
            {person.avatarUrl ? (
              <img src={person.avatarUrl} alt={person.name} className="h-16 w-16 rounded-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <PersonCircle className="text-6xl text-muted" aria-hidden="true" />
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6 max-sm:hidden">
            <Stat label={t("wcax.person.competitions")} value={person.competitionCount} />
            <Stat label={t("wcax.person.solves")} value={person.totalSolves} />
            <Stat label={t("wcax.person.gold")} value={person.medals.gold} />
            <Stat label={t("wcax.person.silver")} value={person.medals.silver} />
            <Stat label={t("wcax.person.bronze")} value={person.medals.bronze} />
            <Stat label={t("wcax.person.records")} value={person.records.total} />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:hidden">
            <Stat label={t("wcax.person.competitions")} value={person.competitionCount} />
            <Stat label={t("wcax.person.medals")} value={person.medals.gold + person.medals.silver + person.medals.bronze} />
            <Stat label={t("wcax.person.records")} value={person.records.total} />
          </div>
          <section>
            <h4 className="mb-2 mt-0 text-sm font-semibold tracking-tight text-ink">{t("wcax.person.pr")}</h4>
            {person.personalRecords.length === 0 ? (
              <p className="m-0 text-sm text-muted">{t("wcax.person.noPr")}</p>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-muted">
                      <th scope="col" className="py-1 pr-3 font-semibold">{t("wca.mine.pr.event")}</th>
                      <th scope="col" className="py-1 pr-3 font-semibold">{t("wca.mine.pr.single")}</th>
                      <th scope="col" className="py-1 pr-3 font-semibold max-sm:hidden">{t("wcax.person.ranks")}</th>
                      <th scope="col" className="py-1 pr-3 font-semibold">{t("wca.mine.pr.average")}</th>
                      <th scope="col" className="py-1 font-semibold max-sm:hidden">{t("wcax.person.ranks")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {person.personalRecords.map(record => (
                      <tr key={record.eventId} className="odd:bg-surface-2/60">
                        <th scope="row" className="py-1 pr-3 font-medium">{wcaEventName(record.eventId, language)}</th>
                        <td className="py-1 pr-3 tabular-nums">{formatWcaRecordValue(record.eventId, "single", record.singleCentiseconds)}</td>
                        <td className="py-1 pr-3 text-xs text-muted max-sm:hidden">{rankText(record.singleRanks)}</td>
                        <td className="py-1 pr-3 tabular-nums">{formatWcaRecordValue(record.eventId, "average", record.averageCentiseconds)}</td>
                        <td className="py-1 text-xs text-muted max-sm:hidden">{rankText(record.averageRanks)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <Link
            href={`/wca/persons/${person.wcaId}/details`}
            className={`${buttonClass("soft", "md")} w-full justify-between sm:hidden`}
          >
            {t("wcax.viewDetails")}
            <ChevronRight aria-hidden="true" className="text-base" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
