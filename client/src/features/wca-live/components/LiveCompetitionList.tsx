import { Link } from "wouter";
import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { LiveCompetition } from "../lib/types";

const TONES = [
  "bg-tile-red text-on-tile",
  "bg-tile-yellow text-on-tile-light",
  "bg-tile-blue text-on-tile",
  "bg-surface text-ink",
];

export function LiveCompetitionList({ competitions }: { competitions: LiveCompetition[] }) {
  const { t } = useLanguage();
  const [onlyVn, setOnlyVn] = useState(true);
  const shown = competitions.filter(c => !onlyVn || c.country === "Việt Nam");
  const list = shown.length > 0 ? shown : competitions;
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 inline-flex items-center gap-2 font-semibold text-tile-red">
          <span className="size-2.5 animate-pulse rounded-full bg-tile-red" aria-hidden="true" />
          {t("live.count", { count: list.length })}
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant={onlyVn ? "selected" : "soft"} onClick={() => setOnlyVn(true)}>
            {t("live.country.vn")}
          </Button>
          <Button size="sm" variant={onlyVn ? "soft" : "selected"} onClick={() => setOnlyVn(false)}>
            {t("live.country.all")}
          </Button>
        </div>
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
                  {c.city}, {c.country} · {c.dayLabel}
                </span>
                <span>
                  <span className="block font-display text-3xl font-bold leading-tight tracking-tight">{c.name}</span>
                  <span className={cn("mt-2 flex flex-wrap gap-x-4 text-sm", quiet ? "text-muted" : "opacity-85")}>
                    <span>{c.currentRound}</span>
                    <span>{t("live.competitors", { count: c.competitors })}</span>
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
