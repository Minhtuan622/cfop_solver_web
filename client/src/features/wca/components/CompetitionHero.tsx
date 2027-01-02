import { Link } from "wouter";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ExternalLink, GeoAlt } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { wcaEventName, wcaEventShortName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { flagEmoji, formatDayRange, parseVenue, toIsoDate } from "../lib/wcaCalendar";
import { hasStartedAt, venueToday } from "@shared/wcaOngoing";
import {
  daysUntil,
  formatDateTime,
  formatEntryFee,
  mapsUrl,
  registrationState,
  type CompetitionInfo,
} from "../lib/myCompetitions";
import { registrationUrl } from "../lib/registrationGuide";
import { RegistrationGuide } from "./RegistrationGuide";
import { Badge } from "@/components/ui/Badge";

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
        <span className="text-xs font-semibold">{caption}</span>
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

export function isCompactHero(info: CompetitionInfo, now = new Date()) {
  return !info.cancelledAt && hasStartedAt(info, now, toIsoDate(now));
}

/** Các ô thông tin nhanh và danh sách môn. */
export function CompetitionFacts({ info, mine }: { info: CompetitionInfo; mine: ReadonlySet<string> | null }) {
  const { language, t } = useLanguage();
  const now = new Date();
  const reg = registrationState(info, now, venueToday(now, info.longitude, toIsoDate(now)));
  const fee = formatEntryFee(info.entryFee, language);
  const close = formatDateTime(info.registrationClose, language);
  // Ban tổ chức hay ghi địa điểm kèm liên kết Markdown: [tên](địa chỉ).
  const venue = parseVenue(info.venue);
  const address = parseVenue(info.venueAddress).text;
  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile label={t("wca.mine.venue")} className="col-span-2 lg:col-span-1">
          {venue.href && /^https?:\/\//i.test(venue.href) ? (
            <a href={venue.href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              {venue.text}
            </a>
          ) : (
            venue.text
          )}
          {venue.text && address ? " · " : ""}
          {address || (venue.text ? "" : info.city)}
        </Tile>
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

      <ul className="m-0 mt-4 flex list-none flex-wrap gap-1.5 p-0" aria-label={t("wca.mine.events")}>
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
    </div>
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
  const canRegister = reg === "open" && phase === "upcoming";
  // Đã thi thì người xem tìm kết quả: đầu trang chỉ còn tên, ngày và nút, phần còn lại sang mục Thông tin.
  const compact = isCompactHero(info, now);
  const range = formatDayRange(info.startDate, info.endDate, language);
  const actions = (
    <div className={cn("grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center [&>a:first-child:nth-last-child(n+3)]:col-span-2", compact ? "mt-4 lg:mt-0 lg:shrink-0" : "mt-5")}>
      {canRegister ? (
        <a href={registrationUrl(info)} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md")}>
          {t("wca.mine.registerOnWca")}
          <ExternalLink className="text-xs" aria-hidden="true" />
        </a>
      ) : null}
      {phase === "upcoming" && (reg === "open" || reg === "notYet") ? <RegistrationGuide info={info} state={reg} /> : null}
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
  );
  return (
    <section className={cn("rounded-[2rem] bg-surface p-5", compact ? "sm:px-8 sm:py-6" : "sm:p-8")}>
      <div className={cn("flex flex-col lg:flex-row lg:justify-between lg:gap-10", compact ? "gap-4 lg:items-center" : "gap-6 lg:items-start")}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            {phase === "ongoing" ? <Badge tone="success">{t("wca.ongoing")}</Badge> : null}
            {phase === "cancelled" ? <Badge tone="danger">{t("wca.status.cancelled")}</Badge> : null}
            {phase === "upcoming" && reg !== "unknown" ? (
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", reg === "open" ? "bg-success-soft text-success" : "bg-surface-2 text-muted")}>
                {t(`wca.mine.reg.${reg}`)}
              </span>
            ) : null}
          </div>
          <h1 className={cn("mb-0 mt-3 text-balance font-display text-3xl font-bold leading-[1.08] tracking-tight text-ink", compact ? "sm:text-4xl" : "sm:text-5xl")}>{info.name}</h1>
          <p className="mb-0 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted sm:text-base">
            <span className="inline-flex items-center gap-1.5">
              {flag ? <span aria-hidden="true">{flag}</span> : <GeoAlt className="text-xs" aria-hidden="true" />}
              {info.city}
            </span>
            {compact ? <span className="tabular-nums">{range.days} {range.months} {info.startDate.slice(0, 4)}</span> : null}
          </p>
          {compact ? null : actions}
        </div>
        {compact ? actions : <DateBlock info={info} phase={phase} todayIso={todayIso} />}
      </div>

      {compact ? null : (
        <div className="mt-6">
          <CompetitionFacts info={info} mine={mine} />
        </div>
      )}
    </section>
  );
}
