import { useState } from "react";
import { Calendar3, ExternalLink, GeoAlt } from "@/components/ui/Icon";
import { Button, buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { flagEmoji, formatDayRange } from "../lib/wcaCalendar";
import {
  daysUntil,
  formatEntryFee,
  mapsUrl,
  registrationState,
  type CompetitionInfo,
  type MyCompetition,
} from "../lib/myCompetitions";
import { MyCompetitionDetailView } from "./MyCompetitionDetail";

type Tone = "success" | "primary" | "danger" | "muted" | "warning";

function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
        tone === "success" && "bg-success-soft text-success",
        tone === "primary" && "bg-primary-soft text-primary",
        tone === "danger" && "bg-danger-soft text-danger",
        tone === "warning" && "bg-warning-soft text-ink",
        tone === "muted" && "bg-surface-2 text-muted"
      )}
    >
      {children}
    </span>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="m-0 mt-0.5 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

/** Ô đếm ngược bên trái: số ngày còn lại cho giải sắp tới, hoặc khoảng ngày cho giải đang diễn ra. */
function Countdown({ days, ongoing, range }: { days: number; ongoing: boolean; range: { days: string; months: string } }) {
  const { t } = useLanguage();
  const big = ongoing ? range.days : days <= 0 ? "0" : String(days);
  const caption = ongoing ? t("wca.ongoing") : days <= 0 ? t("wca.mine.today") : days === 1 ? t("wca.mine.tomorrow") : t("wca.mine.daysToGo");
  return (
    <div
      className={cn(
        "flex w-20 shrink-0 flex-col items-center justify-center rounded-2xl px-2 py-3 text-center sm:w-24",
        ongoing ? "bg-success-soft text-success" : "bg-primary-soft text-primary"
      )}
    >
      <span className="text-3xl font-bold leading-none tabular-nums tracking-tight">{ongoing || days > 1 ? big : days <= 0 ? "★" : "1"}</span>
      <span className="mt-1.5 text-[11px] font-semibold uppercase leading-tight tracking-wide">{caption}</span>
    </div>
  );
}

/** Thanh chỗ đã đăng ký so với giới hạn thí sinh, kèm số chỗ còn lại. */
function SpotsMeter({ info }: { info: CompetitionInfo }) {
  const { t } = useLanguage();
  const limit = info.competitorLimit;
  if (!limit) return null;
  const left = info.spotsLeft;
  const taken = left === null ? null : Math.max(0, limit - left);
  const percent = taken === null ? 0 : Math.min(100, Math.round((taken / limit) * 100));
  const full = info.registrationFull || left === 0;
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold text-ink">
          {full ? t("wca.mine.full") : left === null ? t("wca.mine.limitValue", { count: limit }) : t("wca.mine.spotsLeft", { count: left })}
        </span>
        {taken !== null ? <span className="tabular-nums text-muted">{taken}/{limit}</span> : null}
      </div>
      {taken !== null ? (
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${taken}/${limit}`}>
          <div className={cn("h-full rounded-full", full ? "bg-danger" : percent >= 85 ? "bg-warning" : "bg-primary")} style={{ width: `${percent}%` }} />
        </div>
      ) : null}
      {info.waitingListCount !== null && info.waitingListCount > 0 ? <p className="m-0 mt-1.5 text-xs text-muted">{t("wca.mine.waitingList", { count: info.waitingListCount })}</p> : null}
    </div>
  );
}

function Events({ eventIds }: { eventIds: readonly string[] }) {
  const { language } = useLanguage();
  return (
    <ul className="m-0 mt-4 flex list-none flex-wrap gap-1.5 p-0">
      {eventIds.map(eventId => (
        <li key={eventId} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-ink">
          {wcaEventShortName(eventId, language)}
        </li>
      ))}
    </ul>
  );
}

export function MyCompetitionCard({ entry }: { entry: MyCompetition }) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const { competition, summary, status } = entry;
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const range = formatDayRange(competition.startDate, competition.endDate, language);
  const flag = flagEmoji(competition.countryIso2);
  const days = daysUntil(competition.startDate, todayIso);
  const reg = registrationState(competition, now, todayIso);
  const detailId = `my-competition-${competition.id}`;
  const isPast = status === "past";
  const fee = formatEntryFee(competition.entryFee, language);
  const map = mapsUrl(competition);
  const closeDays = competition.registrationClose ? daysUntil(competition.registrationClose.slice(0, 10), todayIso) : null;
  const venueLine = [competition.venue, competition.city].filter(Boolean).join(" · ");

  const toggle = (
    <Button type="button" variant="soft" size="xs" aria-expanded={open} aria-controls={detailId} onClick={() => setOpen(value => !value)}>
      {open ? t("wca.mine.hideDetails") : t("wca.mine.details")}
      <span className="sr-only"> — {competition.name}</span>
    </Button>
  );
  const panel = open ? (
    <div id={detailId} className="mt-3 rounded-xl bg-canvas p-3 sm:p-4">
      <MyCompetitionDetailView competitionId={competition.id} />
    </div>
  ) : null;

  if (isPast) {
    return (
      <li className="rounded-2xl bg-surface p-3 sm:p-4">
        <div className="flex gap-3">
          <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-2 px-1 py-2 text-center">
            <span className="text-lg font-bold leading-none tabular-nums text-ink">{range.days}</span>
            <span className="mt-1 text-[10px] font-semibold uppercase leading-tight tracking-wide text-muted">{range.months}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="m-0 text-sm font-semibold leading-snug tracking-tight text-ink">{competition.name}</h3>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {competition.cancelledAt ? <Badge tone="danger">{t("wca.status.cancelled")}</Badge> : null}
              {summary ? <Badge tone="muted">{t("wca.mine.stats", { events: summary.events, rounds: summary.rounds })}</Badge> : null}
              {summary && summary.podiums > 0 ? <Badge tone="primary">{t("wca.mine.podiums", { count: summary.podiums })}</Badge> : null}
            </div>
            <p className="mb-0 mt-1.5 text-xs text-muted">
              {flag ? <span aria-hidden="true">{flag} </span> : null}
              <GeoAlt className="inline text-[10px] align-[-0.1em]" aria-hidden="true" /> {competition.city}
              {competition.venue ? <span className="text-ink"> · {competition.venue}</span> : null}
            </p>
            <p className="mb-0 mt-1 text-xs text-muted">{competition.eventIds.map(eventId => wcaEventShortName(eventId, language)).join(" · ")}</p>
          </div>
        </div>
        <div className="mt-4 flex justify-end">{toggle}</div>
        {panel}
      </li>
    );
  }

  const ongoing = status === "ongoing";
  return (
    <li className="rounded-2xl bg-surface p-4 sm:p-5">
      <div className="flex gap-4">
        <Countdown days={days} ongoing={ongoing} range={range} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            {!ongoing && reg === "open" ? <Badge tone="success">{t("wca.mine.reg.open")}</Badge> : null}
            {!ongoing && reg === "notYet" ? <Badge tone="muted">{t("wca.mine.reg.notYet")}</Badge> : null}
            {!ongoing && reg === "closed" ? <Badge tone="muted">{t("wca.mine.reg.closed")}</Badge> : null}
            {competition.cancelledAt ? <Badge tone="danger">{t("wca.status.cancelled")}</Badge> : null}
          </div>
          <h3 className="m-0 mt-2 text-base font-semibold leading-snug tracking-tight text-ink">{competition.name}</h3>
          <p className="mb-0 mt-1 flex items-center gap-1.5 text-sm text-muted">
            <Calendar3 className="shrink-0 text-xs" aria-hidden="true" />
            <span>
              {range.days} {range.months} {competition.startDate.slice(0, 4)}
            </span>
          </p>
        </div>
      </div>

      <SpotsMeter info={competition} />

      <dl className="m-0 mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <Fact label={t("wca.mine.venue")}>
          {flag ? <span aria-hidden="true">{flag} </span> : null}
          {venueLine}
        </Fact>
        {fee ? <Fact label={t("wca.mine.fee")}>{competition.entryFee?.lowestDenomination === 0 ? t("wca.mine.feeFree") : fee}</Fact> : null}
        {!ongoing && closeDays !== null && reg === "open" ? (
          <Fact label={t("wca.mine.regDeadline")}>
            {closeDays <= 0 ? t("wca.mine.closesToday") : t("wca.mine.closesIn", { count: closeDays })}
          </Fact>
        ) : null}
      </dl>

      <Events eventIds={competition.eventIds} />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {reg === "open" && !ongoing ? (
          <a href={competition.externalRegistrationPage ?? competition.wcaUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "sm")}>
            {t("wca.mine.registerOnWca")}
            <ExternalLink className="text-xs" aria-hidden="true" />
          </a>
        ) : null}
        {ongoing && competition.liveUrl ? (
          <a href={competition.liveUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "sm")}>
            {t("wca.mine.watchLive")}
            <ExternalLink className="text-xs" aria-hidden="true" />
          </a>
        ) : null}
        {map ? (
          <a href={map} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
            <GeoAlt className="text-xs" aria-hidden="true" />
            {t("wca.mine.openMap")}
          </a>
        ) : null}
        <a href={competition.wcaUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
          {t("wca.mine.openOnWca")}
          <ExternalLink className="text-xs" aria-hidden="true" />
        </a>
        <span className="ml-auto">{toggle}</span>
      </div>
      {panel}
    </li>
  );
}
