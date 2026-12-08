import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { ArrowLeft, X } from "@/components/ui/Icon";
import { EmptyState, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { errorMessage } from "@/lib/apiError";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { ResultsTable } from "./ResultsTable";
import type { WcaLiveRound } from "@shared/wcaLive";

const RESULTS_REFRESH_MS = 10_000;

function defaultRound(rounds: WcaLiveRound[]) {
  return (
    rounds.find(r => r.status === "live") ??
    [...rounds].reverse().find(r => r.status === "done") ??
    rounds[0]
  );
}

export function LiveCompetitionView({ competitionId }: { competitionId: string }) {
  const { t, language } = useLanguage();
  const trpc = useTRPC();
  const [roundId, setRoundId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(
    () => new URLSearchParams(window.location.search).get("tv") === "1"
  );

  const detail = useQuery(
    trpc.wca.liveCompetition.queryOptions({ id: competitionId }, { refetchInterval: 30_000, retry: 1 })
  );
  const rounds = detail.data?.rounds ?? [];
  const round = rounds.find(r => r.id === roundId) ?? defaultRound(rounds);
  const results = useQuery(
    trpc.wca.liveRound.queryOptions(
      { roundId: round?.id ?? "0", eventId: round?.eventId ?? "333" },
      { enabled: Boolean(round), refetchInterval: RESULTS_REFRESH_MS, retry: 1 }
    )
  );
  const roundLabel = (r: WcaLiveRound) => `${wcaEventShortName(r.eventId, language)} · ${t("live.round", { number: r.number })}`;
  const title = round ? roundLabel(round) : "";
  const name = detail.data?.name ?? competitionId;

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const body = detail.isLoading ? (
    <SkeletonList rows={6} />
  ) : detail.isError || !round ? (
    <StatusFeedback tone="danger" onRetry={() => void detail.refetch()}>
      {detail.isError ? errorMessage(detail.error, t) : t("live.noRounds")}
    </StatusFeedback>
  ) : results.isError ? (
    <StatusFeedback tone="danger" onRetry={() => void results.refetch()}>
      {errorMessage(results.error, t)}
    </StatusFeedback>
  ) : results.data ? (
    <ResultsTable rows={results.data.rows} large={fullscreen} />
  ) : (
    <SkeletonList rows={6} />
  );

  if (fullscreen)
    return (
      <div
        data-theme="light"
        className="fixed inset-0 z-[60] overflow-hidden bg-white px-10 py-8 text-ink sm:px-16 sm:py-12"
      >
        <button
          type="button"
          aria-label={t("live.exitFullscreen")}
          onClick={() => setFullscreen(false)}
          className="absolute right-6 top-6 grid size-11 place-items-center rounded-full text-muted opacity-40 transition hover:bg-surface hover:opacity-100"
        >
          <X aria-hidden="true" />
        </button>
        <p className="m-0 flex items-center gap-3 text-xl font-semibold text-tile-red">
          <span className="size-3 animate-pulse rounded-full bg-tile-red" aria-hidden="true" />
          {name}
        </p>
        <h1 className="m-0 mb-6 mt-2 font-display text-7xl font-bold tracking-tight">{title}</h1>
        {body}
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      <Link href="/wca?tab=live" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft aria-hidden="true" />
        {t("live.back")}
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 flex items-center gap-2 text-sm font-semibold text-tile-red">
            <span className="size-2 animate-pulse rounded-full bg-tile-red" aria-hidden="true" />
            {name}
          </p>
          <h1 className="m-0 mt-1 font-display text-4xl font-bold tracking-tight sm:text-6xl">{title || name}</h1>
        </div>
        <Button variant="soft" size="md" onClick={() => setFullscreen(true)} disabled={!round}>
          {t("live.fullscreen")}
        </Button>
      </header>
      {rounds.length > 1 ? (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label={t("live.options.round")}>
          {rounds.map(r => (
            <Button
              key={r.id}
              role="tab"
              aria-selected={r.id === round?.id}
              size="sm"
              className="shrink-0"
              variant={r.id === round?.id ? "selected" : "secondary"}
              onClick={() => setRoundId(r.id)}
            >
              {roundLabel(r)}
              {r.status === "live" ? ` · ${t("live.now")}` : ""}
            </Button>
          ))}
        </div>
      ) : null}
      {body}
    </div>
  );
}
