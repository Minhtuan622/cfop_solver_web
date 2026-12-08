import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { ArrowLeft, Maximize2, X } from "@/components/ui/Icon";
import { PillTabs } from "@/components/ui/DesignSystem";
import { SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { errorMessage } from "@/lib/apiError";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { ResultsTable } from "./ResultsTable";
import type { WcaLiveRound } from "@shared/wcaLive";

const RESULTS_REFRESH_MS = 10_000;
const SCROLL_PX_PER_SECOND = 40;
const SCROLL_PAUSE_MS = 4_000;

function defaultRound(rounds: WcaLiveRound[]) {
  return (
    rounds.find(r => r.status === "live") ??
    [...rounds].reverse().find(r => r.status === "done") ??
    rounds[0]
  );
}

function LiveDot({ large = false }: { large?: boolean }) {
  return (
    <span className={large ? "relative flex size-3" : "relative flex size-2"} aria-hidden="true">
      <span className="absolute inset-0 animate-ping rounded-full bg-tile-red opacity-60" />
      <span className="relative inline-flex size-full rounded-full bg-tile-red" />
    </span>
  );
}

function useSecondsSince(timestamp: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(id);
  }, []);
  return timestamp ? Math.max(0, Math.round((now - timestamp) / 1000)) : null;
}

/** Big screens at a venue: slowly scroll long tables down, pause, jump back to the top. */
function useAutoScroll(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node) return;
    let frame = 0;
    let last = performance.now();
    let pausedUntil = last + SCROLL_PAUSE_MS;
    const step = (time: number) => {
      const elapsed = time - last;
      last = time;
      if (time >= pausedUntil && node.scrollHeight > node.clientHeight) {
        const end = node.scrollHeight - node.clientHeight;
        if (node.scrollTop >= end - 1) {
          node.scrollTop = 0;
          pausedUntil = time + SCROLL_PAUSE_MS;
        } else {
          node.scrollTop = Math.min(end, node.scrollTop + (SCROLL_PX_PER_SECOND * elapsed) / 1000);
          if (node.scrollTop >= end - 1) pausedUntil = time + SCROLL_PAUSE_MS;
        }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [enabled]);
  return ref;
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
  const seconds = useSecondsSince(results.dataUpdatedAt);
  const scrollRef = useAutoScroll(fullscreen);
  const name = detail.data?.name ?? competitionId;
  const eventLabel = round ? wcaEventShortName(round.eventId, language) : "";
  const roundLabel = round ? t("live.round", { number: round.number }) : "";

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
    <section>
      {fullscreen ? null : (
        <h5 className="mb-2 mt-0 text-xs font-semibold text-muted">
          {roundLabel} · {t("wcax.rows", { count: results.data.rows.length })}
        </h5>
      )}
      <ResultsTable rows={results.data.rows} large={fullscreen} />
    </section>
  ) : (
    <SkeletonList rows={6} />
  );

  if (fullscreen)
    return (
      <div data-theme="light" className="fixed inset-0 z-[60] flex flex-col bg-white px-12 pt-10 text-ink">
        <button
          type="button"
          aria-label={t("live.exitFullscreen")}
          onClick={() => setFullscreen(false)}
          className="absolute right-6 top-6 grid size-11 place-items-center rounded-full text-muted opacity-30 transition hover:bg-surface hover:opacity-100"
        >
          <X aria-hidden="true" />
        </button>
        <header className="mb-8 flex items-end justify-between gap-8">
          <h1 className="m-0 font-display text-7xl font-bold leading-none tracking-tight">
            {eventLabel} <span className="text-muted/70">{roundLabel}</span>
          </h1>
          <p className="m-0 flex items-center gap-3 pb-2 text-2xl font-semibold text-muted">
            <LiveDot large />
            {name}
          </p>
        </header>
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-hidden pb-10">
          {body}
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-5 sm:gap-7">
      <header className="flex flex-col gap-4 sm:gap-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/wca?tab=live"
            className="inline-flex min-w-0 items-center gap-2 rounded-full py-1 pr-3 text-sm font-semibold text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="shrink-0" aria-hidden="true" />
            <span className="truncate">{name}</span>
          </Link>
          <span className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-tile-red">
            <LiveDot />
            {seconds === null ? t("live.now") : seconds < 5 ? t("live.updatedJust") : t("live.updatedAgo", { seconds })}
          </span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="m-0 font-display text-4xl font-bold leading-none tracking-tight sm:text-5xl">
            {eventLabel || name} <span className="text-muted/60">{roundLabel}</span>
          </h1>
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            disabled={!round}
            className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-2 disabled:opacity-50 max-sm:hidden"
          >
            <Maximize2 aria-hidden="true" />
            {t("live.fullscreen")}
          </button>
        </div>
        {rounds.length > 1 && round ? (
          <PillTabs
            variant="soft"
            className="w-fit max-w-full"
            label={t("live.options.round")}
            value={round.id}
            onChange={setRoundId}
            phoneLimit={2}
            options={rounds.map(r => ({
              value: r.id,
              label: `${wcaEventShortName(r.eventId, language)} · ${t("live.round", { number: r.number })}`,
            }))}
          />
        ) : null}
      </header>
      {body}
    </div>
  );
}
