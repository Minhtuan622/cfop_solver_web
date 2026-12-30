import { ChevronDown } from "@/components/ui/Icon";
import { WcaLoadError } from "@/features/wca/components/WcaLoadError";
import { Button } from "@/components/ui/Button";
import { SkeletonList } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { downloadFile } from "@/lib/browserDownload";
import { buildIcs, type IcsEvent } from "../lib/ics";
import { formatClock, formatDayHeading, localDate, zoneOffsetLabel } from "../lib/myCompetitions";
import { groupActivitiesByDay, parseActivityCode, type CompetitionSchedule } from "../lib/explore";
import { EmptyState } from "@/components/ui/StudioFeedback";

const KNOWN_ROLES = new Set([
  "competitor",
  "staff-judge",
  "staff-scrambler",
  "staff-runner",
  "staff-dataentry",
  "staff-announcer",
]);

type Agenda = NonNullable<CompetitionSchedule["me"]>["agenda"];

function AgendaList({ agenda }: { agenda: Agenda }) {
  const { language, t } = useLanguage();
  const days = groupActivitiesByDay(agenda.map(item => ({ ...item, startTime: item.activity.startTime, timezone: item.activity.timezone })));
  return (
    <section className="mb-5">
      <h5 className="mb-2 mt-0 text-sm font-semibold tracking-tight text-ink">{t("wcax.agenda.title")}</h5>
      <div className="flex flex-col gap-3">
        {days.map(day => (
          <div key={day.date}>
            <p className="mb-1 mt-0 text-xs font-semibold text-muted">
              {formatDayHeading(day.date, language)}
            </p>
            <ul className="@container m-0 flex list-none flex-col gap-1 p-0">
              {day.items.map(item => (
                <li
                  key={`${item.activityId}-${item.assignmentCode}`}
                  className="grid grid-cols-[6.5rem_1fr] gap-x-3 rounded-lg bg-primary-soft px-3 py-1.5 text-sm text-ink sm:grid-cols-[6.5rem_1fr_auto]"
                >
                  <span className="tabular-nums text-muted">
                    {formatClock(item.activity.startTime, item.activity.timezone, language)}–
                    {formatClock(item.activity.endTime, item.activity.timezone, language)}
                  </span>
                  <span className="min-w-0 break-words font-medium">
                    {item.activity.name}
                    <span className="ml-2 text-xs font-normal text-muted">
                      {KNOWN_ROLES.has(item.assignmentCode) ? t(`wcax.role.${item.assignmentCode}`) : item.assignmentCode}
                      {item.stationNumber ? ` · ${t("wcax.station", { n: item.stationNumber })}` : ""}
                    </span>
                  </span>
                  <span className="col-start-2 text-xs text-muted sm:col-start-3">{item.activity.roomName}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ScheduleView({ competitionId, personal }: { competitionId: string; personal: boolean }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const publicQuery = useQuery(trpc.wca.competitionSchedule.queryOptions(
    { id: competitionId },
    { enabled: !personal, staleTime: 10 * 60 * 1000, retry: false }
  ));
  const personalQuery = useQuery(trpc.cfopAccount.wca.competitionAgenda.queryOptions(
    { id: competitionId },
    { enabled: personal, staleTime: 10 * 60 * 1000, retry: false }
  ));
  const query = personal ? personalQuery : publicQuery;
  if (query.isLoading) return <SkeletonList rows={4} label={t("wcax.loading")} />;
  // Mất mạng lúc làm mới thì vẫn giữ lịch đã tải.
  if (query.isError && !query.data)
    return (
      <WcaLoadError error={query.error} onRetry={() => void query.refetch()} />
    );
  const schedule = query.data;
  if (!schedule) return null;
  const top = schedule.activities.filter(activity => activity.parentId === null);
  if (top.length === 0) return <EmptyState compact title={t("wca.mine.scheduleEmpty")} />;
  const mineEvents = new Set(schedule.me?.eventIds ?? []);
  const mineAgenda = personal && schedule.me && schedule.me.agenda.length > 0 ? schedule.me.agenda : null;
  const exportCalendar = () => {
    const events: IcsEvent[] = mineAgenda
      ? mineAgenda.map(item => ({
          uid: `${competitionId}-${item.activityId}-${item.assignmentCode}@cfopsolver`,
          title: `${item.activity.name} (${KNOWN_ROLES.has(item.assignmentCode) ? t(`wcax.role.${item.assignmentCode}`) : item.assignmentCode})`,
          start: item.activity.startTime,
          end: item.activity.endTime,
          location: [item.activity.roomName, item.activity.venueName].filter(Boolean).join(", "),
        }))
      : top.map(item => ({
          uid: `${competitionId}-${item.id}@cfopsolver`,
          title: item.name,
          start: item.startTime,
          end: item.endTime,
          location: [item.roomName, item.venueName].filter(Boolean).join(", "),
        }));
    downloadFile(`${competitionId}.ics`, "text/calendar;charset=utf-8", buildIcs(events, competitionId));
  };
  const days = groupActivitiesByDay(top);
  const zone = zoneOffsetLabel(top[0].timezone, top[0].startTime);
  const deviceZone = zoneOffsetLabel(undefined, top[0].startTime);
  const today = localDate(new Date().toISOString(), top[0].timezone);
  return (
    <div>
      {personal ? (
        schedule.me ? (
          schedule.me.agenda.length > 0 ? (
            <AgendaList agenda={schedule.me.agenda} />
          ) : (
            <EmptyState compact title={t("wcax.agenda.none")} />
          )
        ) : (
          <EmptyState compact title={t("wcax.agenda.notRegistered")} />
        )
      ) : null}
      <Button type="button" variant="soft" size="sm" className="mb-3 max-w-full whitespace-normal!" onClick={exportCalendar}>
        {t(mineAgenda ? "wcax.ics.mine" : "wcax.ics.all")}
      </Button>
      <p className="mb-3 mt-0 text-xs text-muted">
        {t("wca.mine.scheduleNote", { zone })} {deviceZone === zone ? null : t("wca.mine.zoneYours", { zone: deviceZone })} · {t("wcax.competitors", { count: schedule.competitorCount })}
      </p>
      <div className="flex flex-col gap-4">
        {days.map(day => {
          // Giải đang diễn ra thì ngày đã qua gập lại, để hôm nay nằm ngay đầu; giải đã xong hết thì mở cả.
          const folded = day.date < today && days.some(other => other.date >= today);
          const Wrapper = folded ? "details" : "div";
          const Heading = folded ? "summary" : "h5";
          return (
          <Wrapper key={day.date} className={folded ? "group" : undefined}>
            <Heading className={cn("mt-0 text-xs font-semibold text-muted", folded ? "flex cursor-pointer list-none items-center gap-1 py-1 group-open:mb-1.5 [&::-webkit-details-marker]:hidden" : "mb-1.5")}>
              {formatDayHeading(day.date, language)}
              {day.date === today ? <span className="ml-2 text-primary">{t("wca.mine.today.mark")}</span> : null}
              {folded ? <ChevronDown className="text-sm transition-transform group-open:rotate-180" aria-hidden="true" /> : null}
            </Heading>
            <ul className="@container m-0 flex list-none flex-col gap-1 p-0">
              {day.items.map(item => {
                const eventId = parseActivityCode(item.code).eventId;
                const highlighted = eventId !== null && mineEvents.has(eventId);
                return (
                  <li
                    key={item.id}
                    className={cn(
                      "grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-x-3 rounded-lg px-3 py-1.5 text-sm @min-[14rem]:grid-cols-[6.5rem_minmax(0,1fr)] @min-[30rem]:grid-cols-[6.5rem_minmax(0,1fr)_auto]",
                      highlighted ? "bg-primary-soft text-ink" : "bg-surface-2 text-ink"
                    )}
                  >
                    <span className="tabular-nums text-muted">
                      {formatClock(item.startTime, item.timezone, language)}–{formatClock(item.endTime, item.timezone, language)}
                    </span>
                    <span className="min-w-0 break-words font-medium">
                      {eventId ? <span className="mr-2 text-xs text-muted">{wcaEventShortName(eventId, language)}</span> : null}
                      {item.name}
                    </span>
                    {item.roomName ? <span className="text-xs text-muted @min-[14rem]:col-start-2 @min-[30rem]:col-start-3">{item.roomName}</span> : null}
                  </li>
                );
              })}
            </ul>
          </Wrapper>
          );
        })}
      </div>
    </div>
  );
}
