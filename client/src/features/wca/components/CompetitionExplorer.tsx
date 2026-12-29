import { ViewPicker, viewGroup } from "@/components/common/ViewPicker";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { ForecastView } from "./ForecastView";
import { CompetitionResultsView } from "./CompetitionResultsView";
import { PsychSheetView } from "./PsychSheetView";
import { RoundsView } from "./RoundsView";
import { ScramblesView } from "./ScramblesView";
import { ScheduleView } from "./ScheduleView";

export const COMPETITION_SECTIONS = ["info", "results", "psych", "forecast", "schedule", "rounds", "scrambles"] as const;
export type CompetitionSection = (typeof COMPETITION_SECTIONS)[number];
type Section = CompetitionSection;

// Results, psych sheet and schedule of one competition. With `personal` the
// schedule also shows the signed-in competitor's own groups and judging jobs.
export function CompetitionExplorer({
  competitionId,
  eventIds,
  personal = false,
  highlightWcaId: highlightOverride = null,
  initial = "results",
  info = null,
  sections = COMPETITION_SECTIONS,
  forecast = false,
}: {
  competitionId: string;
  eventIds: readonly string[];
  personal?: boolean;
  highlightWcaId?: string | null;
  initial?: Section;
  /** Nội dung tab "Thông tin"; không truyền thì tab này không hiện. */
  info?: React.ReactNode;
  /** Tab nào hiện và theo thứ tự nào (bố cục người dùng); rỗng thì hiện tất cả. */
  sections?: readonly Section[];
  /** Giải chưa kết thúc thì mới có tab Dự đoán. */
  forecast?: boolean;
}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const profile = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, { staleTime: 10 * 60 * 1000, retry: false }));
  const highlightWcaId = highlightOverride ?? profile.data?.wcaId ?? null;
  const shown = (sections.length ? sections : COMPETITION_SECTIONS).filter(
    id => (id !== "info" || info) && (id !== "forecast" || forecast)
  );
  const available: readonly Section[] = shown.length ? shown : ["results"];
  const [picked, setPicked] = useState<Section>(initial);
  const section = available.includes(picked) ? picked : (available[0] ?? "results");
  const setSection = setPicked;
  return (
    <section>
      <ViewPicker
        className="mb-5"
        label={t("wcax.switchSection")}
        groups={[viewGroup(t("wcax.explorer"), section, available.map(id => ({ value: id, label: t(`wcax.section.${id}`) })), setSection)]}
      />
      {section === "info" ? info : null}
      {section === "results" ? <CompetitionResultsView competitionId={competitionId} /> : null}
      {section === "psych" ? (
        <PsychSheetView competitionId={competitionId} eventIds={eventIds} highlightWcaId={highlightWcaId} />
      ) : null}
      {section === "forecast" ? <ForecastView competitionId={competitionId} eventIds={eventIds} /> : null}
      {section === "rounds" ? <RoundsView competitionId={competitionId} /> : null}
      {section === "scrambles" ? <ScramblesView competitionId={competitionId} /> : null}
      {section === "schedule" ? <ScheduleView competitionId={competitionId} personal={personal} /> : null}
    </section>
  );
}
