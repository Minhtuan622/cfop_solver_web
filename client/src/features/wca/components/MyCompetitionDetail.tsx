import { ScrollableTable } from "@/components/common/ScrollableTable";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { ExternalLink } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { hasStartedAt, isRunningAt } from "@shared/wcaOngoing";
import { toIsoDate } from "../lib/wcaCalendar";
import { organizerText } from "../lib/organizerText";
import {
  formatAttempt,
  formatDateTime,
  formatEntryFee,
  formatResultCell,
  formatRoundTime,
  groupRoundsByEvent,
  type CompetitionInfo,
  type MyCompetitionDetail,
} from "../lib/myCompetitions";
import { EmptyState } from "@/components/ui/StudioFeedback";

const linkClass = "inline-flex items-center gap-1.5 text-primary hover:underline";

export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="m-0 mt-0.5 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

export function Heading({ children }: { children: React.ReactNode }) {
  return <h4 className="mb-3 mt-0 text-base font-semibold tracking-tight text-ink">{children}</h4>;
}

function advancementLabel(
  round: MyCompetitionDetail["rounds"][number],
  isLast: boolean,
  t: (key: string, values?: Record<string, string | number>) => string
) {
  const rule = round.advancement;
  if (!rule) return isLast ? t("wca.mine.advance.final") : "—";
  if (rule.type === "attemptResult")
    return t("wca.mine.advance.attemptResult", { time: formatRoundTime(round.eventId, rule.level) });
  return t(`wca.mine.advance.${rule.type === "percent" ? "percent" : "ranking"}`, { level: rule.level });
}

export function RoundsTable({ rounds }: { rounds: MyCompetitionDetail["rounds"] }) {
  const { language, t } = useLanguage();
  const groups = groupRoundsByEvent(rounds);
  if (groups.length === 0) return null;
  return (
    <section>
      <Heading>{t("wca.mine.rounds")}</Heading>
      <ScrollableTable label={t("wca.mine.rounds")}>
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead>
            <tr className="text-xs text-muted">
              <th scope="col" className="py-2 pr-4 font-semibold">{t("wca.mine.round.col.round")}</th>
              <th scope="col" className="py-2 pr-4 font-semibold">{t("wca.mine.round.col.format")}</th>
              <th scope="col" className="py-2 pr-4 font-semibold">{t("wca.mine.round.col.limit")}</th>
              <th scope="col" className="py-2 pr-4 font-semibold">{t("wca.mine.round.col.cutoff")}</th>
              <th scope="col" className="py-2 font-semibold">{t("wca.mine.round.col.advance")}</th>
            </tr>
          </thead>
          <tbody>
            {groups.flatMap(group =>
              group.rounds.map((round, index) => {
                const limit =
                  round.timeLimitCentiseconds === null
                    ? "—"
                    : round.timeLimitCumulative
                      ? t("wca.mine.cumulative", { time: formatRoundTime(round.eventId, round.timeLimitCentiseconds) })
                      : formatRoundTime(round.eventId, round.timeLimitCentiseconds);
                return (
                  <tr key={round.id} className="align-top odd:bg-surface-2/60">
                    <td className="py-2.5 pr-4">
                      <span className="font-semibold">{wcaEventShortName(group.eventId, language)}</span>{" "}
                      <span className="text-muted">#{round.round}</span>
                    </td>
                    <td className="py-2.5 pr-4">{round.format ? t(`wca.mine.format.${round.format}`) : "—"}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{limit}</td>
                    <td className="py-2.5 pr-4 tabular-nums">
                      {round.cutoff
                        ? t("wca.mine.cutoffValue", {
                            time: formatRoundTime(round.eventId, round.cutoff.centiseconds),
                            count: round.cutoff.attempts,
                          })
                        : "—"}
                    </td>
                    <td className="py-2.5">{advancementLabel(round, index === group.rounds.length - 1, t)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </ScrollableTable>
    </section>
  );
}

export function Counts({ detail }: { detail: MyCompetitionDetail }) {
  const { language, t } = useLanguage();
  const { competition: info, registrations } = detail;
  if (!registrations && info.spotsLeft === null && info.numberOfBookmarks === null) return null;
  const byEvent = Object.entries(registrations?.byEvent ?? {}).sort((left, right) => right[1] - left[1]);
  return (
    <section>
      <Heading>{t("wca.mine.counts")}</Heading>
      <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink">
        {registrations ? <span>{t("wca.mine.countsTotal", { count: registrations.total })}</span> : null}
        {info.registrationFull ? <span className="text-danger">{t("wca.mine.full")}</span> : null}
        {info.spotsLeft !== null && info.spotsLeft > 0 ? <span>{t("wca.mine.spotsLeft", { count: info.spotsLeft })}</span> : null}
        {info.waitingListCount ? <span>{t("wca.mine.waitingList", { count: info.waitingListCount })}</span> : null}
        {info.numberOfBookmarks !== null ? <span>{t("wca.mine.bookmarks", { count: info.numberOfBookmarks })}</span> : null}
      </p>
      {byEvent.length ? (
        <ul className="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0 text-xs text-muted">
          {byEvent.map(([eventId, count]) => (
            <li key={eventId} className="rounded-full bg-surface-2 px-2.5 py-1 tabular-nums">
              {t("wca.mine.eventCount", { event: wcaEventShortName(eventId, language), count })}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function Policies({ info, compact = false }: { info: CompetitionInfo; compact?: boolean }) {
  const { language, t } = useLanguage();
  const yesNo = (value: boolean | null) => (value === null ? null : value ? t("wca.mine.yes") : t("wca.mine.no"));
  const date = (iso: string | null) => formatDateTime(iso, language);
  const guestFee =
    info.guestsEntryFee !== null && info.entryFee
      ? formatEntryFee({ lowestDenomination: info.guestsEntryFee, currency: info.entryFee.currency }, language)
      : null;
  const facts: Array<[string, React.ReactNode]> = [
    [t("wca.mine.eventsLimit"), info.eventsPerRegistrationLimit],
    [t("wca.mine.guestsLimit"), info.guestsPerRegistrationLimit],
    [t("wca.mine.guestFee"), guestFee],
    [t("wca.mine.onTheSpot"), yesNo(info.onTheSpotRegistration)],
    [
      t("wca.mine.refund"),
      info.refundPolicyPercent !== null && info.refundPolicyLimitDate
        ? t("wca.mine.refundValue", { percent: info.refundPolicyPercent, date: date(info.refundPolicyLimitDate) ?? "" })
        : null,
    ],
    [t("wca.mine.eventChangeDeadline"), date(info.eventChangeDeadlineDate)],
    [t("wca.mine.waitingDeadline"), date(info.waitingListDeadlineDate)],
    [t("wca.mine.qualification"), yesNo(info.qualificationResults)],
    [t("wca.mine.software"), info.scoretakingSoftware],
    [t("wca.mine.series"), info.seriesIds.length ? info.seriesIds.join(", ") : null],
  ];
  const shown = facts.filter(([, value]) => value !== null && value !== undefined && value !== "");
  const requirements = organizerText(info.extraRegistrationRequirements);
  const information = organizerText(info.information);
  if (!shown.length && !information && !requirements) return null;
  return (
    <section>
      <Heading>{t("wca.mine.policy")}</Heading>
      {shown.length ? (
        <dl className={cn("m-0 grid gap-x-6 gap-y-4 sm:grid-cols-2", !compact && "lg:grid-cols-3")}>
          {shown.map(([label, value]) => (
            <Fact key={label} label={label}>
              {value}
            </Fact>
          ))}
        </dl>
      ) : null}
      {requirements ? (
        <div className="mt-3">
          <h5 className="mb-1 mt-0 text-xs font-semibold text-muted">{t("wca.mine.requirements")}</h5>
          <p className="m-0 whitespace-pre-line break-words text-sm text-ink">{requirements}</p>
        </div>
      ) : null}
      {information ? (
        <div className="mt-3">
          <h5 className="mb-1 mt-0 text-xs font-semibold text-muted">{t("wca.mine.information")}</h5>
          <p className="m-0 whitespace-pre-line break-words text-sm text-ink">{information}</p>
        </div>
      ) : null}
    </section>
  );
}

export function Results({ detail }: { detail: MyCompetitionDetail }) {
  const { language, t } = useLanguage();
  if (detail.results.length === 0 && detail.competition.resultsPostedAt === null) return null;
  return (
    <section>
      <Heading>{t("wca.mine.results")}</Heading>
      {detail.results.length === 0 ? (
        <EmptyState compact title={t("wca.mine.resultsEmpty")} />
      ) : (
        <ScrollableTable label={t("wca.mine.results")}>
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className="py-2 pr-4 font-semibold">{t("wca.mine.col.round")}</th>
                <th scope="col" className="py-2 pr-4 font-semibold">{t("wca.mine.col.pos")}</th>
                <th scope="col" className="py-2 pr-4 font-semibold">{t("wca.mine.col.best")}</th>
                <th scope="col" className="py-2 pr-4 font-semibold">{t("wca.mine.col.average")}</th>
                <th scope="col" className="py-2 font-semibold">{t("wca.mine.col.attempts")}</th>
              </tr>
            </thead>
            <tbody>
              {detail.results.map(row => (
                <tr key={`${row.eventId}-${row.roundTypeId}`} className="align-top odd:bg-surface-2/60">
                  <td className="py-2.5 pr-4">
                    <span className="font-semibold">{wcaEventShortName(row.eventId, language)}</span>{" "}
                    <span className="text-muted">{t(`wca.mine.round.${row.roundTypeId}`)}</span>
                  </td>
                  <td className="py-2.5 pr-4 tabular-nums">{row.position ?? "—"}</td>
                  <td className="py-2.5 pr-4 tabular-nums">
                    {formatResultCell(row.eventId, "single", row.best)}
                    {row.singleRecord ? <span className="ml-1 text-xs font-semibold text-success">{row.singleRecord}</span> : null}
                  </td>
                  <td className="py-2.5 pr-4 tabular-nums">
                    {formatResultCell(row.eventId, "average", row.average)}
                    {row.averageRecord ? <span className="ml-1 text-xs font-semibold text-success">{row.averageRecord}</span> : null}
                  </td>
                  <td className="py-2.5 text-xs tabular-nums text-muted">
                    {row.attempts.map(value => formatAttempt(row.eventId, value)).join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollableTable>
      )}
    </section>
  );
}

export function Team({ info }: { info: CompetitionInfo }) {
  const { t } = useLanguage();
  if (info.delegates.length === 0 && info.organizers.length === 0) return null;
  const names = (people: CompetitionInfo["delegates"]) => people.map(person => person.name).join(", ");
  return (
    <section>
      <Heading>{t("wca.mine.people")}</Heading>
      <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {info.delegates.length ? <Fact label={t("wca.mine.delegates")}>{names(info.delegates)}</Fact> : null}
        {info.organizers.length ? <Fact label={t("wca.mine.organizers")}>{names(info.organizers)}</Fact> : null}
      </dl>
    </section>
  );
}

export function Links({ info }: { info: CompetitionInfo }) {
  const { t } = useLanguage();
  // So theo ngày ở nơi tổ chức: so ngày UTC thì ở Việt Nam phải tới 7 giờ sáng ngày đầu nút mới hiện.
  const today = toIsoDate(new Date());
  // Giải đang diễn ra đã có nút xem trực tiếp ở đầu trang, ở đây chỉ cần cho giải đã xong.
  const showLive = hasStartedAt(info, new Date(), today) && !(!info.cancelledAt && isRunningAt(info, new Date(), today));
  const links = [
    { href: info.liveUrl, label: t("wca.mine.link.live") },
    info.website ? { href: info.website, label: t("wca.mine.link.website") } : null,
    info.externalRegistrationPage ? { href: info.externalRegistrationPage, label: t("wca.mine.link.register") } : null,
  ].filter((link): link is { href: string; label: string } => link !== null);
  return (
    <section>
      <Heading>{t("wca.mine.links")}</Heading>
      {showLive ? (
        <Link href={`/wca/live/${encodeURIComponent(info.id)}`} className={`${buttonClass("primary", "md")} mb-3 w-full justify-center`}>
          {t("wca.mine.watchLiveOurs")}
        </Link>
      ) : null}
      <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-sm">
        {links.map(link => (
          <li key={link.href}>
            <a href={link.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {link.label}
              <ExternalLink className="text-xs" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

