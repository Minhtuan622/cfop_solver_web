import { ScrollableTable } from "@/components/common/ScrollableTable";
import { useState } from "react";
import { Link } from "wouter";
import { requestSignIn } from "@/lib/signInRequest";
import { Calendar3, Trophy } from "@/components/ui/Icon";
import { Button, buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { EmptyState, RefreshIndicator, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { formatWcaRecordValue } from "../lib/wcaRecords";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { sortSections, type MyCompetition } from "../lib/myCompetitions";
import { MyCompetitionCard } from "./MyCompetitionCard";

const PAST_STEP = 24;

function ranks(value: { world: number | null; continental: number | null; country: number | null }) {
  return (
    [
      ["TG", value.world],
      ["CL", value.continental],
      ["QG", value.country],
    ] as const
  )
    .filter(([, rank]) => typeof rank === "number")
    .map(([label, rank]) => `${label} #${rank}`)
    .join(" · ");
}

function Section({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6 first:mt-0" aria-labelledby={id}>
      <h2 id={id} className="mb-3 px-1 text-sm font-semibold tracking-tight text-ink">
        {title} <span className="font-normal tabular-nums text-muted">· {count}</span>
      </h2>
      {children}
    </section>
  );
}

function List({ items }: { items: readonly MyCompetition[] }) {
  return (
    <ul className="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
      {items.map(entry => (
        <MyCompetitionCard key={entry.competition.id} entry={entry} />
      ))}
    </ul>
  );
}

/** `compact` drops the summary chips and PR table, for the profile page that already shows them. */
export function MyCompetitionsPanel({ compact = false, linkProfile = false }: { compact?: boolean; linkProfile?: boolean } = {}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const accountQuery = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const account = accountQuery.data;
  const linked = Boolean(account?.wcaId);
  const mineQuery = useQuery(trpc.cfopAccount.wca.myCompetitions.queryOptions(undefined, {
    enabled: linked,
    staleTime: 5 * 60 * 1000,
    retry: false,
  }));
  const profileQuery = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, {
    // The compact competition list does not render profile medals or personal records.
    enabled: linked && !compact,
    staleTime: 10 * 60 * 1000,
    retry: false,
  }));
  const [visiblePast, setVisiblePast] = useState(PAST_STEP);

  if (accountQuery.isLoading) return <SkeletonList rows={3} label={t("wca.mine.loading")} />;
  if (accountQuery.isError && !account)
    return (
      <StatusFeedback tone="danger" title={t("profile.loadFailed")} onRetry={() => void accountQuery.refetch()}>
        {t("profile.loadFailedHint")}
      </StatusFeedback>
    );
  if (!account)
    return (
      <EmptyState
        icon={<Trophy className="text-2xl" />}
        title={t("wca.mine.loginTitle")}
        description={t("wca.mine.loginBody")}
        action={
          <Button variant="primary" size="md" onClick={requestSignIn}>
            {t("account.signIn")}
          </Button>
        }
      />
    );
  if (!linked)
    return (
      <EmptyState
        icon={<Trophy className="text-2xl" />}
        title={t("wca.mine.linkTitle")}
        description={t("wca.mine.linkBody")}
        action={linkProfile ? (
          <Link href="/profile" className={cn(buttonClass("primary", "md"), "min-h-11 max-w-full !whitespace-normal text-center")}>
            {t("profile.competitions.linkProfile")}
          </Link>
        ) : undefined}
      />
    );
  if (mineQuery.isLoading) return <SkeletonList rows={4} label={t("wca.mine.loading")} />;
  if (mineQuery.isError)
    return (
      <StatusFeedback tone="danger" title={t("wca.mine.loadFailed")} onRetry={() => void mineQuery.refetch()}>
        {errorMessage(mineQuery.error, t)}
      </StatusFeedback>
    );
  const mine = mineQuery.data;
  if (!mine) return null;

  const { ongoing, upcoming } = sortSections(mine.upcoming);
  const past = mine.past.items.slice(0, visiblePast);
  const medals = profileQuery.data?.medals;

  return (
    <div>
      {compact ? null : (
      <div className="flex flex-wrap gap-2 text-sm">
        <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-ink">
          <Calendar3 className="text-muted" aria-hidden="true" />
          {t("wca.mine.summaryUpcoming", { count: mine.upcoming.length })}
        </span>
        <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-ink">
          <Trophy className="text-muted" aria-hidden="true" />
          {t("wca.mine.summaryPast", { count: profileQuery.data?.competitionCount ?? mine.past.total })}
        </span>
        {medals && medals.total > 0 ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-ink">
            {t("wca.mine.summaryMedals", { gold: medals.gold, silver: medals.silver, bronze: medals.bronze })}
          </span>
        ) : null}
      </div>
      )}
      {mineQuery.isFetching ? (
        <div className="mt-2">
          <RefreshIndicator label={t("wca.refreshing")} />
        </div>
      ) : null}

      {ongoing.length ? (
        <Section id="my-ongoing" title={t("wca.mine.ongoing")} count={ongoing.length}>
          <List items={ongoing} />
        </Section>
      ) : null}

      <Section id="my-upcoming" title={t("wca.mine.upcoming")} count={upcoming.length}>
        {upcoming.length ? (
          <List items={upcoming} />
        ) : (
          <EmptyState compact title={t("wca.mine.emptyUpcoming")} />
        )}
      </Section>

      {!compact && profileQuery.data?.personalRecords.length ? (
        <Section id="my-records" title={t("wca.mine.personalRecords")} count={profileQuery.data.personalRecords.length}>
          <ScrollableTable label={t("wca.mine.personalRecords")} className="rounded-2xl bg-surface p-3 sm:p-4">
            <table className="w-full min-w-[30rem] text-left text-sm">
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className="py-1 pr-3 font-semibold">{t("wca.mine.pr.event")}</th>
                  <th scope="col" className="py-1 pr-3 font-semibold">{t("wca.mine.pr.single")}</th>
                  <th scope="col" className="py-1 font-semibold">{t("wca.mine.pr.average")}</th>
                </tr>
              </thead>
              <tbody>
                {profileQuery.data.personalRecords.map(record => (
                  <tr key={record.eventId} className="align-top odd:bg-surface-2/60">
                    <td className="py-1.5 pr-3 font-semibold">{wcaEventShortName(record.eventId, language)}</td>
                    <td className="py-1.5 pr-3 tabular-nums">
                      {formatWcaRecordValue(record.eventId, "single", record.singleCentiseconds)}
                      <span className="block text-xs text-muted">{ranks(record.singleRanks)}</span>
                    </td>
                    <td className="py-1.5 tabular-nums">
                      {formatWcaRecordValue(record.eventId, "average", record.averageCentiseconds)}
                      <span className="block text-xs text-muted">{ranks(record.averageRanks)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTable>
        </Section>
      ) : null}

      <Section id="my-past" title={t("wca.mine.past")} count={mine.past.total}>
        {past.length ? (
          <>
            <List items={past} />
            {past.length < mine.past.total ? (
              <div className="mt-4 flex flex-col items-center gap-2">
                <p className="m-0 text-xs text-muted">
                  {t("wca.mine.showing", { shown: past.length, total: mine.past.total })}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setVisiblePast(value => value + PAST_STEP)}
                >
                  {t("wca.mine.loadMore")}
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState compact title={t("wca.mine.emptyPast")} />
        )}
      </Section>
    </div>
  );
}
