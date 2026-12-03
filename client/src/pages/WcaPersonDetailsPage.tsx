import { Link, useRoute } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import { wcaEventName } from "@/lib/wcaEvents";
import { rankText } from "@/features/wca/lib/personRanks";
import { PersonStat } from "@/features/wca/components/PersonStat";

/** Trang chi tiết thống kê của một người chơi WCA (điện thoại tách khỏi trang tóm tắt). */
export default function WcaPersonDetailsPage() {
  const { language, t } = useLanguage();
  const [, params] = useRoute("/wca/persons/:wcaId/details");
  const wcaId = params?.wcaId ?? "";
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.person.queryOptions({ wcaId }, { enabled: Boolean(wcaId), staleTime: 10 * 60 * 1000, retry: false }));
  const person = query.data;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader
        title={person?.name ?? t("wcax.person.title")}
        description={person ? `${person.wcaId} · ${flagEmoji(person.countryIso2)} ${person.countryName}` : undefined}
        actions={
          <Link href={`/wca/persons/${wcaId}`} className={buttonClass("secondary", "md")}>
            {t("wcax.backToPerson")}
          </Link>
        }
      />
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.failed")}>
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}
      {person ? (
        <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          <PersonStat label={t("wcax.person.competitions")} value={person.competitionCount} />
          <PersonStat label={t("wcax.person.solves")} value={person.totalSolves} />
          <PersonStat label={t("wcax.person.gold")} value={person.medals.gold} />
          <PersonStat label={t("wcax.person.silver")} value={person.medals.silver} />
          <PersonStat label={t("wcax.person.bronze")} value={person.medals.bronze} />
          <PersonStat label={t("wcax.person.records")} value={person.records.total} />
        </div>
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
