import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { ChevronRight, GeoAlt, Play } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Language } from "@/lib/i18n";
import { wcaEventName, wcaEventShortName } from "@/lib/wcaEvents";
import { isRunningAt } from "@shared/wcaOngoing";
import {
  competitionStatusLabel,
  flagEmoji,
  formatDayRange,
  locationLabel,
  parseVenue,
  toIsoDate,
  type WcaCompetition,
} from "../lib/wcaCalendar";

export function WcaCompetitionRow({
  competition,
  language,
  featured = false,
}: {
  competition: WcaCompetition;
  language: Language;
  /** Ongoing competitions pinned on top show both buttons instead of a quiet chevron. */
  featured?: boolean;
}) {
  const { t } = useLanguage();
  const venue = parseVenue(competition.venueName);
  const place = locationLabel(competition);
  const flag = flagEmoji(competition.countryIso2);
  const range = formatDayRange(
    competition.startDate,
    competition.endDate,
    language
  );
  const cancelled = competition.status !== "approved";
  const ongoing =
    !cancelled && isRunningAt(competition, new Date(), toIsoDate(new Date()));
  const detailHref = `/wca/competitions/${encodeURIComponent(competition.id)}`;

  const eventsText = competition.eventIds
    .map(eventId => wcaEventShortName(eventId, language))
    .join(" · ");
  const eventsTitle = competition.eventIds
    .map(eventId => wcaEventName(eventId, language))
    .join(" · ");

  return (
    <li
      className={cn(
        "group relative flex h-full gap-3 rounded-2xl p-3 transition-colors sm:p-4",
        featured ? "bg-success-soft" : "bg-surface hover:bg-surface-2/70"
      )}
    >
      <div className={cn("flex w-16 shrink-0 flex-col items-center justify-center rounded-xl px-1 py-2 text-center", featured ? "bg-surface" : "bg-surface-2")}>
        <span className="whitespace-nowrap text-lg font-bold leading-none tabular-nums text-ink">
          {range.days}
        </span>
        <span className="mt-1 text-xs font-semibold leading-tight text-muted">
          {range.months}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <h3 className="m-0 min-w-0 flex-1">
            <Link
              href={detailHref}
              title={competition.name}
              className="line-clamp-2 py-0.5 text-sm font-semibold leading-snug tracking-tight text-ink transition-colors after:absolute after:inset-0 after:[border-radius:1rem] after:content-[''] group-hover:text-primary"
            >
              {competition.name}
            </Link>
          </h3>
          {featured ? null : (
            <ChevronRight className="mt-1 shrink-0 text-sm text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
          )}
        </div>
        {ongoing || cancelled ? (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {ongoing && !featured ? (
              <span className="inline-flex items-center rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
                {t("wca.ongoing")}
              </span>
            ) : null}
            {cancelled ? (
              <span className="inline-flex items-center rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">
                {competitionStatusLabel(competition.status, t)}
              </span>
            ) : null}
          </div>
        ) : null}
        <p
          className="mb-0 mt-1.5 truncate text-xs text-muted sm:line-clamp-2 sm:whitespace-normal"
          title={[place || t("wca.locationUnknown"), venue.text].filter(Boolean).join(" · ")}
        >
          {flag ? <span aria-hidden="true">{flag} </span> : null}
          <GeoAlt className="inline text-xs align-[-0.1em]" />{" "}
          {place || t("wca.locationUnknown")}
          {venue.text ? (
            <span className="max-sm:hidden">
              <span aria-hidden="true"> · </span>
              {venue.href ? (
                <a
                  href={venue.href}
                  target="_blank"
                  rel="noreferrer"
                  className="relative z-10 text-ink transition-colors hover:text-primary"
                >
                  {venue.text}
                </a>
              ) : (
                <span className="text-ink">{venue.text}</span>
              )}
            </span>
          ) : null}
        </p>
        {eventsText ? (
          <p className="mb-0 mt-1 truncate text-xs text-muted" title={eventsTitle}>
            {eventsText}
          </p>
        ) : null}
        {ongoing ? (
          <div className={cn("relative z-10 mt-3 flex flex-wrap gap-2", featured ? "" : "sm:mt-auto sm:pt-3")}>
            <Link href={`/wca/live/${encodeURIComponent(competition.id)}`} className={buttonClass("primary", "sm")}>
              <Play className="text-sm" aria-hidden="true" />
              {t("wca.liveResults")}
            </Link>
            {featured ? (
              <Link href={detailHref} className={buttonClass("secondary", "sm")}>
                {t("wca.openDetails")}
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}
