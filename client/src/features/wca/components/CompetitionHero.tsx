import { Link } from "wouter";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ExternalLink, GeoAlt } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { wcaEventName, wcaEventShortName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { flagEmoji, formatDayRange, toIsoDate } from "../lib/wcaCalendar";
import { venueToday } from "@shared/wcaOngoing";
import {
  daysUntil,
  formatDateTime,
  formatEntryFee,
  mapsUrl,
  registrationState,
  type CompetitionInfo,
} from "../lib/myCompetitions";

type Phase = "cancelled" | "ongoing" | "upcoming" | "finished";

function phaseOf(info: CompetitionInfo, todayIso: string): Phase {
  if (info.cancelledAt) return "cancelled";
  if (info.endDate < todayIso) return "finished";
  if (info.startDate <= todayIso) return "ongoing";
  return "upcoming";
}

/** Khối ngày to bên phải: số ngày còn lại, hoặc "đang diễn ra", hoặc "đã kết thúc". */
function DateBlock({ info, phase, todayIso }: { info: CompetitionInfo; phase: Phase; todayIso: string }) {
  const { language, t } = useLanguage();
  const range = formatDayRange(info.startDate, info.endDate, language);
  const days = daysUntil(info.startDate, todayIso);
  const caption =
    phase === "ongoing"
      ? t("wca.ongoing")
      : phase === "finished"
        ? t("wcax.phase.finished")
        : phase === "cancelled"
          ? t("wca.status.cancelled")
          : days <= 0
            ? t("wca.mine.today")
            : days === 1
              ? t("wca.mine.tomorrow")
              : t("wcax.inDays", { count: days });
  return (
    <div
      className={cn(
        "flex shrink-0 flex-col justify-center rounded-3xl px-6 py-5 max-lg:flex-row max-lg:items-center max-lg:gap-4 max-lg:px-5 max-lg:py-3.5 lg:min-w-[13rem]",
        phase === "ongoing" ? "bg-success-soft text-success" : phase === "cancelled" ? "bg-danger-soft text-danger" : phase === "finished" ? "bg-surface-2 text-ink" : "bg-primary-soft text-primary"
      )}
    >
      <span className="font-display text-4xl font-bold leading-none tracking-tight tabular-nums lg:text-5xl">{range.days}</span>
      <span className="flex flex-col lg:mt-2">
        <span className="text-sm font-semibold">
          {range.months} {info.startDate.slice(0, 4)}
        </span>
        <span className="text-xs font-semibold opacity-80">{caption}</span>
      </span>
    </div>
  );
}

function Tile({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-2xl bg-canvas px-4 py-3.5", className)}>
      <p className="m-0 text-xs font-semibold text-muted">{label}</p>
      <div className="mt-1 break-words text-sm font-semibold leading-snug text-ink">{children}</div>
    </div>
  );
}

function SpotsBar({ info }: { info: CompetitionInfo }) {
  const { t } = useLanguage();
  const limit = info.competitorLimit;
  if (!limit) return <>{t("wcax.noLimit")}</>;
  const left = info.spotsLeft;
  const taken = left === null ? null : Math.max(0, limit - left);
  const full = info.registrationFull || left === 0;
  const percent = taken === null ? 0 : Math.min(100, Math.round((taken / limit) * 100));
  return (
    <>
      <span>{full ? t("wca.mine.full") : left === null ? t("wca.mine.limitValue", { count: limit }) : t("wca.mine.spotsLeft", { count: left })}</span>
      {taken !== null ? (
        <>
          <ProgressBar value={taken} max={limit} label={`${taken}/${limit}`} valueText={`${taken}/${limit}`} track="surface-2" tone={full ? "danger" : percent >= 85 ? "warning" : "primary"} className="mt-2" />
          <span className="mt-1 block text-xs font-normal tabular-nums text-muted">
            {taken}/{limit}
            {info.waitingListCount ? ` · ${t("wca.mine.waitingList", { count: info.waitingListCount })}` : ""}
          </span>
        </>
      ) : null}
    </>
  );
}

/** Đầu trang giải: tên, ngày/đếm ngược, hành động chính, các ô thông tin nhanh và danh sách môn. */
export function CompetitionHero({ info, mine }: { info: CompetitionInfo; mine: ReadonlySet<string> | null }) {
  const { language, t } = useLanguage();
  const now = new Date();
  // Ngày ở nơi tổ chức, không phải ngày UTC: ở Việt Nam ngày UTC chậm tới 7 giờ sáng.
  const todayIso = venueToday(now, info.longitude, toIsoDate(now));
  const phase = phaseOf(info, todayIso);
  const reg = registrationState(info, now, todayIso);
  const flag = flagEmoji(info.countryIso2);
  const map = mapsUrl(info);
  const fee = formatEntryFee(info.entryFee, language);
  const close = formatDateTime(info.registrationClose, language);
  const venue = [info.venue, info.venueAddress].filter(Boolean).join(" · ");
  const canRegister = reg === "open" && phase === "upcoming";
  return (
    <section className="rounded-[2rem] bg-surface p-5 sm:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            {phase === "ongoing" ? <span className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">{t("wca.ongoing")}</span> : null}
            {phase === "cancelled" ? <span className="rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger">{t("wca.status.cancelled")}</span> : null}
            {phase === "upcoming" && reg !== "unknown" ? (
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", reg === "open" ? "bg-success-soft text-success" : "bg-surface-2 text-muted")}>
                {t(`wca.mine.reg.${reg}`)}
              </span>
            ) : null}
          </div>
          <h1 className="mb-0 mt-3 text-balance font-display text-3xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl">{info.name}</h1>
          <p className="mb-0 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted sm:text-base">
            <span className="inline-flex items-center gap-1.5">
              {flag ? <span aria-hidden="true">{flag}</span> : <GeoAlt className="text-xs" aria-hidden="true" />}
              {info.city}
            </span>
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center [&>a:first-child:nth-last-child(n+3)]:col-span-2">
            {canRegister ? (
              <a href={info.externalRegistrationPage ?? info.wcaUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md")}>
                {t("wca.mine.registerOnWca")}
                <ExternalLink className="text-xs" aria-hidden="true" />
              </a>
            ) : null}
            {phase === "ongoing" ? (
              <Link href={`/wca/live/${encodeURIComponent(info.id)}`} className={buttonClass("primary", "md")}>
                {t("wca.mine.watchLive")}
              </Link>
            ) : null}
            {map ? (
              <a href={map} target="_blank" rel="noopener noreferrer" className={buttonClass("soft", "md") + " justify-center"}>
                <GeoAlt className="text-base" aria-hidden="true" />
                {t("wca.mine.openMap")}
              </a>
            ) : null}
            <a href={info.wcaUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("soft", "md") + " justify-center"}>
              {t("wca.mine.link.wca")}
              <ExternalLink className="text-xs" aria-hidden="true" />
            </a>
          </div>
        </div>
        <DateBlock info={info} phase={phase} todayIso={todayIso} />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile label={t("wca.mine.venue")} className="col-span-2 lg:col-span-1">{venue || info.city}</Tile>
        <Tile label={t("wca.mine.fee")}>
          {info.entryFee ? (info.entryFee.lowestDenomination === 0 ? t("wca.mine.feeFree") : fee) : "—"}
          {info.guestsEnabled !== null ? (
            <span className="mt-0.5 block text-xs font-normal text-muted">{info.guestsEnabled ? t("wca.mine.guestsYes") : t("wca.mine.guestsNo")}</span>
          ) : null}
        </Tile>
        <Tile label={t("wca.mine.registration")}>
          {t(`wca.mine.reg.${reg}`)}
          {close ? <span className="mt-0.5 block text-xs font-normal text-muted">{t("wcax.closesAt", { time: close })}</span> : null}
        </Tile>
        <Tile label={t("wca.mine.limit")}>
          <SpotsBar info={info} />
        </Tile>
      </div>

      <ul className="m-0 mt-5 flex list-none flex-wrap gap-1.5 p-0" aria-label={t("wca.mine.events")}>
        {info.eventIds.map(eventId => (
          <li
            key={eventId}
            title={wcaEventName(eventId, language)}
            className={cn("rounded-full px-3 py-1.5 text-xs font-semibold", mine?.has(eventId) ? "bg-ink text-canvas" : "bg-surface-2 text-ink")}
          >
            {wcaEventShortName(eventId, language)}
          </li>
        ))}
      </ul>
    </section>
  );
}
