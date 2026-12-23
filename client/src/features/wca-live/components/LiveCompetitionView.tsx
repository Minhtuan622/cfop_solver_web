import { formatDate, formatTime, localeOf } from "@/lib/locale";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useLanguage, type Language } from "@/contexts/LanguageContext";
import { Maximize2, X } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { errorMessage } from "@/lib/apiError";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { zoneOffsetLabel } from "@/features/wca/lib/myCompetitions";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { ResultsTable } from "./ResultsTable";
import { ResultsProjector } from "./ResultsProjector";
import type { WcaLiveRound } from "@shared/wcaLive";

const RESULTS_REFRESH_MS = 10_000;

function defaultRound(rounds: WcaLiveRound[]) {
  return (
    rounds.find(r => r.status === "live") ??
    [...rounds].reverse().find(r => r.status === "done") ??
    rounds[0]
  );
}

function roundOptionLabel(
  round: WcaLiveRound,
  days: Set<string>,
  timezone: string | null,
  language: Language,
  labels: { round: string; live: string }
) {
  const parts = [wcaEventShortName(round.eventId, language), labels.round];
  if (round.startsAt) {
    const date = new Date(round.startsAt);
    const zone = timezone ?? undefined;
    const time = formatTime(date, localeOf(language), {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: zone,
      });
    const day =
      days.size > 1
        ? `${formatDate(date, localeOf(language), { weekday: "short", timeZone: zone })} `
        : "";
    parts.push(`${day}${time}`);
  }
  if (round.status === "live") parts.push(labels.live);
  return parts.join(" · ");
}

function LiveDot({ large = false }: { large?: boolean }) {
  return (
    <span
      className={large ? "relative flex size-3" : "relative flex size-2"}
      aria-hidden="true"
    >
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

export function LiveCompetitionView({
  competitionId,
}: {
  competitionId: string;
}) {
  const { t, language } = useLanguage();
  const trpc = useTRPC();
  const [roundId, setRoundId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(
    () => new URLSearchParams(window.location.search).get("tv") === "1"
  );

  const detail = useQuery(
    trpc.wca.liveCompetition.queryOptions(
      { id: competitionId },
      { refetchInterval: 30_000, retry: 1 }
    )
  );
  const rounds = detail.data?.rounds ?? [];
  const round = rounds.find(r => r.id === roundId) ?? defaultRound(rounds);
  const results = useQuery(
    trpc.wca.liveRound.queryOptions(
      { roundId: round?.id ?? "0", eventId: round?.eventId ?? "333" },
      { enabled: Boolean(round), refetchInterval: RESULTS_REFRESH_MS, retry: 1 }
    )
  );
  const scheduleDays = new Set(
    rounds.flatMap(r =>
      r.startsAt
        ? [
            formatDate(r.startsAt, "en-CA", {
              timeZone: detail.data?.timezone ?? undefined,
            }),
          ]
        : []
    )
  );
  const seconds = useSecondsSince(results.dataUpdatedAt);
  // WCA Live chưa mở giải này thì vẫn gọi giải bằng tên, không phải mã.
  const info = useQuery(
    trpc.wca.competitionInfo.queryOptions({ id: competitionId }, { enabled: detail.isError && !detail.data, staleTime: 5 * 60_000, retry: false })
  );
  const name = detail.data?.name ?? info.data?.name ?? competitionId;
  const stale = (detail.isError && Boolean(detail.data)) || (results.isError && Boolean(results.data));
  const noLive = (detail.error as { data?: { code?: string } } | null)?.data?.code === "NOT_FOUND";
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
  ) : (detail.isError && !detail.data) || !round ? (
    <StatusFeedback tone={detail.isError && !noLive ? "danger" : "info"} onRetry={() => void detail.refetch()}>
      {detail.isError && !noLive ? errorMessage(detail.error, t) : t("live.noRounds")}
    </StatusFeedback>
  ) : results.isError && !results.data ? (
    <StatusFeedback tone="danger" onRetry={() => void results.refetch()}>
      {errorMessage(results.error, t)}
    </StatusFeedback>
  ) : results.data && round ? (
    fullscreen ? (
      <ResultsProjector
        key={round.id}
        data={results.data}
        eventId={round.eventId}
      />
    ) : (
      <section>
        <h5 className="mb-2 mt-0 text-xs font-semibold text-muted">
          {roundLabel} · {t("wcax.rows", { count: results.data.rows.length })}
          {round.startsAt ? <> · {t("live.zone", { zone: zoneOffsetLabel(detail.data?.timezone ?? undefined, round.startsAt) })}</> : null}
        </h5>
        {stale ? <ErrorNote className="mb-2">{t("live.stale")}</ErrorNote> : null}
        <ResultsTable
          key={round.id}
          data={results.data}
          eventId={round.eventId}
        />
      </section>
    )
  ) : (
    <SkeletonList rows={6} />
  );

  if (fullscreen)
    return (
      <div
        data-theme="light"
        className="fixed inset-0 z-[60] flex flex-col bg-white live-board-safe text-ink"
      >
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
            {stale ? null : <LiveDot large />}
            {name}
          </p>
        </header>
        {stale ? <ErrorNote className="mb-4 text-2xl">{t("live.stale")}</ErrorNote> : null}
        <div className="min-h-0 flex-1 overflow-hidden pb-10">{body}</div>
      </div>
    );

  return (
    <div className="flex flex-col gap-5 sm:gap-7">
      <header className="flex flex-col gap-4 sm:gap-5">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate py-1 pr-3 text-sm font-semibold text-muted">{eventLabel ? name : null}</span>
          {seconds === null ? null : (
            <span className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-tile-red">
              <LiveDot />
              {seconds < 5 ? t("live.updatedJust") : t("live.updatedAgo", { seconds })}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="m-0 font-display text-4xl font-bold leading-none tracking-tight sm:text-5xl">
            {eventLabel || name}{" "}
            <span className="text-muted">{roundLabel}</span>
          </h1>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            {rounds.length > 1 && round ? (
              <Select
                aria-label={t("live.options.round")}
                value={round.id}
                onChange={event => setRoundId(event.target.value)}
                className="min-w-0 flex-1 sm:w-80 sm:flex-none"
              >
                {rounds.map(r => (
                  <option key={r.id} value={r.id}>
                    {roundOptionLabel(
                      r,
                      scheduleDays,
                      detail.data?.timezone ?? null,
                      language,
                      {
                        round: t("live.round", { number: r.number }),
                        live: t("live.now"),
                      }
                    )}
                  </option>
                ))}
              </Select>
            ) : null}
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
        </div>
      </header>
      {body}
    </div>
  );
}
