import { Link } from "wouter";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { EmptyState, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { errorMessage } from "@/lib/apiError";
import { cn } from "@/lib/utils";

const TONES = [
  "bg-tile-red text-on-tile",
  "bg-tile-yellow text-on-tile-light",
  "bg-tile-blue text-on-tile",
  "bg-surface text-ink",
];

export function LiveCompetitionList() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [onlyVn, setOnlyVn] = useState(true);
  const query = useQuery(
    trpc.wca.liveCompetitions.queryOptions(undefined, { refetchInterval: 60_000, staleTime: 30_000, retry: 1 })
  );
  if (query.isLoading) return <SkeletonList rows={3} />;
  if (query.isError)
    return (
      <StatusFeedback tone="danger" onRetry={() => void query.refetch()}>
        {errorMessage(query.error, t)}
      </StatusFeedback>
    );
  const all = query.data ?? [];
  if (all.length === 0) return <EmptyState title={t("live.none")} />;
  const vn = all.filter(c => c.countryIso2 === "VN");
  const list = onlyVn && vn.length > 0 ? vn : all;
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 inline-flex items-center gap-2 font-semibold text-tile-red">
          <span className="size-2.5 animate-pulse rounded-full bg-tile-red" aria-hidden="true" />
          {t("live.count", { count: list.length })}
        </p>
        {vn.length > 0 ? (
          <div className="flex gap-2">
            <Button size="sm" variant={onlyVn ? "selected" : "soft"} onClick={() => setOnlyVn(true)}>
              {t("live.country.vn")}
            </Button>
            <Button size="sm" variant={onlyVn ? "soft" : "selected"} onClick={() => setOnlyVn(false)}>
              {t("live.country.all")}
            </Button>
          </div>
        ) : null}
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c, i) => {
          const tone = TONES[i % TONES.length];
          const quiet = tone.includes("bg-surface");
          return (
            <li key={c.id}>
              <Link
                href={`/wca/live/${c.id}`}
                className={cn(
                  "flex min-h-44 flex-col justify-between rounded-card p-6 transition-transform hover:-translate-y-0.5",
                  tone
                )}
              >
                <span className={cn("text-xs font-semibold", quiet ? "text-muted" : "opacity-80")}>
                  {c.city}, {c.country}
                </span>
                <span>
                  <span className="block font-display text-3xl font-bold leading-tight tracking-tight">{c.name}</span>
                  <span className={cn("mt-2 block text-sm", quiet ? "text-muted" : "opacity-85")}>
                    {t("live.day", { day: c.dayIndex, total: c.dayCount })}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
