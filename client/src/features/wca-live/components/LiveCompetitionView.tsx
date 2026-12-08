import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { ArrowLeft, Settings, X } from "@/components/ui/Icon";
import { ResultsTable } from "./ResultsTable";
import { LiveOptionsDialog, type LiveOptions } from "./LiveOptionsDialog";
import type { LiveCompetition } from "../lib/types";

export function LiveCompetitionView({ competition }: { competition: LiveCompetition }) {
  const { t } = useLanguage();
  const [options, setOptions] = useState<LiveOptions>({ roundId: null, notify: true, vnOnly: false });
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(
    () => new URLSearchParams(window.location.search).get("tv") === "1"
  );

  const liveRound = competition.rounds.find(r => r.status === "live") ?? null;
  const round = competition.rounds.find(r => r.id === (options.roundId ?? liveRound?.id)) ?? competition.rounds[0];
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
      <div className="fixed inset-0 z-[60] overflow-hidden bg-canvas px-10 py-8 sm:px-16 sm:py-12">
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
            {round.status === "live" ? t("live.now") : round.roundLabel} · {competition.name}
          </p>
          <h1 className="m-0 mt-1 font-display text-4xl font-bold tracking-tight sm:text-6xl">{title}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="soft" size="md" onClick={() => setFullscreen(true)}>
            {t("live.fullscreen")}
          </Button>
          <Button variant="selected" size="md" onClick={() => setOptionsOpen(true)}>
            <Settings aria-hidden="true" />
            {t("live.options")}
          </Button>
        </div>
      </header>
      <ResultsTable rows={round.rows} />
      <LiveOptionsDialog
        open={optionsOpen}
        onOpenChange={setOptionsOpen}
        rounds={competition.rounds}
        liveRoundId={liveRound?.id ?? null}
        options={options}
        onChange={setOptions}
      />
    </div>
  );
}
