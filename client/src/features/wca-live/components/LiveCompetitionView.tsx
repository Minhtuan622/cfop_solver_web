import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { ArrowLeft, X } from "@/components/ui/Icon";
import { ResultsTable } from "./ResultsTable";
import type { LiveCompetition } from "../lib/types";

export function LiveCompetitionView({ competition }: { competition: LiveCompetition }) {
  const { t } = useLanguage();
  const liveRound = competition.rounds.find(r => r.status === "live") ?? null;
  const [roundId, setRoundId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(
    () => new URLSearchParams(window.location.search).get("tv") === "1"
  );
  const round =
    competition.rounds.find(r => r.id === (roundId ?? liveRound?.id)) ?? competition.rounds[0];
  const title = `${round.eventLabel} · ${round.roundLabel}`;

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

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
          {competition.name}
        </p>
        <h1 className="m-0 mb-6 mt-2 font-display text-7xl font-bold tracking-tight">{title}</h1>
        <ResultsTable rows={round.rows} large />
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
            {competition.name}
          </p>
          <h1 className="m-0 mt-1 font-display text-4xl font-bold tracking-tight sm:text-6xl">{title}</h1>
        </div>
        <Button variant="soft" size="md" onClick={() => setFullscreen(true)}>
          {t("live.fullscreen")}
        </Button>
      </header>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label={t("live.options.round")}>
        {competition.rounds.map(r => (
          <Button
            key={r.id}
            role="tab"
            aria-selected={r.id === round.id}
            size="sm"
            className="shrink-0"
            variant={r.id === round.id ? "selected" : "secondary"}
            onClick={() => setRoundId(r.id === liveRound?.id ? null : r.id)}
          >
            {r.eventLabel} · {r.roundLabel}
            {r.status === "live" ? ` · ${t("live.now")}` : r.status === "upcoming" ? ` · ${r.startsAt}` : ""}
          </Button>
        ))}
      </div>
      <ResultsTable rows={round.rows} />
    </div>
  );
}
