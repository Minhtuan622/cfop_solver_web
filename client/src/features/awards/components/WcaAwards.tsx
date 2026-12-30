import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import type { ExportAwardEntry, ExportAwardFastest } from "@shared/wcaExport";
import { Button } from "@/components/ui/Button";
import { EmptyState, StatusFeedback } from "@/components/ui/StudioUI";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { flagEmoji } from "@/features/wca";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { wcaAwardValue } from "../lib/wcaAwardFormat";
import { AwardCard } from "./AwardCard";

/** Số người đồng hạng hiện tên trong một thẻ. */
const SHOWN = 3;
const personHref = (personId: string) => `/wca/persons/${encodeURIComponent(personId)}`;

/** Bảng nhanh nhất từng nội dung: mỗi nội dung một ô, hai dòng single và average. */
function FastestCard({ category, year, rows, showFlag }: { category: "wcaFastest" | "wcaWorldFastest"; year: number; rows: ExportAwardFastest[]; showFlag?: boolean }) {
  const { language, t } = useLanguage();
  const line = (eventId: string, type: "single" | "average", leaders: ExportAwardEntry[]) => {
    const [first] = leaders;
    if (!first) return null;
    return (
      <p className="m-0 flex min-w-0 items-baseline gap-2">
        <span className="w-14 shrink-0 text-xs text-muted">{type === "single" ? "Single" : "Average"}</span>
        <Link href={personHref(first.personId)} className="min-w-0 flex-1 truncate text-muted hover:underline">
          {showFlag ? `${flagEmoji(first.countryIso2)} ` : ""}
          {leaders.length > 1 ? `${first.name} +${leaders.length - 1}` : first.name}
        </Link>
        <span className="shrink-0 font-semibold tabular-nums text-ink">{wcaAwardValue(eventId, type, first.value)}</span>
      </p>
    );
  };
  return (
    <AwardCard category={category} titleParams={{ year }}>
      {rows.length === 0 ? <p className="m-0 text-sm text-muted">{t("awards.web.empty")}</p> : (
        <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(row => (
            <li key={row.eventId} className="flex min-w-0 flex-col gap-1 rounded-panel bg-surface-2 px-3 py-2 text-sm">
              <span className="font-semibold text-ink">{wcaEventName(row.eventId, language)}</span>
              {line(row.eventId, "single", row.single)}
              {line(row.eventId, "average", row.average)}
            </li>
          ))}
        </ul>
      )}
    </AwardCard>
  );
}

/** Thẻ một hạng mục người: vài người đồng dẫn đầu, mỗi người một dòng. */
function LeaderCard({ category, leaders, detail, showFlag, className }: {
  category: string;
  className?: string;
  leaders: ExportAwardEntry[];
  detail: (entry: ExportAwardEntry) => string;
  showFlag?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <AwardCard category={category} className={className}>
      {leaders.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t("awards.web.empty")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {leaders.slice(0, SHOWN).map(leader => (
            <li key={leader.personId} className="min-w-0">
              <Link href={personHref(leader.personId)} className="block truncate text-sm font-semibold text-ink hover:underline">
                {showFlag ? `${flagEmoji(leader.countryIso2)} ` : ""}
                {leader.name}
              </Link>
              <span className="block text-xs tabular-nums text-muted">{detail(leader)}</span>
            </li>
          ))}
        </ul>
      )}
      {leaders.length > SHOWN ? <p className="m-0 text-xs text-muted">{t("awards.web.more", { count: leaders.length - SHOWN })}</p> : null}
    </AwardCard>
  );
}

/** Giải tính từ kết quả thi WCA chính thức trong năm, cho cuber Việt Nam và thế giới. */
export function WcaAwards() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [year, setYear] = useState<number>();
  const query = useQuery(trpc.awards.wca.queryOptions({ year }, { staleTime: 5 * 60_000 }));

  if (query.isError) return <StatusFeedback tone="danger" onRetry={() => void query.refetch()}>{errorMessage(query.error, t)}</StatusFeedback>;
  if (query.isPending) return query.isPaused ? <OfflineNotice /> : <EmptyState flat title={t("community.loading")} />;
  const { data, years } = query.data;
  const count = (key: "awards.value.comps" | "awards.value.records") => (entry: ExportAwardEntry) => t(key, { count: entry.value });

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <p className="m-0 text-center text-sm text-muted">{t("awards.wca.note")}</p>
      {years.length > 1 ? (
        <div role="group" aria-label={t("awards.wca.years")} className="flex flex-wrap justify-center gap-2">
          {years.map(option => (
            <Button key={option} type="button" size="sm" variant={option === query.data.year ? "selected" : "soft"} aria-pressed={option === query.data.year} onClick={() => setYear(option)}>
              {option}
            </Button>
          ))}
        </div>
      ) : null}
      {!data ? (
        <EmptyState title={t("awards.wca.pending")} description={t("awards.wca.pendingDetail")} />
      ) : (
        <>
          <section aria-labelledby="awards-group-wca-vn" className="flex flex-col gap-3">
            <h2 id="awards-group-wca-vn" className="m-0 px-1 font-display text-xl font-bold text-ink">{t("awards.wca.vn")}</h2>
            <FastestCard category="wcaFastest" year={data.year} rows={data.vn.fastest} />
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
              <LeaderCard category="wcaComps" leaders={data.vn.competitions} detail={count("awards.value.comps")} />
              <LeaderCard category="wcaRecords" leaders={data.vn.records} detail={count("awards.value.records")} />
              <LeaderCard
                category="wcaMedals"
                leaders={data.vn.medals}
                detail={entry => {
                  const [gold, silver, bronze] = entry.medals ?? [0, 0, 0];
                  return t("awards.value.medals", { gold, silver, bronze });
                }}
              />
              <LeaderCard category="wcaImproved" leaders={data.vn.improved} detail={entry => t("awards.value.improved", { percent: (entry.value / 100).toFixed(1) })} />
              <LeaderCard category="wcaRookie" className="sm:col-span-2 lg:col-span-1" leaders={data.vn.rookie} detail={entry => t("awards.value.average", { time: wcaAwardValue("333", "average", entry.value) })} />
            </div>
          </section>
          <section aria-labelledby="awards-group-wca-world" className="flex flex-col gap-3">
            <h2 id="awards-group-wca-world" className="m-0 px-1 font-display text-xl font-bold text-ink">{t("awards.wca.world")}</h2>
            <FastestCard category="wcaWorldFastest" year={data.year} rows={data.world.fastest} showFlag />
            <LeaderCard category="wcaWorldRecords" leaders={data.world.records} detail={count("awards.value.records")} showFlag />
          </section>
          <p className="m-0 text-center text-xs text-muted">{t("wcax.rank.source", { date: data.exportDate.slice(0, 10) })}</p>
        </>
      )}
    </div>
  );
}
